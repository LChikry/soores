package com.soores;

import static com.soores.TestUsers.eventually;
import static org.assertj.core.api.Assertions.assertThat;

import com.soores.resources.internal.metadata.MetadataFetchers;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.session.Session;
import org.springframework.session.SessionRepository;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.JsonNode;

// B4: guides and paths, drafts to deletion, versions, annotations, completeness, aggregates and removed items.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestInfrastructure.class)
class CurationTests {

    @MockitoBean
    MetadataFetchers fetchers;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    SessionRepository<? extends Session> sessions;

    @LocalServerPort
    int port;

    private TestUsers.Account author;
    private String video;     // tutorial, 30 min
    private String playlist;  // playlist, 30 min
    private String article;   // article, 30 min

    @BeforeEach
    void resources() throws Exception {
        author = TestUsers.signedIn(port, jdbc, sessions);
        video = TestContent.publishResource(author, fetchers, "A video", "tutorial");
        playlist = TestContent.publishResource(author, fetchers, "A playlist", "playlist");
        article = TestContent.publishResource(author, fetchers, "An article", "article");
    }

    @Test
    void aGuideGoesFromDraftToPublishedToEditedToDeleted() throws Exception {
        JsonNode draft = create("/api/v1/guides");
        String id = draft.get("id").asString();
        assertThat(draft.get("status").asString()).isEqualTo("DRAFT");
        assertThat(new TestBrowser(port).get("/api/v1/guides/" + id).statusCode()).as("drafts are private").isEqualTo(404);
        assertThat(TestBrowser.json(author.browser().get("/api/v1/me/drafts")).toString()).contains(id);

        JsonNode saved = save("/api/v1/guides/" + id, guide(1, "Learn by video", video,
                "{\"kind\":\"TIME_RANGE\",\"startSeconds\":60,\"endSeconds\":660,\"note\":\"skip the intro\"}"));
        assertThat(saved.get("version").asInt()).isEqualTo(2);
        assertThat(saved.get("aggregates").get("durationMinutes").asInt()).as("the time range counts, not the whole video")
                .isEqualTo(10 + 30);
        assertThat(saved.get("aggregates").get("resourceTypes").toString()).contains("tutorial", "article");

        HttpResponse<String> published = author.browser().post("/api/v1/guides/" + id + "/publish", "");
        assertThat(published.statusCode()).isEqualTo(200);
        assertThat(new TestBrowser(port).get("/api/v1/guides/" + id).statusCode()).isEqualTo(200);
        eventually(() -> TestBrowser.json(new TestBrowser(port).get("/api/v1/contents?type=guide&contributorId=" + author.id()))
                .get("items").size() == 1);
        assertThat(TestBrowser.json(new TestBrowser(port).get("/api/v1/resources/" + video + "/used-in")).get(0)
                .get("id").asString()).isEqualTo(id);

        JsonNode edited = save("/api/v1/guides/" + id, guide(2, "Learn by video, edited", video, "null"));
        assertThat(edited.get("title").asString()).isEqualTo("Learn by video, edited");
        eventually(() -> TestBrowser.json(new TestBrowser(port).get("/api/v1/contents?type=guide&contributorId=" + author.id()))
                .get("items").get(0).get("title").asString().equals("Learn by video, edited"));

        TestUsers.Account stranger = TestUsers.signedIn(port, jdbc, sessions);
        assertThat(stranger.browser().delete("/api/v1/guides/" + id).statusCode()).isEqualTo(403);
        assertThat(author.browser().delete("/api/v1/guides/" + id).statusCode()).isEqualTo(204);
        assertThat(author.browser().get("/api/v1/guides/" + id).statusCode()).isEqualTo(404);
        eventually(() -> TestBrowser.json(new TestBrowser(port).get("/api/v1/contents?type=guide&contributorId=" + author.id()))
                .get("items").isEmpty());
    }

    @Test
    void aStaleVersionIsRefused() throws Exception {
        String id = create("/api/v1/guides").get("id").asString();
        save("/api/v1/guides/" + id, guide(1, "First tab", video, "null"));
        HttpResponse<String> stale = author.browser().put("/api/v1/guides/" + id, guide(1, "Second tab", video, "null"));
        assertThat(stale.statusCode()).isEqualTo(409);
        assertThat(TestBrowser.json(stale).get("code").asString()).isEqualTo("stale_version");
        assertThat(TestBrowser.json(stale).get("currentVersion").asInt()).isEqualTo(2);
    }

    @Test
    void anAnnotationKindMustFitTheResourceType() throws Exception {
        String id = create("/api/v1/guides").get("id").asString();
        HttpResponse<String> wrong = author.browser().put("/api/v1/guides/" + id,
                guide(1, "Wrong", article, "{\"kind\":\"ITEM_RANGE\",\"fromItem\":1,\"toItem\":3}"));
        assertThat(wrong.statusCode()).isEqualTo(422);
        assertThat(TestBrowser.json(wrong).get("errors").has("mainAnnotation.kind")).isTrue();
        assertThat(author.browser().put("/api/v1/guides/" + id,
                guide(1, "Right", playlist, "{\"kind\":\"ITEM_RANGE\",\"fromItem\":1,\"toItem\":3}")).statusCode())
                .isEqualTo(200);
    }

    @Test
    void publishingAnIncompleteGuideOrPathListsWhatIsMissing() throws Exception {
        String guideId = create("/api/v1/guides").get("id").asString();
        HttpResponse<String> guide = author.browser().post("/api/v1/guides/" + guideId + "/publish", "");
        assertThat(guide.statusCode()).isEqualTo(422);
        assertThat(TestBrowser.json(guide).get("code").asString()).isEqualTo("incomplete");
        assertThat(TestBrowser.json(guide).get("errors").propertyNames()).contains("title", "mainResourceId", "bodyMd");

        String pathId = create("/api/v1/paths").get("id").asString();
        save("/api/v1/paths/" + pathId, path(1, "A path", """
                [{"title":"One","items":[{"type":"RESOURCE","refId":"%s"}]},{"title":"Empty","items":[]}]
                """.formatted(video)));
        HttpResponse<String> path = author.browser().post("/api/v1/paths/" + pathId + "/publish", "");
        assertThat(path.statusCode()).isEqualTo(422);
        assertThat(TestBrowser.json(path).get("errors").propertyNames()).contains("sections[1]", "items");
    }

    @Test
    void aPathIncludesResourcesAndGuidesNeverPaths() throws Exception {
        String guideId = publishedGuide();
        String pathId = create("/api/v1/paths").get("id").asString();
        JsonNode saved = save("/api/v1/paths/" + pathId, path(1, "Full path", """
                [{"title":"Basics","items":[
                    {"type":"RESOURCE","refId":"%s","annotation":{"kind":"ITEM_RANGE","fromItem":2,"toItem":5}},
                    {"type":"GUIDE","refId":"%s","annotation":{"note":"do the exercises"}}]}]
                """.formatted(playlist, guideId)));
        assertThat(saved.get("sections").get(0).get("items").get(1).get("guide").get("title").asString())
                .isEqualTo("Learn by video");
        assertThat(saved.get("aggregates").get("durationMinutes").asInt()).isEqualTo(30 + 40);

        assertThat(author.browser().put("/api/v1/paths/" + pathId, path(2, "Nested", """
                [{"title":"x","items":[{"type":"GUIDE","refId":"%s"}]}]""".formatted(pathId))).statusCode())
                .as("a path id is no guide").isEqualTo(422);
        assertThat(author.browser().put("/api/v1/paths/" + pathId, path(2, "Guide kind", """
                [{"title":"x","items":[{"type":"GUIDE","refId":"%s","annotation":{"kind":"SECTIONS","sections":["a"]}}]}]
                """.formatted(guideId))).statusCode()).as("guide items take a note only").isEqualTo(422);
        assertThat(author.browser().post("/api/v1/paths/" + pathId + "/publish", "").statusCode()).isEqualTo(200);
        assertThat(TestBrowser.json(new TestBrowser(port).get("/api/v1/guides/" + guideId + "/used-in")).get(0)
                .get("id").asString()).isEqualTo(pathId);
    }

    @Test
    void aRemovedResourceBecomesAPlaceholderAndHidesTheGuideItIsMainIn() throws Exception {
        String guideId = publishedGuide();
        String pathId = create("/api/v1/paths").get("id").asString();
        save("/api/v1/paths/" + pathId, path(1, "Path with a soon-removed item", """
                [{"title":"S","items":[{"type":"RESOURCE","refId":"%s"},{"type":"RESOURCE","refId":"%s"}]}]
                """.formatted(video, playlist)));
        author.browser().post("/api/v1/paths/" + pathId + "/publish", "");
        eventually(() -> TestBrowser.json(new TestBrowser(port).get("/api/v1/contents?type=guide&contributorId=" + author.id()))
                .get("items").size() == 1);

        TestUsers.Account moderator = TestUsers.signedIn(port, jdbc, sessions, "MODERATOR");
        assertThat(moderator.browser().post("/api/v1/moderation/content/resource/" + video + "/remove",
                "{\"reason\":\"phishing\"}").statusCode()).isEqualTo(204);

        JsonNode item = TestBrowser.json(new TestBrowser(port).get("/api/v1/paths/" + pathId))
                .get("sections").get(0).get("items").get(0);
        assertThat(item.get("removed").asBoolean()).isTrue();
        assertThat(item.get("resource").has("url")).as("no link to it").isFalse();
        JsonNode guide = TestBrowser.json(new TestBrowser(port).get("/api/v1/guides/" + guideId));
        assertThat(guide.get("visible").asBoolean()).isFalse();
        eventually(() -> TestBrowser.json(new TestBrowser(port).get("/api/v1/contents?type=guide&contributorId=" + author.id()))
                .get("items").isEmpty());
        eventually(() -> TestBrowser.json(new TestBrowser(port).get("/api/v1/contents?type=path&contributorId=" + author.id()))
                .get("items").get(0).get("estimatedDurationMinutes").asInt() == 30);
    }

    private String publishedGuide() throws Exception {
        String id = create("/api/v1/guides").get("id").asString();
        save("/api/v1/guides/" + id, guide(1, "Learn by video", video,
                "{\"kind\":\"TIME_RANGE\",\"startSeconds\":60,\"endSeconds\":660}"));
        assertThat(author.browser().post("/api/v1/guides/" + id + "/publish", "").statusCode()).isEqualTo(200);
        return id;
    }

    private JsonNode create(String path) throws Exception {
        HttpResponse<String> response = author.browser().post(path, "");
        assertThat(response.statusCode()).isEqualTo(201);
        return TestBrowser.json(response);
    }

    private JsonNode save(String path, String body) throws Exception {
        HttpResponse<String> response = author.browser().put(path, body);
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        return TestBrowser.json(response);
    }

    private String guide(int version, String title, String mainResource, String mainAnnotation) {
        return """
                {"version":%d,"title":"%s","description":"Watch, then read","subjectId":"%s","entryLevel":"NEWCOMER",
                 "exitLevel":"BEGINNER","materialPurpose":"DEPTH","mainResourceId":"%s","mainAnnotation":%s,
                 "bodyMd":"## Notes\\nDo the exercise.","supplements":[{"resourceId":"%s","annotation":{"kind":"SECTIONS","sections":["Part 1"]}}]}
                """.formatted(version, title, TestContent.SUBJECT, mainResource, mainAnnotation, article);
    }

    private String path(int version, String title, String sections) {
        return """
                {"version":%d,"title":"%s","subjectId":"%s","entryLevel":"NEWCOMER","exitLevel":"BEGINNER",
                 "materialPurpose":"BREADTH","sections":%s}
                """.formatted(version, title, TestContent.SUBJECT, sections);
    }
}
