package com.soores;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.soores.resources.internal.metadata.Metadata;
import com.soores.resources.internal.metadata.MetadataFetchers;
import com.soores.shared.Ulid;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.Collections;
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

// Step 1 of adding a resource, the draft: who can see it, resuming it, discarding it, and duplicate links.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestDatabase.class)
class DraftsTests {

    @MockitoBean
    MetadataFetchers fetchers;

    @LocalServerPort
    int port;

    @Autowired
    JdbcTemplate jdbc;

    private TestBrowser owner;
    private TestBrowser other;
    private String subjectId;

    @BeforeEach
    void twoSignedInUsers() throws Exception {
        when(fetchers.fetch(any())).thenReturn(new Metadata("A title", "desc", null, null, "en", 10, null, true));
        owner = signedIn();
        other = signedIn();
        subjectId = json(owner.post("/api/v1/subjects", "{\"name\":\"Subject %s\"}".formatted(Ulid.next())))
                .get("id").asString();
    }

    @Test
    void onlyTheOwnerSeesFinishesOrDiscardsADraft() throws Exception {
        JsonNode draft = json(owner.post("/api/v1/resources-drafts", url()));
        String id = draft.get("id").asString();
        assertThat(draft.get("expiresAt").asString()).isNotBlank();

        assertThat(owner.get("/api/v1/resources-drafts/" + id).statusCode()).isEqualTo(200);
        assertThat(ids(json(owner.get("/api/v1/resources-drafts")))).contains(id);

        assertThat(other.get("/api/v1/resources-drafts/" + id).statusCode()).isEqualTo(404);
        assertThat(ids(json(other.get("/api/v1/resources-drafts")))).doesNotContain(id);
        assertThat(other.post("/api/v1/resources", publishJson(id)).statusCode()).isEqualTo(404);
        assertThat(other.delete("/api/v1/resources-drafts/" + id).statusCode()).isEqualTo(404);

        assertThat(owner.delete("/api/v1/resources-drafts/" + id).statusCode()).isEqualTo(204);
        assertThat(owner.get("/api/v1/resources-drafts/" + id).statusCode()).isEqualTo(404);
    }

    @Test
    void pastingTheSameLinkAgainResumesTheDraft() throws Exception {
        String link = url();
        String first = json(owner.post("/api/v1/resources-drafts", link)).get("id").asString();

        assertThat(json(owner.post("/api/v1/resources-drafts", link)).get("id").asString()).isEqualTo(first);
        assertThat(json(other.post("/api/v1/resources-drafts", link)).get("id").asString())
                .as("another user gets a draft of their own").isNotEqualTo(first);
    }

    @Test
    void pastingALinkWhoseDraftExpiredStartsANewDraft() throws Exception {
        String link = url();
        String first = json(owner.post("/api/v1/resources-drafts", link)).get("id").asString();
        jdbc.update("UPDATE resource_drafts SET created_at = now() - interval '25 hours' WHERE draft_id = ?", first);

        HttpResponse<String> again = owner.post("/api/v1/resources-drafts", link);
        assertThat(again.statusCode()).isEqualTo(201);
        assertThat(json(again).get("id").asString()).isNotEqualTo(first);
    }

    @Test
    void aLinkThatIsAlreadyAResourceNamesIt() throws Exception {
        String link = url();
        String draftId = json(owner.post("/api/v1/resources-drafts", link)).get("id").asString();
        String resourceId = json(owner.post("/api/v1/resources", publishJson(draftId))).get("id").asString();

        HttpResponse<String> again = other.post("/api/v1/resources-drafts", link);
        assertThat(again.statusCode()).isEqualTo(409);
        assertThat(json(again).get("resourceId").asString()).isEqualTo(resourceId);
        assertThat(owner.get("/api/v1/resources-drafts/" + draftId).statusCode()).as("published: gone").isEqualTo(404);
    }

    @Test
    void theContributorCorrectsOrRemovesWhatWasFetched() throws Exception {
        String draftId = json(owner.post("/api/v1/resources-drafts", url())).get("id").asString(); // fetched: "desc", en
        HttpResponse<String> published = owner.post("/api/v1/resources", """
                {"draftId":"%s","subjectId":"%s","entryLevel":"NEWCOMER","exitLevel":"BEGINNER",
                 "materialPurpose":"BREADTH","resourceType":"course",
                 "description":"","instructors":"Ada Lovelace","languageCode":"fr"}
                """.formatted(draftId, subjectId));
        assertThat(published.statusCode()).isEqualTo(201);
        JsonNode resource = json(published);
        assertThat(resource.has("description")).as("removed").isFalse();
        assertThat(resource.get("instructors").asString()).isEqualTo("Ada Lovelace");
        assertThat(resource.get("language").asString()).isEqualTo("fr");
    }

    @Test
    void moreThanTenPrerequisitesAreRefused() throws Exception {
        String draftId = json(owner.post("/api/v1/resources-drafts", url())).get("id").asString();
        String ids = String.join(",", Collections.nCopies(11, "\"x\""));
        HttpResponse<String> published = owner.post("/api/v1/resources", publishJson(draftId)
                .replace("\"resourceType\":\"course\"", "\"resourceType\":\"course\",\"prerequisiteIds\":[" + ids + "]"));
        assertThat(published.statusCode()).isEqualTo(400);
        assertThat(json(published).get("errors").propertyNames()).contains("prerequisiteIds");
    }

    @Test
    void visitorsHaveNoDraftsButSeeTheChoices() throws Exception {
        TestBrowser visitor = new TestBrowser(port);
        assertThat(visitor.get("/api/v1/resources-drafts").statusCode()).isEqualTo(401);
        assertThat(json(visitor.get("/api/v1/resource-types")).toString()).contains("\"course\"");
        assertThat(json(visitor.get("/api/v1/languages")).toString()).contains("\"code\":\"fr\"");
    }

    private TestBrowser signedIn() throws Exception {
        TestBrowser browser = new TestBrowser(port);
        browser.post("/api/v1/users", """
                {"username":"u%s","firstName":"Test","email":"user-%s@example.com","password":"correct-horse"}
                """.formatted(Ulid.next(), Ulid.next().toLowerCase()));
        return browser;
    }

    private String publishJson(String draftId) {
        return """
                {"draftId":"%s","subjectId":"%s","entryLevel":"NEWCOMER","exitLevel":"BEGINNER",
                 "materialPurpose":"BREADTH","resourceType":"course"}
                """.formatted(draftId, subjectId);
    }

    private static String url() {
        return "{\"url\":\"https://example.com/%s\"}".formatted(Ulid.next());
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
