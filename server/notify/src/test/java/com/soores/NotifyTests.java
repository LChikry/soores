package com.soores;

import static com.soores.TestUsers.eventually;
import static org.assertj.core.api.Assertions.assertThat;

import com.soores.notifications.internal.PushSender;
import com.soores.shared.Ulid;
import io.microhooks.common.Event;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.session.Session;
import org.springframework.session.SessionRepository;

// Devices, Subscribe, and which events push to whom. Other services' events are published as they would publish
// them (TestStreams); Firebase is replaced by a recording sender.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({TestInfrastructure.class, NotifyTests.Pushes.class})
class NotifyTests {

    record Push(String token, Map<String, String> data) {}

    // Every push, instead of Firebase. A token starting with "gone-" answers like an unsubscribed browser.
    @TestConfiguration(proxyBeanMethods = false)
    static class Pushes {
        static final Queue<Push> SENT = new ConcurrentLinkedQueue<>();

        @Bean
        @Primary
        PushSender recordingSender() {
            return (token, data) -> {
                SENT.add(new Push(token, data));
                return token.startsWith("gone-") ? PushSender.Result.GONE : PushSender.Result.SENT;
            };
        }
    }

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    SessionRepository<? extends Session> sessions;

    @LocalServerPort
    int port;

    @BeforeEach
    void eventsFromNowOnPush() {
        jdbc.update("UPDATE notify_state SET installed_at = now() - interval '1 minute'");
    }

    @Test
    void devicesAndSubscriptionsBelongToTheSignedInUser() throws Exception {
        assertThat(new TestBrowser(port).put("/api/v1/notifications/devices", device(token(), "en")).statusCode())
                .isEqualTo(401);
        assertThat(new TestBrowser(port).get("/api/v1/notifications/subscriptions").statusCode()).isEqualTo(401);

        TestUsers.Account user = TestUsers.signedIn(port, jdbc, sessions);
        String token = token();
        assertThat(user.browser().put("/api/v1/notifications/devices", device(token, "fr")).statusCode()).isEqualTo(204);
        assertThat(user.browser().put("/api/v1/notifications/devices", device(token, "xx")).statusCode()).isEqualTo(400);
        assertThat(user.browser().put("/api/v1/notifications/devices", device("not a token!", "en")).statusCode())
                .isEqualTo(400);
        assertThat(jdbc.queryForObject("SELECT locale FROM push_devices WHERE token = ?", String.class, token))
                .isEqualTo("fr");

        String subject = Ulid.next();
        assertThat(user.browser().put("/api/v1/notifications/subscriptions/" + subject, "").statusCode()).isEqualTo(204);
        assertThat(user.browser().put("/api/v1/notifications/subscriptions/" + subject, "").statusCode())
                .as("subscribing twice is fine").isEqualTo(204);
        assertThat(TestBrowser.json(user.browser().get("/api/v1/notifications/subscriptions")).get("subjectIds")
                .get(0).asString()).isEqualTo(subject);
        assertThat(user.browser().delete("/api/v1/notifications/subscriptions/" + subject).statusCode()).isEqualTo(204);
        assertThat(TestBrowser.json(user.browser().get("/api/v1/notifications/subscriptions")).get("subjectIds"))
                .isEmpty();

        // Someone else can't turn this browser off; its owner can.
        TestUsers.Account other = TestUsers.signedIn(port, jdbc, sessions);
        other.browser().post("/api/v1/notifications/devices/remove", "{\"token\":\"%s\"}".formatted(token));
        assertThat(devices(token)).isEqualTo(1);
        assertThat(user.browser().post("/api/v1/notifications/devices/remove", "{\"token\":\"%s\"}".formatted(token))
                .statusCode()).isEqualTo(204);
        assertThat(devices(token)).isZero();
    }

    @Test
    void aNewItemInASubscribedSubjectReachesItsSubscribersButNotItsAuthor() throws Exception {
        String subject = Ulid.next();
        TestUsers.Account reader = TestUsers.signedIn(port, jdbc, sessions);
        TestUsers.Account author = TestUsers.signedIn(port, jdbc, sessions);
        String readerToken = token();
        String authorToken = token();
        for (var pair : List.of(Map.entry(reader, readerToken), Map.entry(author, authorToken))) {
            pair.getKey().browser().put("/api/v1/notifications/devices", device(pair.getValue(), "fr"));
            pair.getKey().browser().put("/api/v1/notifications/subscriptions/" + subject, "");
        }

        String draft = Ulid.next();
        content(draft, "Brouillon", author.id(), subject, false);
        String published = Ulid.next();
        content(published, "Algèbre linéaire", author.id(), subject, true);

        eventually(() -> pushesTo(readerToken).size() == 1);
        Map<String, String> push = pushesTo(readerToken).getFirst().data();
        assertThat(push.get("title")).contains("Algèbre linéaire").contains("ressource");
        assertThat(push.get("url")).isEqualTo("/fr/resources/" + published);
        assertThat(push.get("lang")).isEqualTo("fr");

        content(published, "Algèbre linéaire (2e éd.)", author.id(), subject, true); // an edit announces nothing
        content(draft, "Brouillon publié", author.id(), subject, true); // a draft published later does
        eventually(() -> pushesTo(readerToken).size() == 2);
        pause();
        assertThat(pushesTo(readerToken)).hasSize(2);
        assertThat(pushesTo(authorToken)).as("the author is never told about their own item").isEmpty();
    }

    @Test
    void aCommentReachesTheItemsAuthorUnlessTheyWroteIt() throws Exception {
        TestUsers.Account author = TestUsers.signedIn(port, jdbc, sessions);
        TestUsers.Account reader = TestUsers.signedIn(port, jdbc, sessions);
        String authorToken = token();
        author.browser().put("/api/v1/notifications/devices", device(authorToken, "en"));
        String item = Ulid.next();
        content(item, "Calculus 101", author.id(), null, true);

        String own = Ulid.next();
        comment(own, author.id(), item, "Thanks all");
        String theirs = Ulid.next();
        comment(theirs, reader.id(), item, "Great   intro,\nthanks");

        eventually(() -> pushesTo(authorToken).size() == 1);
        pause();
        Map<String, String> push = pushesTo(authorToken).getFirst().data();
        assertThat(push.get("title")).isEqualTo("Amina commented on “Calculus 101”");
        assertThat(push.get("body")).isEqualTo("Great intro, thanks");
        assertThat(push.get("url")).isEqualTo("/en/resources/" + item);
        assertThat(push.get("tag")).isEqualTo("comment-" + theirs);
    }

    @Test
    void moderationDecisionsReachThePersonAffected() throws Exception {
        TestUsers.Account author = TestUsers.signedIn(port, jdbc, sessions);
        TestUsers.Account commenter = TestUsers.signedIn(port, jdbc, sessions);
        String authorToken = token();
        String commenterToken = token();
        author.browser().put("/api/v1/notifications/devices", device(authorToken, "ar"));
        commenter.browser().put("/api/v1/notifications/devices", device(commenterToken, "en"));
        String guide = Ulid.next();
        content(guide, "GUIDE", "Study plan", author.id(), null, true);
        String commentId = Ulid.next();
        comment(commentId, commenter.id(), guide, "spam");

        TestStreams.publish("content-moderation", guide, "CONTENT_REMOVED",
                Map.of("authorId", author.id(), "type", "GUIDE", "title", "Study plan", "reason", "Copied"));
        TestStreams.publish("content-moderation", commentId, "REMOVE", Map.of("reason", "Spam"));

        eventually(() -> pushesTo(authorToken).stream().anyMatch(p -> p.data().get("body").contains("Copied")));
        Map<String, String> removed = pushesTo(authorToken).stream()
                .filter(p -> p.data().get("body").contains("Copied")).findFirst().orElseThrow().data();
        assertThat(removed.get("url")).isEqualTo("/ar/guides/" + guide);
        eventually(() -> pushesTo(commenterToken).stream()
                .anyMatch(p -> p.data().get("title").equals("Your comment was removed")
                        && p.data().get("body").equals("Reason: Spam")));

        TestStreams.publish("content-moderation", commenter.id(), "BAN", Map.of("reason", "Spamming"));
        eventually(() -> pushesTo(commenterToken).stream()
                .anyMatch(p -> p.data().get("title").equals("Your account was suspended")));
    }

    @Test
    void historyOlderThanTheServiceFillsTheCopiesButPushesNothing() throws Exception {
        TestUsers.Account reader = TestUsers.signedIn(port, jdbc, sessions);
        String readerToken = token();
        String subject = Ulid.next();
        reader.browser().put("/api/v1/notifications/devices", device(readerToken, "en"));
        reader.browser().put("/api/v1/notifications/subscriptions/" + subject, "");

        jdbc.update("UPDATE notify_state SET installed_at = now() + interval '1 hour'"); // these events are "old"
        String item = Ulid.next();
        content(item, "Old news", Ulid.next(), subject, true);
        eventually(() -> jdbc.queryForObject("SELECT announced FROM content_views WHERE content_id = ?", Boolean.class,
                item));
        pause();
        assertThat(pushesTo(readerToken)).isEmpty();
    }

    @Test
    void aBrowserFirebaseNoLongerKnowsIsForgotten() throws Exception {
        TestUsers.Account reader = TestUsers.signedIn(port, jdbc, sessions);
        String gone = "gone-" + token();
        String subject = Ulid.next();
        reader.browser().put("/api/v1/notifications/devices", device(gone, "en"));
        reader.browser().put("/api/v1/notifications/subscriptions/" + subject, "");

        content(Ulid.next(), "Fresh", Ulid.next(), subject, true);
        eventually(() -> pushesTo(gone).size() == 1);
        eventually(() -> devices(gone) == 0);
    }

    private static void content(String id, String title, String authorId, String subjectId, boolean visible)
            throws Exception {
        content(id, "RESOURCE", title, authorId, subjectId, visible);
    }

    private static void content(String id, String type, String title, String authorId, String subjectId,
                                boolean visible) throws Exception {
        Map<String, Object> card = new java.util.HashMap<>(Map.of("id", id, "type", type, "title", title,
                "authorId", authorId, "visible", visible));
        if (subjectId != null) card.put("subjectId", subjectId);
        TestStreams.publish("content-contents", id, Event.RECORD_UPDATED, card);
    }

    private void comment(String id, String authorId, String itemId, String body) throws Exception {
        TestStreams.publish("community-comments", id, Event.RECORD_CREATED, Map.of("id", id, "targetType", "RESOURCE",
                "targetId", itemId, "authorId", authorId, "body", body, "status", "VISIBLE"));
        eventually(() -> jdbc.queryForObject("SELECT COUNT(*) FROM comment_views WHERE comment_id = ?", Integer.class,
                id) == 1);
    }

    private int devices(String token) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM push_devices WHERE token = ?", Integer.class, token);
    }

    private static List<Push> pushesTo(String token) {
        return Pushes.SENT.stream().filter(p -> p.token().equals(token)).toList();
    }

    private static String device(String token, String locale) {
        return "{\"token\":\"%s\",\"locale\":\"%s\"}".formatted(token, locale);
    }

    // Firebase registration tokens look like this: letters, digits, ':', '_' and '-'.
    private static String token() {
        return "fcm:" + Ulid.next() + "_" + Ulid.next();
    }

    // Long enough for a push that should not happen to have happened.
    private static void pause() throws InterruptedException {
        Thread.sleep(Duration.ofSeconds(2));
    }
}
