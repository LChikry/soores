package com.soores;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.SerializationFeature;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

// The API contract, split by service. Each service keeps its part in its openapi.json; web/openapi.json is the four
// merged, and the web app's TypeScript client is generated from it. `pnpm api:gen` (repository root) rewrites both
// (-PwriteOpenapi=true) and regenerates the client. Paths are relative to the service folder, where Gradle runs tests.
final class OpenApiContract {
    private static final Path SERVICE = Path.of("openapi.json");
    private static final Path WEB = Path.of("../../web/openapi.json");
    private static final List<Path> SERVICES = List.of(Path.of("../iam/openapi.json"),
            Path.of("../content/openapi.json"), Path.of("../community/openapi.json"), Path.of("../notify/openapi.json"));
    private static final JsonMapper JSON = JsonMapper.builder().enable(SerializationFeature.INDENT_OUTPUT).build();

    private OpenApiContract() {}

    static void check(int port) throws Exception {
        HttpResponse<String> response = HttpClient.newHttpClient().send(
                HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/v3/api-docs")).build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).isEqualTo(200);
        JsonNode current = JSON.readTree(response.body());

        if (Boolean.getBoolean("soores.openapi.write")) {
            write(SERVICE, current);
            write(WEB, merged());
            return;
        }
        assertThat(Files.exists(SERVICE)).as("%s is missing: run `pnpm api:gen`", SERVICE).isTrue();
        assertThat(JSON.readTree(Files.readString(SERVICE)))
                .as("The API changed: run `pnpm api:gen` and commit the openapi.json files and the generated client")
                .isEqualTo(current);
        assertThat(JSON.readTree(Files.readString(WEB))).as("web/openapi.json is the services' parts: run `pnpm api:gen`")
                .isEqualTo(merged());
    }

    private static JsonNode merged() {
        List<JsonNode> parts = SERVICES.stream().filter(Files::exists).map(spec -> JSON.readTree(spec.toFile())).toList();
        ObjectNode all = (ObjectNode) parts.getFirst().deepCopy();
        parts.stream().skip(1).forEach(part -> merge(all, part));
        return all;
    }

    // Paths and schemas from every service; what they share (info, servers, common schemas) is identical. A map that
    // got another service's entries (paths, schemas) is sorted again, as springdoc writes it.
    private static void merge(ObjectNode into, JsonNode from) {
        boolean added = false;
        for (Map.Entry<String, JsonNode> field : from.properties()) {
            JsonNode existing = into.get(field.getKey());
            if (existing instanceof ObjectNode object && field.getValue().isObject()) {
                merge(object, field.getValue());
            } else {
                added |= existing == null;
                into.set(field.getKey(), field.getValue());
            }
        }
        if (added) {
            Map<String, JsonNode> sorted = new TreeMap<>();
            into.properties().forEach(field -> sorted.put(field.getKey(), field.getValue()));
            into.removeAll().setAll(sorted);
        }
    }

    private static void write(Path file, JsonNode spec) throws Exception {
        Files.writeString(file, JSON.writeValueAsString(spec) + "\n");
    }
}
