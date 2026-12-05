package com.soores.notifications.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.google.auth.oauth2.AccessToken;
import com.google.auth.oauth2.GoogleCredentials;
import java.time.Instant;
import java.util.Date;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

// Firebase Cloud Messaging's HTTP v1 answers, and what FcmSender makes of them.
class FcmSenderTests {
    private static final String URL = "https://fcm.test/v1/projects/soores-test/messages:send";
    private static final Map<String, String> DATA = Map.of("title", "Hi", "body", "There", "url", "/en", "tag", "t",
            "lang", "en");

    private final RestClient.Builder builder = RestClient.builder().baseUrl("https://fcm.test");
    private final MockRestServiceServer firebase = MockRestServiceServer.bindTo(builder).build();
    private final GoogleCredentials credentials = GoogleCredentials.create(
            new AccessToken("oauth-token", Date.from(Instant.now().plusSeconds(3600))));

    @Test
    void aPushIsADataMessageForOneToken() {
        firebase.expect(requestTo(URL)).andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer oauth-token"))
                .andExpect(content().json("""
                        {"message":{"token":"tok","data":{"title":"Hi","url":"/en"},
                         "webpush":{"headers":{"TTL":"86400","Urgency":"normal"}}}}"""))
                .andRespond(withSuccess("{\"name\":\"projects/soores-test/messages/1\"}", MediaType.APPLICATION_JSON));
        assertThat(sender().send("tok", DATA)).isEqualTo(PushSender.Result.SENT);
        firebase.verify();
    }

    @Test
    void anUnregisteredTokenIsGoneAndOtherErrorsAreFailures() {
        firebase.expect(requestTo(URL)).andRespond(withStatus(HttpStatus.NOT_FOUND).contentType(MediaType.APPLICATION_JSON)
                .body("{\"error\":{\"status\":\"NOT_FOUND\",\"details\":[{\"errorCode\":\"UNREGISTERED\"}]}}"));
        firebase.expect(requestTo(URL)).andRespond(withStatus(HttpStatus.BAD_REQUEST).contentType(MediaType.APPLICATION_JSON)
                .body("{\"error\":{\"message\":\"The registration token is not a valid FCM registration token\"}}"));
        firebase.expect(requestTo(URL)).andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
        FcmSender sender = sender();
        assertThat(sender.send("old", DATA)).isEqualTo(PushSender.Result.GONE);
        assertThat(sender.send("bad", DATA)).isEqualTo(PushSender.Result.GONE);
        assertThat(sender.send("tok", DATA)).isEqualTo(PushSender.Result.FAILED);
        firebase.verify();
    }

    @Test
    void withoutCredentialsNothingIsSent() {
        FcmSender off = new FcmSender("", "https://fcm.test");
        assertThat(off.send("tok", DATA)).isEqualTo(PushSender.Result.FAILED);
    }

    private FcmSender sender() {
        return new FcmSender(credentials, "soores-test", builder);
    }
}
