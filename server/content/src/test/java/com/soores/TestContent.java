package com.soores;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.soores.resources.internal.metadata.Metadata;
import com.soores.resources.internal.metadata.MetadataFetchers;
import com.soores.shared.Ulid;
import java.net.http.HttpResponse;

// Published resources for content's integration tests.
final class TestContent {
    // Base subjects from V1__catalog.sql: only administrators create subjects now.
    static final String SUBJECT = "01M0WCN9G00SKHS01HFYHV2YCX";   // Computer Science
    static final String SUBJECT_2 = "01M0WCQ4307TRMCT2JAYYXCG7V"; // Programming

    private TestContent() {}

    static String publishResource(TestUsers.Account a, MetadataFetchers fetchers, String title, String type)
            throws Exception {
        return publishResource(a, fetchers, title, type, "https://example.com/" + Ulid.next());
    }

    static String publishResource(TestUsers.Account a, MetadataFetchers fetchers, String title, String type, String url)
            throws Exception {
        when(fetchers.fetch(any())).thenReturn(new Metadata(title, "About " + title, "https://img.example.com/t.png",
                null, "en", 30, null, true));
        HttpResponse<String> draft = a.browser().post("/api/v1/resources-drafts", "{\"url\":\"%s\"}".formatted(url));
        assertThat(draft.statusCode()).as(draft.body()).isEqualTo(201);
        HttpResponse<String> resource = a.browser().post("/api/v1/resources", """
                {"draftId":"%s","subjectId":"%s","entryLevel":"NEWCOMER","exitLevel":"BEGINNER",
                 "materialPurpose":"BREADTH","resourceType":"%s"}
                """.formatted(TestBrowser.json(draft).get("id").asString(), SUBJECT, type));
        assertThat(resource.statusCode()).as(resource.body()).isEqualTo(201);
        return TestBrowser.json(resource).get("id").asString();
    }
}
