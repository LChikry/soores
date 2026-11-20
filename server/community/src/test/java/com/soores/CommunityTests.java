package com.soores;

import static com.soores.TestUsers.eventually;
import static org.assertj.core.api.Assertions.assertThat;

import com.soores.shared.Ulid;
import io.microhooks.common.Event;
import java.net.http.HttpResponse;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.session.Session;
import org.springframework.session.SessionRepository;
import tools.jackson.databind.JsonNode;

// B3: votes, scores and comments, and what community exchanges with content and iam through Microhooks.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestInfrastructure.class)
class CommunityTests {

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    SessionRepository<? extends Session> sessions;

    @LocalServerPort
    int port;

    private TestUsers.Account author;
    private String resourceId;

    // Resources are published in content, which announces them on content-contents (here: published as content would).
    // Community's copy is what makes them votable.
    @BeforeEach
    void aPublishedResource() throws Exception {
        author = TestUsers.signedIn(port, jdbc, sessions);
        resourceId = Ulid.next();
        TestStreams.publish("content-contents", resourceId, Event.RECORD_UPDATED, Map.of("id", resourceId,
                "type", "RESOURCE", "title", "Votable", "authorId", author.id(), "visible", true));
        eventually(() -> jdbc.queryForObject("SELECT COUNT(*) FROM content_views WHERE content_id = ?", Integer.class,
                resourceId) == 1);
    }

    @Test
    void aVoteIsCastChangedAndWithdrawnAndTheScoreFollows() throws Exception {
        TestUsers.Account voter = TestUsers.signedIn(port, jdbc, sessions);
        String path = "/api/v1/votes/resource/" + resourceId;

        HttpResponse<String> up = voter.browser().put(path, "{\"value\":\"UP\"}");
        assertThat(up.statusCode()).isEqualTo(200);
        assertThat(TestBrowser.json(up).get("myVote").asString()).isEqualTo("UP");
        eventually(() -> TestBrowser.json(voter.browser().get(path)).get("upvotes").asInt() == 1);

        voter.browser().put(path, "{\"value\":\"DOWN\"}");
        eventually(() -> {
            JsonNode votes = TestBrowser.json(voter.browser().get(path));
            return votes.get("downvotes").asInt() == 1 && votes.get("upvotes").asInt() == 0
                    && votes.get("netVotes").asInt() == -1 && votes.get("myVote").asString().equals("DOWN");
        });

        assertThat(voter.browser().delete(path).statusCode()).isEqualTo(200);
        eventually(() -> TestBrowser.json(new TestBrowser(port).get(path)).get("downvotes").asInt() == 0);
        assertThat(TestBrowser.json(new TestBrowser(port).get(path)).has("myVote")).as("visitors have none").isFalse();
        assertThat(voter.browser().delete(path).statusCode()).isEqualTo(404);
    }

    @Test
    void nobodyVotesOnTheirOwnContentAndVisitorsMustSignIn() throws Exception {
        HttpResponse<String> own = author.browser().put("/api/v1/votes/resource/" + resourceId, "{\"value\":\"UP\"}");
        assertThat(own.statusCode()).isEqualTo(403);
        assertThat(TestBrowser.json(own).get("code").asString()).isEqualTo("own_content");
        assertThat(new TestBrowser(port).put("/api/v1/votes/resource/" + resourceId, "{\"value\":\"UP\"}").statusCode())
                .isEqualTo(401);
        assertThat(TestUsers.signedIn(port, jdbc, sessions).browser().put("/api/v1/votes/resource/NOPE", "{\"value\":\"UP\"}").statusCode())
                .isEqualTo(404);
    }

    @Test
    void commentsHaveOneLevelOfRepliesAndShowTheCommentersVote() throws Exception {
        TestUsers.Account reader = TestUsers.signedIn(port, jdbc, sessions);
        reader.browser().put("/api/v1/votes/resource/" + resourceId, "{\"value\":\"UP\"}");

        HttpResponse<String> top = reader.browser().post("/api/v1/comments", """
                {"targetType":"RESOURCE","targetId":"%s","body":"Great intro"}""".formatted(resourceId));
        assertThat(top.statusCode()).isEqualTo(201);
        String topId = TestBrowser.json(top).get("id").asString();
        HttpResponse<String> reply = author.browser().post("/api/v1/comments", """
                {"targetType":"RESOURCE","targetId":"%s","parentId":"%s","body":"Thanks!"}""".formatted(resourceId, topId));
        assertThat(reply.statusCode()).as("authors may comment on their own content").isEqualTo(201);
        String replyId = TestBrowser.json(reply).get("id").asString();
        assertThat(reader.browser().post("/api/v1/comments", """
                {"targetType":"RESOURCE","targetId":"%s","parentId":"%s","body":"Too deep"}""".formatted(resourceId, replyId))
                .statusCode()).as("no reply to a reply").isEqualTo(400);

        JsonNode list = TestBrowser.json(new TestBrowser(port).get(
                "/api/v1/comments?targetType=RESOURCE&targetId=" + resourceId)).get("items");
        assertThat(list).hasSize(1);
        assertThat(list.get(0).get("authorVote").asString()).isEqualTo("UP");
        assertThat(list.get(0).get("replies").get(0).get("body").asString()).isEqualTo("Thanks!");
        // Content learns both: the comments (community-comments) and the new count for its cards (community-scores).
        assertThat(TestStreams.last("community-comments", topId).at("/payload/body").asString()).isEqualTo("Great intro");
        eventually(() -> TestStreams.last("community-scores", resourceId, "COMMENTS").at("/payload/commentCount").asInt() == 2);
    }

    // Content pages read the count from getVotes (the same content_scores row the cards' count comes from).
    @Test
    void theVoteSummaryCountsComments() throws Exception {
        String votes = "/api/v1/votes/resource/" + resourceId;
        assertThat(TestBrowser.json(new TestBrowser(port).get(votes)).get("commentCount").asInt()).isZero();

        TestUsers.Account reader = TestUsers.signedIn(port, jdbc, sessions);
        String id = TestBrowser.json(reader.browser().post("/api/v1/comments", """
                {"targetType":"RESOURCE","targetId":"%s","body":"Counted"}""".formatted(resourceId))).get("id").asString();
        reader.browser().post("/api/v1/comments", """
                {"targetType":"RESOURCE","targetId":"%s","parentId":"%s","body":"A reply counts too"}""".formatted(resourceId, id));
        assertThat(TestBrowser.json(new TestBrowser(port).get(votes)).get("commentCount").asInt()).isEqualTo(2);

        assertThat(reader.browser().delete("/api/v1/comments/" + id).statusCode()).isEqualTo(204);
        assertThat(TestBrowser.json(new TestBrowser(port).get(votes)).get("commentCount").asInt()).isEqualTo(1);
    }

    @Test
    void onlyItsAuthorEditsOrDeletesACommentAndADeletedParentStaysAsAPlaceholder() throws Exception {
        TestUsers.Account reader = TestUsers.signedIn(port, jdbc, sessions);
        String id = TestBrowser.json(reader.browser().post("/api/v1/comments", """
                {"targetType":"RESOURCE","targetId":"%s","body":"First"}""".formatted(resourceId))).get("id").asString();
        author.browser().post("/api/v1/comments", """
                {"targetType":"RESOURCE","targetId":"%s","parentId":"%s","body":"A reply"}""".formatted(resourceId, id));

        assertThat(author.browser().patch("/api/v1/comments/" + id, "{\"body\":\"hijacked\"}").statusCode()).isEqualTo(403);
        assertThat(author.browser().delete("/api/v1/comments/" + id).statusCode()).isEqualTo(403);
        HttpResponse<String> edited = reader.browser().patch("/api/v1/comments/" + id, "{\"body\":\"First, edited\"}");
        assertThat(TestBrowser.json(edited).get("edited").asBoolean()).isTrue();

        assertThat(reader.browser().delete("/api/v1/comments/" + id).statusCode()).isEqualTo(204);
        JsonNode top = TestBrowser.json(new TestBrowser(port).get(
                "/api/v1/comments?targetType=RESOURCE&targetId=" + resourceId)).get("items").get(0);
        assertThat(top.get("status").asString()).isEqualTo("DELETED");
        assertThat(top.has("body")).isFalse();
        assertThat(top.get("replies")).hasSize(1);
    }

    // Moderators decide in content; their commands arrive on content-moderation (here: published as content would).
    @Test
    void moderatorsRemoveAndRestoreCommentsThroughCommands() throws Exception {
        TestUsers.Account troll = TestUsers.signedIn(port, jdbc, sessions);
        String comments = "/api/v1/comments?targetType=RESOURCE&targetId=" + resourceId;
        String id = TestBrowser.json(troll.browser().post("/api/v1/comments", """
                {"targetType":"RESOURCE","targetId":"%s","body":"rude words"}""".formatted(resourceId))).get("id").asString();

        TestStreams.publish("content-moderation", id, "REMOVE", Map.of("reason", "language"));
        eventually(() -> TestBrowser.json(new TestBrowser(port).get(comments)).get("items").isEmpty());
        eventually(() -> TestStreams.last("community-comments", id).at("/payload/status").asString().equals("REMOVED"));

        TestStreams.publish("content-moderation", id, "RESTORE", Map.of());
        eventually(() -> TestBrowser.json(new TestBrowser(port).get(comments)).get("items").size() == 1);

        TestStreams.publish("content-moderation", troll.id(), "REMOVE_ALL_BY", Map.of());
        eventually(() -> TestBrowser.json(new TestBrowser(port).get(comments)).get("items").isEmpty());
    }

    // A ban reaches community as an update on iam-users (here: published as iam would).
    @Test
    void aBannedUserCannotVote() throws Exception {
        TestUsers.Account voter = TestUsers.signedIn(port, jdbc, sessions);
        TestStreams.publish("iam-users", voter.id(), Event.RECORD_UPDATED, Map.of("id", voter.id(),
                "username", voter.username(), "firstName", "Amina", "lastName", "Kabbaj", "role", "USER",
                "status", "BANNED", "createdAt", 1763600000));
        eventually(() -> voter.browser().put("/api/v1/votes/resource/" + resourceId, "{\"value\":\"UP\"}")
                .statusCode() == 403);
    }
}
