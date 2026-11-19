package com.soores;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.soores.resources.internal.metadata.Metadata;
import com.soores.resources.internal.metadata.MetadataFetchers;
import com.soores.shared.Ulid;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.concurrent.Callable;
import org.awaitility.Awaitility;
import org.springframework.jdbc.core.JdbcTemplate;

// Accounts, staff roles and published resources for the integration tests (the database is shared between test
// classes, so everything is unique per call).
final class TestUsers {
    // Base subjects from V1__catalog.sql: only administrators create subjects now.
    static final String SUBJECT = "01M0WCN9G00SKHS01HFYHV2YCX";   // Computer Science
    static final String SUBJECT_2 = "01M0WCQ4307TRMCT2JAYYXCG7V"; // Programming

    record Account(TestBrowser browser, String id, String email, String username) {}

    private TestUsers() {}

    static Account signUp(int port) throws Exception {
        return signUp(port, "Amina", "Kabbaj");
    }

    static Account signUp(int port, String firstName, String lastName) throws Exception {
        TestBrowser browser = new TestBrowser(port);
        String username = "u" + Ulid.next().toLowerCase().substring(10);
        String email = username + "@example.com";
        HttpResponse<String> response = browser.post("/api/v1/users", """
                {"username":"%s","firstName":"%s","lastName":"%s","email":"%s","password":"correct-horse"}
                """.formatted(username, firstName, lastName, email));
        assertThat(response.statusCode()).isEqualTo(201);
        return new Account(browser, TestBrowser.json(response).get("id").asString(), email, username);
    }

    // A role is read at sign-in, so the account signs in again in a fresh browser after the change.
    static Account withRole(int port, JdbcTemplate jdbc, String role) throws Exception {
        Account account = signUp(port);
        jdbc.update("UPDATE users SET role = ? WHERE user_id = ?", role, account.id());
        return signIn(port, account);
    }

    static Account signIn(int port, Account account) throws Exception {
        TestBrowser browser = new TestBrowser(port);
        HttpResponse<String> response = browser.post("/api/v1/sessions",
                "{\"email\":\"%s\",\"password\":\"correct-horse\"}".formatted(account.email()));
        assertThat(response.statusCode()).isEqualTo(201);
        return new Account(browser, account.id(), account.email(), account.username());
    }

    static String publishResource(Account a, MetadataFetchers fetchers, String title, String type) throws Exception {
        return publishResource(a, fetchers, title, type, "https://example.com/" + Ulid.next());
    }

    static String publishResource(Account a, MetadataFetchers fetchers, String title, String type, String url)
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

    // Asynchronous listeners (content index, scores) catch up within seconds.
    static void eventually(Callable<Boolean> condition) {
        Awaitility.await().atMost(Duration.ofSeconds(10)).pollInterval(Duration.ofMillis(100)).until(condition);
    }
}
