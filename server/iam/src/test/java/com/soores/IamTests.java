package com.soores;

import static org.assertj.core.api.Assertions.assertThat;

import com.soores.shared.Ulid;
import java.net.http.HttpResponse;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;

// B1: profiles, bans, roles and administrators.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestInfrastructure.class)
class IamTests {

    @Autowired
    JdbcTemplate jdbc;

    @LocalServerPort
    int port;

    @Test
    void aUserEditsTheirProfileAndTheOtherServicesGetOnlyThePublicPart() throws Exception {
        TestUsers.Account user = TestUsers.signUp(port);
        String newName = "n" + Ulid.next().toLowerCase().substring(12);
        HttpResponse<String> edited = user.browser().patch("/api/v1/users/me", """
                {"username":"%s","bio":"I teach maths","avatarUrl":"https://img.example.com/me.png",
                 "links":["https://github.com/someone"],"lastName":"Benali"}
                """.formatted(newName));
        assertThat(edited.statusCode()).as(edited.body()).isEqualTo(200);
        JsonNode me = TestBrowser.json(user.browser().get("/api/v1/users/me"));
        assertThat(me.get("bio").asString()).isEqualTo("I teach maths");
        assertThat(me.get("status").asString()).isEqualTo("ACTIVE");
        JsonNode summary = TestBrowser.json(new TestBrowser(port).get("/api/v1/users/" + user.id()));
        assertThat(summary.get("displayName").asString()).isEqualTo("Amina B.");

        // Microhooks announced the change on iam-users (content's profile page and cards read their copy of it).
        TestUsers.eventually(() -> TestStreams.last("iam-users", user.id()).at("/payload/lastName").asString().equals("Benali"));
        JsonNode card = TestStreams.last("iam-users", user.id()).get("payload");
        assertThat(card.get("username").asString()).isEqualTo(newName);
        assertThat(card.get("links").get(0).asString()).isEqualTo("https://github.com/someone");
        assertThat(card.toString()).as("need-to-know: no email, no password hash")
                .doesNotContain("@example.com").doesNotContain("bcrypt").doesNotContain("passwordHash");
    }

    @Test
    void profileRulesAreEnforced() throws Exception {
        TestUsers.Account taken = TestUsers.signUp(port);
        TestUsers.Account user = TestUsers.signUp(port);
        assertThat(user.browser().patch("/api/v1/users/me", "{\"username\":\"%s\"}".formatted(taken.username().toUpperCase()))
                .statusCode()).isEqualTo(409);
        assertThat(user.browser().patch("/api/v1/users/me", "{\"avatarUrl\":\"http://insecure.example.com/a.png\"}")
                .statusCode()).isEqualTo(400);
        assertThat(user.browser().patch("/api/v1/users/me", "{\"links\":[\"javascript:alert(1)\"]}").statusCode())
                .isEqualTo(400);
        assertThat(user.browser().patch("/api/v1/users/me", """
                {"links":["https://a.example.com","https://b.example.com","https://c.example.com",
                          "https://d.example.com","https://e.example.com","https://f.example.com"]}
                """).statusCode()).as("at most 5 links").isEqualTo(400);
    }

    // Moderators ban in the content service, which sends BAN and UNBAN on the content-moderation stream.
    @Test
    void aBanFromModerationSignsTheUserOutAndTheyLearnWhyOnlyWithTheRightPassword() throws Exception {
        TestUsers.Account user = TestUsers.signUp(port);

        TestStreams.publish("content-moderation", user.id(), "BAN", Map.of("reason", "spam bot"));
        TestUsers.eventually(() -> user.browser().get("/api/v1/users/me").statusCode() == 204); // the session is gone

        TestBrowser browser = new TestBrowser(port);
        HttpResponse<String> right = browser.post("/api/v1/sessions",
                "{\"email\":\"%s\",\"password\":\"correct-horse\"}".formatted(user.email()));
        assertThat(right.statusCode()).isEqualTo(403);
        assertThat(TestBrowser.json(right).get("code").asString()).isEqualTo("banned");
        assertThat(TestBrowser.json(right).get("reason").asString()).isEqualTo("spam bot");
        HttpResponse<String> wrong = browser.post("/api/v1/sessions",
                "{\"email\":\"%s\",\"password\":\"wrong-password\"}".formatted(user.email()));
        assertThat(wrong.statusCode()).as("a wrong password reveals nothing").isEqualTo(401);
        TestUsers.eventually(() -> TestStreams.last("iam-users", user.id()).at("/payload/status").asString().equals("BANNED"));

        TestStreams.publish("content-moderation", user.id(), "UNBAN", Map.of("reason", "appeal accepted"));
        TestUsers.eventually(() -> new TestBrowser(port).post("/api/v1/sessions",
                "{\"email\":\"%s\",\"password\":\"correct-horse\"}".formatted(user.email())).statusCode() == 201);
    }

    @Test
    void anAdministratorPromotesAModeratorAndTheRoleTakesEffectAtOnce() throws Exception {
        TestUsers.Account admin = TestUsers.withRole(port, jdbc, "ADMINISTRATOR");
        TestUsers.Account user = TestUsers.signUp(port);

        JsonNode found = TestBrowser.json(admin.browser().get("/api/v1/admin/users?q=" + user.email()));
        assertThat(found.get("items").get(0).get("id").asString()).isEqualTo(user.id());
        assertThat(admin.browser().put("/api/v1/admin/users/" + user.id() + "/role", "{\"role\":\"MODERATOR\"}")
                .statusCode()).isEqualTo(200);
        assertThat(user.browser().get("/api/v1/users/me").statusCode()).as("old session ended").isEqualTo(204);
        TestUsers.Account moderator = TestUsers.signIn(port, user);
        assertThat(TestBrowser.json(moderator.browser().get("/api/v1/users/me")).get("role").asString()).isEqualTo("MODERATOR");

        assertThat(admin.browser().put("/api/v1/admin/users/" + admin.id() + "/role", "{\"role\":\"USER\"}")
                .statusCode()).as("not their own role").isEqualTo(403);
        TestUsers.Account otherAdmin = TestUsers.withRole(port, jdbc, "ADMINISTRATOR");
        assertThat(admin.browser().put("/api/v1/admin/users/" + otherAdmin.id() + "/role", "{\"role\":\"USER\"}")
                .statusCode()).as("not another admin").isEqualTo(403);
        assertThat(admin.browser().put("/api/v1/admin/users/" + user.id() + "/role", "{\"role\":\"ADMINISTRATOR\"}")
                .statusCode()).as("ADMINISTRATOR comes from configuration only").isEqualTo(400);
    }

    @Test
    void staffEndpointsAreForStaffOnly() throws Exception {
        TestUsers.Account user = TestUsers.signUp(port);
        TestUsers.Account moderator = TestUsers.withRole(port, jdbc, "MODERATOR");

        assertThat(user.browser().get("/api/v1/admin/users").statusCode()).isEqualTo(403);
        assertThat(moderator.browser().get("/api/v1/admin/users").statusCode()).isEqualTo(403);
    }
}
