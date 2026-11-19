package com.soores;

import static com.soores.TestUsers.eventually;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.soores.resources.internal.metadata.Metadata;
import com.soores.resources.internal.metadata.MetadataFetchers;
import com.soores.shared.Ulid;
import java.net.URLEncoder;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.JsonNode;

// GET /api/v1/contents on catalog's content_index (B2): cards, text search, every filter, every sort, paging, and
// removed content left out. The index is updated asynchronously, so each check waits until the data shows up.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestDatabase.class)
class ContentsTests {

    @MockitoBean
    MetadataFetchers fetchers;

    @Autowired
    JdbcTemplate jdbc;

    @LocalServerPort
    int port;

    // Unique per test, so searches only match this test's resources (the database is shared).
    private final String tag = "t" + Ulid.next().substring(16).toLowerCase();
    private TestUsers.Account contributor;

    @BeforeEach
    void signIn() throws Exception {
        contributor = TestUsers.signUp(port);
    }

    @Test
    void aCardNamesItsSubjectContributorAndCounts() throws Exception {
        String id = publish("Thermodynamics " + tag, "article", 30, "https://example.com/" + Ulid.next());

        JsonNode card = awaitSearch(tag, 1).get(0);
        assertThat(card.get("id").asString()).isEqualTo(id);
        assertThat(card.get("type").asString()).isEqualTo("resource");
        assertThat(card.get("subject").get("name").asString()).isEqualTo("Computer Science");
        assertThat(card.get("contributor").get("displayName").asString()).isEqualTo("Amina K.");
        assertThat(card.get("contributor").has("email")).isFalse();
        assertThat(card.get("hosts").get(0).asString()).isEqualTo("example.com");
        assertThat(card.get("resourceType").asString()).isEqualTo("article");
        assertThat(card.get("netVotes").asInt()).isZero();
        assertThat(card.get("commentCount").asInt()).isZero();
        assertThat(card.get("estimatedDurationMinutes").asInt()).isEqualTo(30);
    }

    @Test
    void everyWordMatchesAsAPrefixIgnoringCaseAndAccentsInTitleOrDescription() throws Exception {
        String thermo = publish("Les bases de la Thermodynamique " + tag, "article", 30, null);
        String algebra = publish("Algèbre linéaire " + tag, "article", 30, null);
        awaitSearch(tag, 2);

        assertThat(ids(search("THERMODYN bases " + tag))).containsExactly(thermo);
        assertThat(ids(search("algeb line " + tag))).containsExactly(algebra);
        assertThat(ids(search("about algèbre " + tag))).as("the description counts too").containsExactly(algebra);
        assertThat(ids(search("algebre thermodynamique " + tag))).isEmpty();
        assertThat(ids(search("&:* | !( " + tag))).as("operators can't be injected").hasSize(2);
    }

    @Test
    void filtersNarrowTheResults() throws Exception {
        String article = publish("Short read " + tag, "article", 20, "https://blog.example.org/" + Ulid.next());
        String course = publish("Long course " + tag, "course", 600, "https://example.com/" + Ulid.next());
        awaitSearch(tag, 2);
        String base = "/api/v1/contents?q=" + tag;

        assertThat(ids(get(base + "&resourceType=course"))).containsExactly(course);
        assertThat(ids(get(base + "&host=blog.example.org"))).containsExactly(article);
        assertThat(ids(get(base + "&durationMin=60"))).containsExactly(course);
        assertThat(ids(get(base + "&durationMax=59"))).containsExactly(article);
        assertThat(ids(get(base + "&language=en"))).hasSize(2);
        assertThat(ids(get(base + "&language=fr"))).isEmpty();
        assertThat(ids(get(base + "&type=guide"))).isEmpty();
        assertThat(ids(get(base + "&type=resource&entryLevel=NEWCOMER&subjectId=" + TestUsers.SUBJECT))).hasSize(2);
        assertThat(ids(get("/api/v1/contents?contributorId=" + contributor.id()))).containsExactlyInAnyOrder(article, course);
        assertThat(ids(get(base + "&period=week"))).hasSize(2);
    }

    @Test
    void everySortPagesAcrossPages() throws Exception {
        String a = publish("Sorted a " + tag, "article", 10, null);
        String b = publish("Sorted b " + tag, "article", 300, null);
        String c = publish("Sorted c " + tag, "article", 45, null);
        awaitSearch(tag, 3);

        assertThat(allPages("sort=newest")).containsExactly(c, b, a);
        assertThat(allPages("sort=longest")).containsExactly(b, c, a);
        assertThat(allPages("sort=shortest")).containsExactly(a, c, b);
        assertThat(allPages("sort=relevance")).containsExactlyInAnyOrder(a, b, c);

        // Votes move b to the top of the score sort (scores are computed asynchronously too).
        TestUsers.Account voter = TestUsers.signUp(port);
        assertThat(voter.browser().put("/api/v1/votes/resource/" + b, "{\"value\":\"UP\"}").statusCode()).isEqualTo(200);
        eventually(() -> allPages("sort=score").get(0).equals(b));
        assertThat(get("/api/v1/contents?q=" + tag + "&sort=score").get(0).get("netVotes").asInt()).isEqualTo(1);
    }

    @Test
    void aBadCursorIsRefused() throws Exception {
        assertThat(new TestBrowser(port).get("/api/v1/contents?cursor=nonsense").statusCode()).isEqualTo(400);
    }

    @Test
    void removedContentLeavesSearch() throws Exception {
        String id = publish("Soon removed " + tag, "article", 30, null);
        awaitSearch(tag, 1);
        TestUsers.Account moderator = TestUsers.withRole(port, jdbc, "MODERATOR");
        assertThat(moderator.browser().post("/api/v1/moderation/content/resource/" + id + "/remove",
                "{\"reason\":\"spam\"}").statusCode()).isEqualTo(204);
        eventually(() -> search(tag).isEmpty());
    }

    @Test
    void visitorsSeeAResourceSubjectAndContributor() throws Exception {
        String id = publish("Basics " + tag, "article", 30, null);
        TestBrowser visitor = new TestBrowser(port);

        JsonNode resource = TestBrowser.json(visitor.get("/api/v1/resources/" + id));
        assertThat(resource.get("status").asString()).isEqualTo("VISIBLE");
        assertThat(TestBrowser.json(visitor.get("/api/v1/subjects/" + resource.get("subjectId").asString()))
                .get("name").asString()).isEqualTo("Computer Science");
        HttpResponse<String> profile = visitor.get("/api/v1/users/" + resource.get("contributorId").asString());
        assertThat(TestBrowser.json(profile).get("displayName").asString()).isEqualTo("Amina K.");
        assertThat(profile.body()).doesNotContain("@example.com").doesNotContain("role");
        assertThat(visitor.get("/api/v1/hosts?q=exam").body()).contains("example.com");
    }

    private String publish(String title, String type, int minutes, String url) throws Exception {
        when(fetchers.fetch(any())).thenReturn(new Metadata(title, "About " + title, null, null, "en", null, null, true));
        String draftId = TestBrowser.json(contributor.browser().post("/api/v1/resources-drafts",
                "{\"url\":\"%s\"}".formatted(url == null ? "https://example.com/" + Ulid.next() : url)))
                .get("id").asString();
        HttpResponse<String> resource = contributor.browser().post("/api/v1/resources", """
                {"draftId":"%s","subjectId":"%s","entryLevel":"NEWCOMER","exitLevel":"BEGINNER",
                 "materialPurpose":"BREADTH","resourceType":"%s","estimatedDurationMinutes":%d}
                """.formatted(draftId, TestUsers.SUBJECT, type, minutes));
        assertThat(resource.statusCode()).as(resource.body()).isEqualTo(201);
        return TestBrowser.json(resource).get("id").asString();
    }

    private List<String> allPages(String params) throws Exception {
        List<String> ids = new ArrayList<>();
        String cursor = null;
        do {
            JsonNode page = TestBrowser.json(new TestBrowser(port).get("/api/v1/contents?limit=2&q=" + tag + "&" + params
                    + (cursor == null ? "" : "&cursor=" + cursor)));
            page.get("items").forEach(i -> ids.add(i.get("id").asString()));
            cursor = page.has("nextCursor") ? page.get("nextCursor").asString() : null;
        } while (cursor != null);
        return ids;
    }

    private JsonNode awaitSearch(String query, int count) throws Exception {
        eventually(() -> search(query).size() == count);
        return search(query);
    }

    private JsonNode search(String query) throws Exception {
        return get("/api/v1/contents?q=" + URLEncoder.encode(query, StandardCharsets.UTF_8));
    }

    private JsonNode get(String path) throws Exception {
        HttpResponse<String> response = new TestBrowser(port).get(path);
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        return TestBrowser.json(response).get("items");
    }

    private static List<String> ids(JsonNode items) {
        List<String> ids = new ArrayList<>();
        items.forEach(item -> ids.add(item.get("id").asString()));
        return ids;
    }
}
