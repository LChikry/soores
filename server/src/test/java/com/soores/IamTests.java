package com.soores;

import static org.assertj.core.api.Assertions.assertThat;

import com.soores.resources.internal.metadata.MetadataFetchers;
import com.soores.shared.Ulid;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.JsonNode;

// B1: profiles, bans, roles, administrators and subjects.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestDatabase.class)
class IamTests {

    @MockitoBean
    MetadataFetchers fetchers;

    @Autowired
    JdbcTemplate jdbc;

    @LocalServerPort
    int port;

    @Test
    void aUserEditsTheirProfileAndAnyoneSeesThePublicPart() throws Exception {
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

        JsonNode profile = TestBrowser.json(new TestBrowser(port).get("/api/v1/profiles/" + newName.toUpperCase()));
        assertThat(profile.get("displayName").asString()).isEqualTo("Amina B.");
        assertThat(profile.get("avatarUrl").asString()).isEqualTo("https://img.example.com/me.png");
        assertThat(profile.get("links").get(0).asString()).isEqualTo("https://github.com/someone");
        assertThat(profile.get("contributions").get("resources").asInt()).isZero();
        assertThat(profile.toString()).doesNotContain("@example.com");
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

    @Test
    void aBannedUserIsSignedOutAndCantSignInButLearnsWhyWithTheRightPassword() throws Exception {
        TestUsers.Account user = TestUsers.signUp(port);
        TestUsers.Account moderator = TestUsers.withRole(port, jdbc, "MODERATOR");

        assertThat(moderator.browser().post("/api/v1/moderation/users/" + user.id() + "/ban",
                "{\"reason\":\"spam bot\",\"removeContent\":false}").statusCode()).isEqualTo(204);
        assertThat(user.browser().get("/api/v1/users/me").statusCode()).as("the session is gone").isEqualTo(204);

        TestBrowser browser = new TestBrowser(port);
        HttpResponse<String> right = browser.post("/api/v1/sessions",
                "{\"email\":\"%s\",\"password\":\"correct-horse\"}".formatted(user.email()));
        assertThat(right.statusCode()).isEqualTo(403);
        assertThat(TestBrowser.json(right).get("code").asString()).isEqualTo("banned");
        assertThat(TestBrowser.json(right).get("reason").asString()).isEqualTo("spam bot");
        HttpResponse<String> wrong = browser.post("/api/v1/sessions",
                "{\"email\":\"%s\",\"password\":\"wrong-password\"}".formatted(user.email()));
        assertThat(wrong.statusCode()).as("a wrong password reveals nothing").isEqualTo(401);

        assertThat(moderator.browser().post("/api/v1/moderation/users/" + user.id() + "/unban",
                "{\"reason\":\"appeal accepted\"}").statusCode()).isEqualTo(204);
        TestUsers.signIn(port, user);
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
        assertThat(moderator.browser().get("/api/v1/moderation/queue").statusCode()).isEqualTo(200);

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
        assertThat(user.browser().get("/api/v1/moderation/queue").statusCode()).isEqualTo(403);
        assertThat(user.browser().post("/api/v1/subjects", "{\"name\":\"x\"}").statusCode()).isEqualTo(403);
        assertThat(moderator.browser().post("/api/v1/subjects", "{\"name\":\"x\"}").statusCode()).isEqualTo(403);
    }

    @Test
    void administratorsCreateAndRenameSubjects() throws Exception {
        TestUsers.Account admin = TestUsers.withRole(port, jdbc, "ADMINISTRATOR");
        String name = "Chemistry " + Ulid.next();
        HttpResponse<String> created = admin.browser().post("/api/v1/subjects", "{\"name\":\"%s\"}".formatted(name));
        assertThat(created.statusCode()).isEqualTo(201);
        String id = TestBrowser.json(created).get("id").asString();

        assertThat(admin.browser().patch("/api/v1/subjects/" + id, "{\"name\":\"Computer science\"}").statusCode())
                .as("a name clash ignoring case").isEqualTo(409);
        HttpResponse<String> renamed = admin.browser().patch("/api/v1/subjects/" + id, "{\"name\":\"%s!\"}".formatted(name));
        assertThat(TestBrowser.json(renamed).get("name").asString()).isEqualTo(name + "!");
        assertThat(new TestBrowser(port).get("/api/v1/subjects").body()).contains(name + "!");
    }
}
