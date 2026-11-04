package com.soores;

import static org.assertj.core.api.Assertions.assertThat;

import com.soores.resources.internal.metadata.MetadataFetchers;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.SerializationFeature;
import tools.jackson.databind.json.JsonMapper;

// The web app's TypeScript client is generated from web/openapi.json. This test fails when the API changed but that
// copy wasn't updated; `pnpm api:gen` (repository root) rewrites it (-PwriteOpenapi=true) and regenerates the client.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestDatabase.class)
class OpenApiSpecTests {

    private static final Path SPEC = Path.of("../web/openapi.json"); // Gradle runs tests from server/

    @MockitoBean
    MetadataFetchers fetchers;

    @LocalServerPort
    int port;

    @Test
    void theWebAppsCopyOfTheSpecIsUpToDate() throws Exception {
        HttpResponse<String> response = HttpClient.newHttpClient().send(
                HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/v3/api-docs")).build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).isEqualTo(200);

        JsonMapper json = JsonMapper.builder().enable(SerializationFeature.INDENT_OUTPUT).build();
        JsonNode current = json.readTree(response.body());
        if (Boolean.getBoolean("soores.openapi.write")) {
            Files.writeString(SPEC, json.writeValueAsString(current) + "\n");
            return;
        }
        assertThat(Files.exists(SPEC)).as("%s is missing: run `pnpm api:gen`", SPEC).isTrue();
        assertThat(json.readTree(Files.readString(SPEC)))
                .as("The API changed: run `pnpm api:gen` and commit web/openapi.json and the generated client")
                .isEqualTo(current);
    }
}
