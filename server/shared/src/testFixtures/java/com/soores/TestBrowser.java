package com.soores;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

// Keeps cookies between requests and echoes the CSRF cookie in a header, like the web client does.
// Each browser comes from its own address (X-Forwarded-For, which the server trusts from localhost, as from the
// Next.js proxy): otherwise every test would share one sign-in rate limit.
class TestBrowser {
    final Map<String, String> cookies = new HashMap<>();
    final Map<String, String> headers = new HashMap<>(); // sent with every request
    final HttpClient http = HttpClient.newHttpClient();
    final int port;
    boolean sendCsrfHeader = true;

    TestBrowser(int port) throws IOException, InterruptedException {
        this(port, randomPublicAddress());
    }

    TestBrowser(int port, String clientAddress) throws IOException, InterruptedException {
        this.port = port;
        headers.put("X-Forwarded-For", clientAddress);
        get("/api/v1/resources"); // the first visit hands out the XSRF-TOKEN cookie
    }

    static String randomPublicAddress() {
        ThreadLocalRandom random = ThreadLocalRandom.current();
        return "203.0.%d.%d".formatted(random.nextInt(256), random.nextInt(1, 255)); // TEST-NET-3, never routed
    }

    static JsonNode json(HttpResponse<String> response) {
        return JsonMapper.builder().build().readTree(response.body());
    }

    HttpResponse<String> get(String path) throws IOException, InterruptedException {
        return send("GET", path, null);
    }

    HttpResponse<String> post(String path, String body) throws IOException, InterruptedException {
        return send("POST", path, body);
    }

    HttpResponse<String> delete(String path) throws IOException, InterruptedException {
        return send("DELETE", path, null);
    }

    HttpResponse<String> delete(String path, String body) throws IOException, InterruptedException {
        return send("DELETE", path, body);
    }

    HttpResponse<String> put(String path, String body) throws IOException, InterruptedException {
        return send("PUT", path, body);
    }

    HttpResponse<String> patch(String path, String body) throws IOException, InterruptedException {
        return send("PATCH", path, body);
    }

    private HttpResponse<String> send(String method, String path, String body) throws IOException, InterruptedException {
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        if (body != null) request.header("Content-Type", "application/json");
        headers.forEach(request::header);
        if (!cookies.isEmpty()) {
            request.header("Cookie", cookies.entrySet().stream()
                    .map(c -> c.getKey() + "=" + c.getValue())
                    .collect(Collectors.joining("; ")));
        }
        if (sendCsrfHeader && cookies.containsKey("XSRF-TOKEN")) {
            request.header("X-XSRF-TOKEN", cookies.get("XSRF-TOKEN"));
        }
        HttpResponse<String> response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
        for (String header : response.headers().allValues("Set-Cookie")) {
            String[] nameAndValue = header.split(";")[0].split("=", 2);
            if (nameAndValue[1].isEmpty() || header.contains("Max-Age=0")) {
                cookies.remove(nameAndValue[0]);
            } else {
                cookies.put(nameAndValue[0], nameAndValue[1]);
            }
        }
        return response;
    }
}
