package com.soores;

import static org.assertj.core.api.Assertions.assertThat;

import com.soores.shared.Ulid;
import java.net.http.HttpResponse;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.Callable;
import org.awaitility.Awaitility;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.SimpleJdbcInsert;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextImpl;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.session.Session;
import org.springframework.session.SessionRepository;

// Signed-in accounts for the integration tests (the database is shared between test classes, so everything is
// unique per call). iam: through its real sign-up and sign-in endpoints.
final class TestUsers {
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

    // content and community: accounts come from iam. Writes the row the iam-users stream would write into this
    // service's user_views and the session iam would create at sign-in (in the shared Redis), then gives a browser
    // its cookie.
    static Account signedIn(int port, JdbcTemplate jdbc, SessionRepository<? extends Session> sessions)
            throws Exception {
        return signedIn(port, jdbc, sessions, "USER");
    }

    static Account signedIn(int port, JdbcTemplate jdbc, SessionRepository<? extends Session> sessions, String role)
            throws Exception {
        String id = Ulid.next();
        String username = "u" + id.toLowerCase().substring(10);
        // Only the columns this service's copy has (content keeps the role, community doesn't).
        new SimpleJdbcInsert(jdbc).withTableName("user_views").execute(Map.of("user_id", id,
                "microhooks_source_id", id, "username", username, "first_name", "Amina", "last_name", "Kabbaj",
                "role", role, "status", "ACTIVE", "created_at", Timestamp.from(Instant.now())));
        TestBrowser browser = new TestBrowser(port);
        browser.cookies.put("SESSION", Base64.getEncoder().encodeToString(session(sessions, id, role).getBytes()));
        return new Account(browser, id, username + "@example.com", username);
    }

    private static <S extends Session> String session(SessionRepository<S> sessions, String userId, String role) {
        UserDetails user = User.withUsername(userId).password("").roles(role).build();
        S session = sessions.createSession();
        session.setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, new SecurityContextImpl(
                UsernamePasswordAuthenticationToken.authenticated(user, null, user.getAuthorities())));
        sessions.save(session);
        return session.getId();
    }

    // Asynchronous listeners (content index, scores) catch up within seconds.
    static void eventually(Callable<Boolean> condition) {
        Awaitility.await().atMost(Duration.ofSeconds(10)).pollInterval(Duration.ofMillis(100)).until(condition);
    }
}
