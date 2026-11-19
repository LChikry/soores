package com.soores;

import static com.soores.TestUsers.eventually;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.soores.moderation.internal.AuditLog;
import com.soores.resources.internal.metadata.Metadata;
import com.soores.resources.internal.metadata.MetadataFetchers;
import com.soores.shared.Ulid;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.JsonNode;

// B5: reports, the queue, moderator actions (each audited, each resolving reports), bans, the blocklist, and the
// tamper-evident audit log.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestDatabase.class)
class ModerationTests {

    @MockitoBean
    MetadataFetchers fetchers;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    AuditLog audit;

    @LocalServerPort
    int port;

    private TestUsers.Account author;
    private TestUsers.Account moderator;
    private String resourceId;

    @BeforeEach
    void setUp() throws Exception {
        author = TestUsers.signUp(port);
        moderator = TestUsers.withRole(port, jdbc, "MODERATOR");
        resourceId = TestUsers.publishResource(author, fetchers, "Reported " + Ulid.next(), "article");
    }

    @Test
    void reportsAreCheckedAndGroupedByTargetInTheQueue() throws Exception {
        TestUsers.Account a = TestUsers.signUp(port);
        TestUsers.Account b = TestUsers.signUp(port);
        assertThat(report(a, "RESOURCE", resourceId, "BROKEN_LINK").statusCode()).isEqualTo(201);
        assertThat(report(b, "RESOURCE", resourceId, "NO_LONGER_FREE").statusCode()).isEqualTo(201);

        HttpResponse<String> again = report(a, "RESOURCE", resourceId, "BROKEN_LINK");
        assertThat(again.statusCode()).isEqualTo(409);
        assertThat(TestBrowser.json(again).get("code").asString()).isEqualTo("already_reported");
        assertThat(report(a, "RESOURCE", resourceId, "INAPPROPRIATE_LANGUAGE").statusCode())
                .as("a comment reason for a resource").isEqualTo(400);
        assertThat(report(a, "USER", "NOBODY", "MALICIOUS_ACTOR").statusCode()).isEqualTo(404);

        JsonNode item = queueItem("RESOURCE", resourceId);
        assertThat(item.get("reportCount").asInt()).isEqualTo(2);
        assertThat(item.has("parent")).as("only comments have a parent").isFalse();
        assertThat(item.get("reasons").toString()).contains("BROKEN_LINK", "NO_LONGER_FREE");
        assertThat(item.get("author").get("id").asString()).isEqualTo(author.id());
        assertThat(item.get("reports").get(0).get("reporter").get("id").asString()).isEqualTo(a.id());
    }

    @Test
    void eachActionIsAuditedAndResolvesTheTargetsReports() throws Exception {
        TestUsers.Account reporter = TestUsers.signUp(port);
        report(reporter, "RESOURCE", resourceId, "MISLEADING_OR_INCORRECT");

        assertThat(moderator.browser().patch("/api/v1/moderation/resources/" + resourceId,
                "{\"reason\":\"fix the title\",\"changes\":{\"title\":\"Corrected title\"}}").statusCode()).isEqualTo(204);
        assertThat(queueItem("RESOURCE", resourceId)).as("resolved").isNull();
        assertThat(TestBrowser.json(new TestBrowser(port).get("/api/v1/resources/" + resourceId)).get("title").asString())
                .isEqualTo("Corrected title");

        report(reporter, "RESOURCE", resourceId, "INAPPROPRIATE_CONTENT");
        assertThat(moderator.browser().post("/api/v1/moderation/content/resource/" + resourceId + "/remove",
                "{\"reason\":\"inappropriate\"}").statusCode()).isEqualTo(204);
        assertThat(new TestBrowser(port).get("/api/v1/resources/" + resourceId).statusCode()).isEqualTo(404);
        JsonNode own = TestBrowser.json(author.browser().get("/api/v1/resources/" + resourceId));
        assertThat(own.get("status").asString()).as("the author still sees it").isEqualTo("REMOVED");
        assertThat(own.get("removedReason").asString()).isEqualTo("inappropriate");

        report(reporter, "USER", author.id(), "LOW_QUALITY_CONTRIBUTIONS");
        assertThat(moderator.browser().post("/api/v1/moderation/targets/user/" + author.id() + "/dismiss",
                "{\"reason\":\"not a pattern\"}").statusCode()).isEqualTo(200);
        assertThat(moderator.browser().post("/api/v1/moderation/content/resource/" + resourceId + "/restore",
                "{\"reason\":\"second look\"}").statusCode()).isEqualTo(204);
        assertThat(new TestBrowser(port).get("/api/v1/resources/" + resourceId).statusCode()).isEqualTo(200);

        JsonNode log = TestBrowser.json(moderator.browser().get("/api/v1/moderation/audit?limit=4")).get("items");
        assertThat(log.get(0).get("action").asString()).isEqualTo("RESTORE");
        assertThat(log.get(1).get("action").asString()).isEqualTo("DISMISS");
        assertThat(log.get(2).get("action").asString()).isEqualTo("REMOVE");
        assertThat(log.get(3).get("action").asString()).isEqualTo("EDIT_RESOURCE");
        assertThat(log.get(3).get("actorId").asString()).isEqualTo(moderator.id());
        assertThat(log.get(3).get("actor").get("id").asString()).as("the actor comes embedded").isEqualTo(moderator.id());
        assertThat(log.get(3).get("actor").get("displayName").asString()).isEqualTo("Amina K.");
        assertThat(log.get(3).get("actor").has("email")).isFalse();
        assertThat(audit.verify().ok()).isTrue();
    }

    @Test
    void aBanRemovesTheUsersContentOnlyWhenAsked() throws Exception {
        TestUsers.Account other = TestUsers.signUp(port);
        String othersResource = TestUsers.publishResource(other, fetchers, "Other's " + Ulid.next(), "article");

        moderator.browser().post("/api/v1/moderation/users/" + author.id() + "/ban",
                "{\"reason\":\"spam\",\"removeContent\":false}");
        assertThat(new TestBrowser(port).get("/api/v1/resources/" + resourceId).statusCode()).isEqualTo(200);

        moderator.browser().post("/api/v1/moderation/users/" + other.id() + "/ban",
                "{\"reason\":\"spam\",\"removeContent\":true}");
        assertThat(new TestBrowser(port).get("/api/v1/resources/" + othersResource).statusCode()).isEqualTo(404);
        TestUsers.Account otherModerator = TestUsers.withRole(port, jdbc, "MODERATOR");
        assertThat(moderator.browser().post("/api/v1/moderation/users/" + otherModerator.id() + "/ban",
                "{\"reason\":\"x\",\"removeContent\":false}").statusCode()).as("only admins ban moderators").isEqualTo(403);
    }

    @Test
    void aBlockedHostRejectsNewDraftsAndHidesExistingResources() throws Exception {
        String host = "blocked" + Ulid.next().toLowerCase().substring(16) + ".example.net";
        String onHost = TestUsers.publishResource(author, fetchers, "On the host", "article", "https://" + host + "/page");

        HttpResponse<String> blocked = moderator.browser().post("/api/v1/moderation/blocklist",
                "{\"kind\":\"HOST\",\"value\":\"www.%s\",\"reason\":\"malware\"}".formatted(host));
        assertThat(blocked.statusCode()).isEqualTo(201);
        assertThat(TestBrowser.json(blocked).get("value").asString()).isEqualTo(host);
        assertThat(new TestBrowser(port).get("/api/v1/resources/" + onHost).statusCode()).isEqualTo(404);

        when(fetchers.fetch(any())).thenReturn(new Metadata("x", null, null, null, "en", 1, null, true));
        HttpResponse<String> draft = author.browser().post("/api/v1/resources-drafts",
                "{\"url\":\"https://video.%s/watch\"}".formatted(host));
        assertThat(draft.statusCode()).as("subdomains too").isEqualTo(422);
        assertThat(TestBrowser.json(draft).get("code").asString()).isEqualTo("blocked");

        assertThat(moderator.browser().delete("/api/v1/moderation/blocklist",
                "{\"kind\":\"HOST\",\"value\":\"%s\",\"reason\":\"cleaned up\"}".formatted(host)).statusCode()).isEqualTo(204);
        assertThat(author.browser().post("/api/v1/resources-drafts",
                "{\"url\":\"https://video.%s/watch\"}".formatted(host)).statusCode()).isEqualTo(201);
    }

    @Test
    void commentsCanBeReportedAndRemoved() throws Exception {
        TestUsers.Account troll = TestUsers.signUp(port);
        String commentId = TestBrowser.json(troll.browser().post("/api/v1/comments", """
                {"targetType":"RESOURCE","targetId":"%s","body":"rude words"}""".formatted(resourceId))).get("id").asString();
        assertThat(report(author, "COMMENT", commentId, "INAPPROPRIATE_LANGUAGE").statusCode()).isEqualTo(201);
        JsonNode item = queueItem("COMMENT", commentId);
        assertThat(item.get("title").asString()).isEqualTo("rude words");
        assertThat(item.get("parent").get("type").asString()).as("where it was posted").isEqualTo("RESOURCE");
        assertThat(item.get("parent").get("id").asString()).isEqualTo(resourceId);

        assertThat(moderator.browser().post("/api/v1/moderation/content/comment/" + commentId + "/remove",
                "{\"reason\":\"language\"}").statusCode()).isEqualTo(204);
        assertThat(TestBrowser.json(new TestBrowser(port).get("/api/v1/comments?targetType=RESOURCE&targetId=" + resourceId))
                .get("items")).isEmpty();
        eventually(() -> TestBrowser.json(new TestBrowser(port).get("/api/v1/contents?contributorId=" + author.id()))
                .get("items").get(0).get("commentCount").asInt() == 0);
    }

    @Test
    void tamperingWithTheAuditLogIsDetected() throws Exception {
        moderator.browser().post("/api/v1/moderation/targets/resource/" + resourceId + "/dismiss", "{\"reason\":\"one\"}");
        moderator.browser().post("/api/v1/moderation/targets/resource/" + resourceId + "/dismiss", "{\"reason\":\"two\"}");
        assertThat(audit.verify().ok()).isTrue();

        Long seq = jdbc.queryForObject("SELECT MAX(seq) FROM moderation_actions WHERE reason = 'one'", Long.class);
        String original = jdbc.queryForObject("SELECT reason FROM moderation_actions WHERE seq = ?", String.class, seq);
        try {
            jdbc.update("UPDATE moderation_actions SET reason = 'edited' WHERE seq = ?", seq);
            AuditLog.Verification result = audit.verify();
            assertThat(result.ok()).isFalse();
            assertThat(result.firstBrokenSeq()).isEqualTo(seq);
        } finally {
            jdbc.update("UPDATE moderation_actions SET reason = ? WHERE seq = ?", original, seq); // the shared database
        }
        assertThat(audit.verify().ok()).isTrue();
    }

    private HttpResponse<String> report(TestUsers.Account who, String type, String id, String reason) throws Exception {
        return who.browser().post("/api/v1/reports",
                "{\"targetType\":\"%s\",\"targetId\":\"%s\",\"reason\":\"%s\"}".formatted(type, id, reason));
    }

    // The queue item for a target, walking every page (other tests' reports share the queue).
    private JsonNode queueItem(String type, String id) throws Exception {
        String cursor = null;
        do {
            JsonNode page = TestBrowser.json(moderator.browser().get("/api/v1/moderation/queue?limit=50"
                    + (cursor == null ? "" : "&cursor=" + cursor)));
            for (JsonNode item : page.get("items")) {
                if (item.get("targetType").asString().equals(type) && item.get("targetId").asString().equals(id)) {
                    return item;
                }
            }
            cursor = page.has("nextCursor") ? page.get("nextCursor").asString() : null;
        } while (cursor != null);
        return null;
    }
}
