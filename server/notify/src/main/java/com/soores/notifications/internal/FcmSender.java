package com.soores.notifications.internal;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.auth.oauth2.ServiceAccountCredentials;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

// Firebase Cloud Messaging, HTTP v1 API: one POST per browser, authorized by the service account's OAuth token
// (google-auth-library refreshes it). Messages carry data only; the site's own service worker shows them, so Firebase's
// worker never runs in the browser. Without credentials nothing is sent and the rest of the service works.
@Component
class FcmSender implements PushSender {
    private static final Logger log = LoggerFactory.getLogger(FcmSender.class);
    private static final String SCOPE = "https://www.googleapis.com/auth/firebase.messaging";

    private final GoogleCredentials credentials; // null: sending is off
    private final String projectId;
    private final RestClient client;

    @Autowired
    FcmSender(@Value("${soores.firebase.credentials:}") String path,
              @Value("${soores.firebase.endpoint:https://fcm.googleapis.com}") String endpoint) {
        this(load(path), RestClient.builder().baseUrl(endpoint));
    }

    private FcmSender(ServiceAccountCredentials account, RestClient.Builder client) {
        this(account == null ? null : account.createScoped(List.of(SCOPE)),
                account == null ? null : account.getProjectId(), client);
    }

    // Tests: any credentials, a mocked server.
    FcmSender(GoogleCredentials credentials, String projectId, RestClient.Builder client) {
        this.credentials = credentials;
        this.projectId = projectId;
        this.client = client.build();
        if (credentials == null) {
            log.info("Push notifications are off: SOORES_FIREBASE_CREDENTIALS is not set");
        }
    }

    private static ServiceAccountCredentials load(String path) {
        if (path == null || path.isBlank()) return null;
        try {
            byte[] key = Files.readAllBytes(Path.of(path));
            if (new String(key, StandardCharsets.UTF_8).strip().equals("{}")) return null; // soores.sh's placeholder
            return ServiceAccountCredentials.fromStream(new ByteArrayInputStream(key));
        } catch (Exception e) {
            log.warn("Push notifications are off: can't read the Firebase key at {} ({})", path, e.getMessage());
            return null;
        }
    }

    @Override
    public Result send(String token, Map<String, String> data) {
        if (credentials == null) return Result.FAILED;
        try {
            String bearer;
            synchronized (credentials) {
                credentials.refreshIfExpired();
                bearer = credentials.getAccessToken().getTokenValue();
            }
            Map<String, Object> message = Map.of("message", Map.of("token", token, "data", data,
                    // TTL: a phone that is off for a day still gets it; normal urgency spares the battery.
                    "webpush", Map.of("headers", Map.of("TTL", "86400", "Urgency", "normal"))));
            return client.post().uri("/v1/projects/{project}/messages:send", projectId)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + bearer)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(message)
                    .exchange((request, response) -> {
                        if (response.getStatusCode().is2xxSuccessful()) return Result.SENT;
                        String error = new String(response.getBody().readAllBytes(), StandardCharsets.UTF_8);
                        int status = response.getStatusCode().value();
                        // UNREGISTERED (404): the browser unsubscribed or the token expired. A 400 about the token
                        // itself: it was never valid. Both mean: forget this device.
                        if (status == 404 || error.contains("UNREGISTERED")
                                || (status == 400 && error.contains("registration token"))) {
                            return Result.GONE;
                        }
                        log.warn("Firebase refused a push ({}): {}", status, error);
                        return Result.FAILED;
                    });
        } catch (Exception e) {
            log.warn("A push could not be sent: {}", e.getMessage());
            return Result.FAILED;
        }
    }
}
