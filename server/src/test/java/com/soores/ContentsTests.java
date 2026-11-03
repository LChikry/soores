package com.soores;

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
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.JsonNode;

// GET /api/v1/contents: the cards Explore and search show, and how search matches titles.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestDatabase.class)
class ContentsTests {

    @MockitoBean
    MetadataFetchers fetchers;

    @LocalServerPort
    int port;

    // Unique per test run, so searches only match this test's resources (the database is shared).
    private final String tag = "t" + Ulid.next().substring(16).toLowerCase();
    private TestBrowser contributor;
    private String subjectId;

    @BeforeEach
    void signInAndCreateASubject() throws Exception {
        contributor = new TestBrowser(port);
        String email = "user-" + Ulid.next().toLowerCase() + "@example.com";
        contributor.post("/api/v1/users", """
                {"username":"u%s","firstName":"Amina","lastName":"Kabbaj","email":"%s","password":"correct-horse"}
                """.formatted(Ulid.next(), email)); // signs in too
        subjectId = json(contributor.post("/api/v1/subjects", "{\"name\":\"Physics %s\"}".formatted(Ulid.next())))
                .get("id").asString();
    }

    @Test
    void aCardNamesItsSubjectAndContributor() throws Exception {
        String id = publish("Thermodynamics " + tag);

        JsonNode card = search(tag).get(0);
        assertThat(card.get("id").asString()).isEqualTo(id);
        assertThat(card.get("type").asString()).isEqualTo("resource");
        assertThat(card.get("subject").get("name").asString()).startsWith("Physics ");
        assertThat(card.get("contributor").get("displayName").asString()).isEqualTo("Amina K.");
        assertThat(card.get("contributor").has("email")).isFalse();
        assertThat(card.get("entryLevel").asString()).isEqualTo("NEWCOMER");
        assertThat(card.get("rankingScore").asInt()).isZero();
        assertThat(card.has("thumbnailUrl")).as("null fields are left out").isFalse();
    }

    @Test
    void everyWordMustMatchInAnyOrderIgnoringCaseAndAccents() throws Exception {
        String thermo = publish("Les bases de la Thermodynamique " + tag);
        String algebra = publish("Algèbre linéaire " + tag);
        String learning = publish("Machine Learning, a crash course " + tag);

        assertThat(ids(search("THERMODYNAMIQUE bases " + tag))).containsExactly(thermo);
        assertThat(ids(search("algebre lineaire " + tag))).containsExactly(algebra);
        assertThat(ids(search("learning machine " + tag))).containsExactly(learning);
        assertThat(ids(search("machine thermodynamique " + tag))).isEmpty();
        assertThat(ids(search(tag))).containsExactly(learning, algebra, thermo); // newest first
    }

    @Test
    void likeWildcardsInTheQueryAreMatchedLiterally() throws Exception {
        String percent = publish("100% free " + tag);
        publish("100 free things " + tag);

        assertThat(ids(search("100% " + tag))).containsExactly(percent);
        assertThat(ids(search("_ " + tag))).isEmpty();
    }

    @Test
    void pagesFollowTheCursor() throws Exception {
        String oldest = publish("Paged one " + tag);
        String middle = publish("Paged two " + tag);
        String newest = publish("Paged three " + tag);

        JsonNode first = json(new TestBrowser(port).get("/api/v1/contents?limit=2&search_query=paged%20" + tag));
        assertThat(ids(first.get("items"))).containsExactly(newest, middle);
        JsonNode second = json(new TestBrowser(port).get("/api/v1/contents?limit=2&search_query=paged%20" + tag
                + "&cursor=" + first.get("nextCursor").asString()));
        assertThat(ids(second.get("items"))).containsExactly(oldest);
        assertThat(second.has("nextCursor")).isFalse();
    }

    @Test
    void visitorsSeeAResourceWithItsPrerequisitesSubjectAndContributor() throws Exception {
        String basics = publish("Basics " + tag);
        String advanced = publish("Advanced " + tag, basics);
        TestBrowser visitor = new TestBrowser(port);

        JsonNode resource = json(visitor.get("/api/v1/resources/" + advanced));
        assertThat(resource.get("prerequisites").get(0).get("id").asString()).isEqualTo(basics);
        assertThat(resource.get("prerequisites").get(0).get("title").asString()).isEqualTo("Basics " + tag);

        HttpResponse<String> subject = visitor.get("/api/v1/subjects/" + resource.get("subjectId").asString());
        assertThat(subject.statusCode()).isEqualTo(200);
        assertThat(json(subject).get("name").asString()).startsWith("Physics ");

        HttpResponse<String> profile = visitor.get("/api/v1/users/" + resource.get("contributorId").asString());
        assertThat(profile.statusCode()).isEqualTo(200);
        assertThat(json(profile).get("displayName").asString()).isEqualTo("Amina K.");
        assertThat(profile.body()).doesNotContain("@example.com").doesNotContain("role");

        assertThat(visitor.get("/api/v1/users/me").statusCode()).as("still private").isEqualTo(401);
        assertThat(visitor.get("/api/v1/users/nobody").statusCode()).isEqualTo(404);
        assertThat(visitor.get("/api/v1/subjects/nothing").statusCode()).isEqualTo(404);
        assertThat(visitor.get("/api/v1/subjects").statusCode()).as("the full list stays private").isEqualTo(401);
    }

    private String publish(String title, String... prerequisiteIds) throws Exception {
        when(fetchers.fetch(any())).thenReturn(new Metadata(title, null, null, null, "en", 30, null, true));
        String draftId = json(contributor.post("/api/v1/resources-drafts",
                "{\"url\":\"https://example.com/%s\"}".formatted(Ulid.next()))).get("id").asString();
        HttpResponse<String> resource = contributor.post("/api/v1/resources", """
                {"draftId":"%s","subjectId":"%s","entryLevel":"NEWCOMER","exitLevel":"BEGINNER",
                 "materialPurpose":"BREADTH","resourceType":"article","prerequisiteIds":[%s]}
                """.formatted(draftId, subjectId, String.join(",", List.of(prerequisiteIds).stream()
                        .map(id -> "\"" + id + "\"").toList())));
        assertThat(resource.statusCode()).isEqualTo(201);
        return json(resource).get("id").asString();
    }

    private JsonNode search(String query) throws Exception {
        String encoded = URLEncoder.encode(query, StandardCharsets.UTF_8);
        return json(new TestBrowser(port).get("/api/v1/contents?search_query=" + encoded)).get("items");
    }

    private static List<String> ids(JsonNode items) {
        List<String> ids = new ArrayList<>();
        items.forEach(item -> ids.add(item.get("id").asString()));
        return ids;
    }

    private static JsonNode json(HttpResponse<String> response) {
        return TestBrowser.json(response);
    }
}
