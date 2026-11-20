package com.soores;

import static org.assertj.core.api.Assertions.assertThat;

import com.soores.shared.Ulid;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import tools.jackson.databind.JsonNode;

// Real HTTP against the real security filters, a real PostgreSQL and Redis, the way a browser would use the API.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestInfrastructure.class)
class AuthFlowTests {

    @LocalServerPort
    int port;

    @Test
    void signUpSignsInThenSignOutAndSignInAgain() throws Exception {
        TestBrowser browser = new TestBrowser(port);
        String email = uniqueEmail();

        HttpResponse<String> signUp = browser.post("/api/v1/users", signUpJson(email, "correct-horse"));
        assertThat(signUp.statusCode()).isEqualTo(201);
        assertThat(signUp.body()).doesNotContainIgnoringCase("password");
        assertThat(browser.cookies).containsKey("SESSION"); // signed in right away
        HttpResponse<String> me = browser.get("/api/v1/users/me");
        assertThat(me.statusCode()).isEqualTo(200);
        assertThat(json(me).get("email").asString()).isEqualTo(email);
        assertThat(json(me).get("role").asString()).isEqualTo("USER");
        assertThat(me.body()).doesNotContainIgnoringCase("password");

        String oldSession = browser.cookies.get("SESSION");
        assertThat(browser.delete("/api/v1/sessions/current").statusCode()).isEqualTo(204);
        assertThat(browser.get("/api/v1/users/me").statusCode()).as("no one signed in").isEqualTo(204);

        // Replaying the old cookie must not work: the session is gone from the session store too.
        browser.cookies.put("SESSION", oldSession);
        assertThat(browser.get("/api/v1/users/me").statusCode()).isEqualTo(204);
        assertThat(browser.patch("/api/v1/users/me", "{\"bio\":\"hi\"}").statusCode())
                .as("and it can't write").isEqualTo(401);
        browser.cookies.remove("SESSION");

        assertThat(browser.post("/api/v1/sessions", signInJson(email, "correct-horse")).statusCode()).isEqualTo(201);
        assertThat(browser.get("/api/v1/users/me").statusCode()).isEqualTo(200);
    }

    @Test
    void signingUpWhileSignedInReplacesTheSessionId() throws Exception {
        TestBrowser browser = new TestBrowser(port);
        browser.post("/api/v1/users", signUpJson(uniqueEmail(), "correct-horse"));
        String first = browser.cookies.get("SESSION");

        browser.post("/api/v1/users", signUpJson(uniqueEmail(), "correct-horse"));

        assertThat(browser.cookies.get("SESSION")).isNotEqualTo(first);
    }

    @Test
    void signingInAgainGivesANewSessionId() throws Exception {
        TestBrowser browser = new TestBrowser(port);
        String email = uniqueEmail();
        browser.post("/api/v1/users", signUpJson(email, "correct-horse"));
        browser.cookies.remove("SESSION");

        browser.post("/api/v1/sessions", signInJson(email, "correct-horse"));
        String first = browser.cookies.get("SESSION");
        browser.post("/api/v1/sessions", signInJson(email, "correct-horse"));

        assertThat(browser.cookies.get("SESSION")).isNotEqualTo(first);
    }

    @Test
    void emailCaseDoesNotMatter() throws Exception {
        TestBrowser browser = new TestBrowser(port);
        String email = uniqueEmail();
        browser.post("/api/v1/users", signUpJson(email.toUpperCase(), "correct-horse"));

        assertThat(browser.post("/api/v1/sessions", signInJson(email, "correct-horse")).statusCode()).isEqualTo(201);
    }

    @Test
    void wrongPasswordAndUnknownEmailGetTheSameAnswer() throws Exception {
        TestBrowser browser = new TestBrowser(port);
        String email = uniqueEmail();
        browser.post("/api/v1/users", signUpJson(email, "correct-horse"));

        HttpResponse<String> wrongPassword = browser.post("/api/v1/sessions", signInJson(email, "wrong-password"));
        HttpResponse<String> unknownEmail = browser.post("/api/v1/sessions", signInJson(uniqueEmail(), "wrong-password"));

        assertThat(wrongPassword.statusCode()).isEqualTo(401);
        assertThat(unknownEmail.statusCode()).isEqualTo(401);
        assertThat(json(wrongPassword).get("detail")).isEqualTo(json(unknownEmail).get("detail"));
    }

    @Test
    void fiveWrongPasswordsLockTheAccountForAWhileFromEveryAddress() throws Exception {
        String email = uniqueEmail();
        new TestBrowser(port).post("/api/v1/users", signUpJson(email, "correct-horse"));

        for (int i = 0; i < 5; i++) {
            assertThat(new TestBrowser(port).post("/api/v1/sessions", signInJson(email, "wrong-" + i)).statusCode())
                    .isEqualTo(401);
        }
        // Even the right password, from a new address: the password isn't checked while the account is locked.
        HttpResponse<String> locked = new TestBrowser(port).post("/api/v1/sessions", signInJson(email, "correct-horse"));
        assertThat(locked.statusCode()).isEqualTo(429);
        assertThat(locked.headers().firstValue("Retry-After")).isPresent();
        assertThat(json(locked).get("retryAfterSeconds").asInt()).isPositive();

        // Other accounts are not affected.
        String other = uniqueEmail();
        new TestBrowser(port).post("/api/v1/users", signUpJson(other, "correct-horse"));
        assertThat(new TestBrowser(port).post("/api/v1/sessions", signInJson(other, "correct-horse")).statusCode())
                .isEqualTo(201);
    }

    @Test
    void aBurstOfWrongPasswordsSentAtOnceStillStopsAtTheLimit() throws Exception {
        String email = uniqueEmail();
        new TestBrowser(port).post("/api/v1/users", signUpJson(email, "correct-horse"));
        List<TestBrowser> browsers = new ArrayList<>();
        for (int i = 0; i < 10; i++) browsers.add(new TestBrowser(port)); // each from its own address

        try (ExecutorService pool = Executors.newFixedThreadPool(10)) {
            List<Future<Integer>> answers = new ArrayList<>();
            for (TestBrowser browser : browsers) {
                answers.add(pool.submit(() -> browser.post("/api/v1/sessions", signInJson(email, "wrong")).statusCode()));
            }
            List<Integer> statuses = new ArrayList<>();
            for (Future<Integer> answer : answers) statuses.add(answer.get());
            assertThat(statuses).filteredOn(status -> status == 401).hasSize(5);
            assertThat(statuses).filteredOn(status -> status == 429).hasSize(5);
        }
    }

    @Test
    void oneAddressCanOnlySignUpSoManyTimes() throws Exception {
        String address = TestBrowser.randomPublicAddress();
        for (int i = 0; i < 10; i++) {
            assertThat(new TestBrowser(port, address).post("/api/v1/users", signUpJson(uniqueEmail(), "correct-horse"))
                    .statusCode()).isEqualTo(201);
        }
        assertThat(new TestBrowser(port, address).post("/api/v1/users", signUpJson(uniqueEmail(), "correct-horse"))
                .statusCode()).isEqualTo(429);
        assertThat(new TestBrowser(port).post("/api/v1/users", signUpJson(uniqueEmail(), "correct-horse"))
                .statusCode()).as("another address").isEqualTo(201);
    }

    @Test
    void takenEmailOrUsernameIsAConflict() throws Exception {
        TestBrowser browser = new TestBrowser(port);
        String email = uniqueEmail();
        String username = "u" + Ulid.next();
        assertThat(browser.post("/api/v1/users", signUpJson(username, email, "correct-horse")).statusCode()).isEqualTo(201);

        HttpResponse<String> takenEmail = browser.post("/api/v1/users",
                signUpJson("u" + Ulid.next(), email.toUpperCase(), "correct-horse"));
        assertThat(takenEmail.statusCode()).isEqualTo(409);
        assertThat(json(takenEmail).get("errors").propertyNames()).containsExactly("email");
        HttpResponse<String> takenUsername = browser.post("/api/v1/users",
                signUpJson(username.toLowerCase(), uniqueEmail(), "correct-horse"));
        assertThat(takenUsername.statusCode()).isEqualTo(409);
        assertThat(json(takenUsername).get("errors").propertyNames()).containsExactly("username");
    }

    @Test
    void badSignUpsAreRejected() throws Exception {
        TestBrowser browser = new TestBrowser(port);

        assertThat(browser.post("/api/v1/users", signUpJson(uniqueEmail(), "short")).statusCode()).isEqualTo(400);
        assertThat(browser.post("/api/v1/users", signUpJson(uniqueEmail(), "x".repeat(73))).statusCode()).isEqualTo(400);
        // 40 characters pass the size check, but they are 80 bytes: too long for BCrypt.
        assertThat(browser.post("/api/v1/users", signUpJson(uniqueEmail(), "é".repeat(40))).statusCode()).isEqualTo(400);
        assertThat(browser.post("/api/v1/users", signUpJson("not-an-email", "correct-horse")).statusCode()).isEqualTo(400);
        assertThat(browser.post("/api/v1/users", signUpJson("a b", uniqueEmail(), "correct-horse")).statusCode()).isEqualTo(400);
        assertThat(browser.post("/api/v1/users", signUpJson("ab", uniqueEmail(), "correct-horse")).statusCode()).isEqualTo(400);
        assertThat(browser.post("/api/v1/users", """
                {"username":"u%s","firstName":"","email":"%s","password":"correct-horse"}
                """.formatted(Ulid.next(), uniqueEmail())).statusCode()).isEqualTo(400);
    }

    @Test
    void validationErrorsNameTheFieldsWithoutEchoingThePassword() throws Exception {
        HttpResponse<String> response = new TestBrowser(port).post("/api/v1/users", signUpJson("a b", "not-an-email", "short"));

        assertThat(response.statusCode()).isEqualTo(400);
        assertThat(json(response).get("errors").propertyNames()).containsExactlyInAnyOrder("username", "email", "password");
        assertThat(response.body()).doesNotContain("\"short\"");
    }

    @Test
    void protectedEndpointsNeedASession() throws Exception {
        TestBrowser visitor = new TestBrowser(port);

        HttpResponse<String> me = visitor.get("/api/v1/users/me");
        assertThat(me.statusCode()).as("a visitor is a normal state, not an error").isEqualTo(204);
        assertThat(me.body()).isEmpty();
        assertThat(visitor.patch("/api/v1/users/me", "{}").statusCode()).as("other endpoints still need a session").isEqualTo(401);
        assertThat(visitor.get("/api/v1/admin/users").statusCode()).isEqualTo(401);
        assertThat(visitor.delete("/api/v1/sessions/current").statusCode()).isEqualTo(401);
        assertThat(visitor.cookies).doesNotContainKey("SESSION"); // visitors never cost us a session row
    }

    @Test
    void changesWithoutACsrfTokenAreRefused() throws Exception {
        TestBrowser browser = new TestBrowser(port);
        String email = uniqueEmail();
        browser.post("/api/v1/users", signUpJson(email, "correct-horse"));

        browser.sendCsrfHeader = false;
        assertThat(browser.patch("/api/v1/users/me", "{\"bio\":\"hi\"}").statusCode()).isEqualTo(403);
        assertThat(browser.delete("/api/v1/sessions/current").statusCode()).isEqualTo(403);
    }

    // The production build runs on port 3100 (`next start -p 3100`); its /api rewrite forwards the browser's Origin.
    @Test
    void theLocalProductionBuildMaySignIn() throws Exception {
        for (String origin : List.of("http://localhost:3000", "http://localhost:3100")) {
            HttpResponse<String> preflight = java.net.http.HttpClient.newHttpClient().send(
                    java.net.http.HttpRequest.newBuilder(java.net.URI.create("http://localhost:" + port + "/api/v1/sessions"))
                            .method("OPTIONS", java.net.http.HttpRequest.BodyPublishers.noBody())
                            .header("Origin", origin).header("Access-Control-Request-Method", "POST").build(),
                    HttpResponse.BodyHandlers.ofString());
            assertThat(preflight.statusCode()).as(origin).isEqualTo(200);
            assertThat(preflight.headers().firstValue("Access-Control-Allow-Origin")).as(origin).contains(origin);
        }
        HttpResponse<String> other = java.net.http.HttpClient.newHttpClient().send(
                java.net.http.HttpRequest.newBuilder(java.net.URI.create("http://localhost:" + port + "/api/v1/sessions"))
                        .method("OPTIONS", java.net.http.HttpRequest.BodyPublishers.noBody())
                        .header("Origin", "https://evil.example.com").header("Access-Control-Request-Method", "POST").build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(other.statusCode()).as("other origins stay refused").isEqualTo(403);
    }

    @Test
    void visitorsCanBrowse() throws Exception {
        TestBrowser visitor = new TestBrowser(port);

        assertThat(visitor.get("/api/v1/users/does-not-exist").statusCode()).isEqualTo(404);
        assertThat(visitor.get("/actuator/health").statusCode()).isEqualTo(200);
        assertThat(visitor.cookies).doesNotContainKey("SESSION");
    }

    private static String uniqueEmail() {
        return "user-" + Ulid.next().toLowerCase() + "@example.com";
    }

    private static String signUpJson(String email, String password) {
        return signUpJson("u" + Ulid.next(), email, password);
    }

    private static String signUpJson(String username, String email, String password) {
        return """
                {"username":"%s","firstName":"Test","email":"%s","password":"%s"}
                """.formatted(username, email, password);
    }

    private static String signInJson(String email, String password) {
        return "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password);
    }

    private static JsonNode json(HttpResponse<String> response) {
        return TestBrowser.json(response);
    }
}
