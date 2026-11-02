package com.soores.resources.internal.metadata;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

// None of these touch the network: the hosts' answers are faked, and the addresses are literal IPs or localhost.
class MetadataFetchersTests {

    private static final URI PUBLIC_URL = URI.create("http://93.184.216.34/page");
    private static final URI VIDEO = URI.create("https://youtube.com/watch?v=abc123");

    private final RestClient.Builder builder = RestClient.builder();
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

    private static Metadata titled(String title) {
        return new Metadata(title, null, null, null, null, null, null, true);
    }

    private static MetadataFetcher fake(boolean supports, Optional<Metadata> answer, List<String> calls, String name) {
        return new MetadataFetcher() {
            @Override
            public boolean supports(URI url) {
                return supports;
            }

            @Override
            public Optional<Metadata> fetch(URI url) {
                calls.add(name);
                return answer;
            }
        };
    }

    @Test
    void theFirstFetcherWithAnAnswerWins() {
        List<String> calls = new ArrayList<>();
        MetadataFetchers chain = new MetadataFetchers(List.of(
                fake(false, Optional.of(titled("skipped")), calls, "unsupported"),
                fake(true, Optional.empty(), calls, "failing"),
                fake(true, Optional.of(titled("winner")), calls, "working"),
                fake(true, Optional.of(titled("never asked")), calls, "last")));

        assertThat(chain.fetch(PUBLIC_URL).title()).isEqualTo("winner");
        assertThat(calls).containsExactly("failing", "working");
    }

    @Test
    void noAnswerAtAllMeansUnreachable() {
        MetadataFetchers chain = new MetadataFetchers(List.of(fake(true, Optional.empty(), new ArrayList<>(), "failing")));

        assertThat(chain.fetch(PUBLIC_URL).reachable()).isFalse();
    }

    @ParameterizedTest
    @ValueSource(strings = {"http://127.0.0.1/x", "http://localhost/x", "http://10.0.0.5/x", "http://192.168.1.1/x",
            "http://169.254.169.254/latest/meta-data", "http://[::1]/x", "http://[fd00::1]/x", "http://0.0.0.0/x"})
    void privateAddressesNeverReachAFetcher(String url) {
        List<String> calls = new ArrayList<>();
        MetadataFetchers chain = new MetadataFetchers(List.of(fake(true, Optional.of(titled("x")), calls, "any")));

        assertThatThrownBy(() -> chain.fetch(URI.create(url))).isInstanceOf(ResponseStatusException.class);
        assertThat(calls).isEmpty();
    }

    @ParameterizedTest
    @CsvSource({"https://youtube.com/watch?v=abc123,abc123", "https://youtube.com/watch?list=L&v=abc123,abc123",
            "https://m.youtube.com/watch?v=abc123,abc123", "https://youtu.be/abc123,abc123",
            "https://youtube.com/shorts/abc123,abc123", "https://youtube.com/embed/abc123,abc123"})
    void videoIdsAreFound(String url, String id) {
        assertThat(YouTubeFetcher.videoId(URI.create(url))).isEqualTo(id);
    }

    @ParameterizedTest
    @ValueSource(strings = {"https://youtube.com/playlist?list=L", "https://youtube.com/watch", "https://youtu.be", "https://example.com/watch?v=x"})
    void otherLinksHaveNoVideoId(String url) {
        assertThat(YouTubeFetcher.videoId(URI.create(url))).isNull();
    }

    @Test
    void youTubeFetcherIsOffWithoutAnApiKey() {
        assertThat(new YouTubeFetcher(builder.build(), "").supports(VIDEO)).isFalse();
        assertThat(new YouTubeFetcher(builder.build(), "key").supports(VIDEO)).isTrue();
    }

    @Test
    void youTubeFetcherReadsTheApiAnswer() {
        server.expect(requestTo(containsString("googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=abc123&key=key")))
                .andRespond(withSuccess("""
                        {"items":[{"snippet":{"title":"Spring","description":"About Spring","channelTitle":"Some Channel",
                          "publishedAt":"2026-01-02T03:04:05Z","defaultAudioLanguage":"en-US",
                          "thumbnails":{"high":{"url":"https://img/x.jpg"}}},
                          "contentDetails":{"duration":"PT1H2M3S"}}]}
                        """, MediaType.APPLICATION_JSON));

        Metadata found = new YouTubeFetcher(builder.build(), "key").fetch(VIDEO).orElseThrow();

        assertThat(found.title()).isEqualTo("Spring");
        assertThat(found.instructors()).isEqualTo("Some Channel");
        assertThat(found.thumbnailUrl()).isEqualTo("https://img/x.jpg");
        assertThat(found.languageCode()).isEqualTo("en");
        assertThat(found.estimatedDurationMinutes()).isEqualTo(63); // rounded up
        assertThat(found.lastUpdateAt()).hasToString("2026-01-02T03:04:05Z");
    }

    @Test
    void aRemovedVideoOrAFailingApiMovesOnToTheNextFetcher() {
        server.expect(requestTo(containsString("googleapis.com"))).andRespond(withSuccess("{\"items\":[]}", MediaType.APPLICATION_JSON));
        server.expect(requestTo(containsString("googleapis.com"))).andRespond(withServerError());
        YouTubeFetcher fetcher = new YouTubeFetcher(builder.build(), "key");

        assertThat(fetcher.fetch(VIDEO)).isEmpty();
        assertThat(fetcher.fetch(VIDEO)).isEmpty();
    }

    @Test
    void oEmbedOnlyAsksKnownEndpoints() {
        OEmbedFetcher fetcher = new OEmbedFetcher(builder.build());

        assertThat(fetcher.supports(VIDEO)).isTrue();
        assertThat(fetcher.supports(URI.create("https://example.com/oembed"))).isFalse();
    }

    @Test
    void oEmbedReadsTheAnswer() {
        server.expect(requestTo(containsString("vimeo.com/api/oembed.json?url=https%3A%2F%2Fvimeo.com%2F123")))
                .andRespond(withSuccess("""
                        {"title":"A talk","author_name":"Someone","thumbnail_url":"https://img/y.jpg","duration":90,"version":"1.0"}
                        """, MediaType.APPLICATION_JSON));

        Metadata found = new OEmbedFetcher(builder.build()).fetch(URI.create("https://vimeo.com/123")).orElseThrow();

        assertThat(found.title()).isEqualTo("A talk");
        assertThat(found.instructors()).isEqualTo("Someone");
        assertThat(found.estimatedDurationMinutes()).isEqualTo(2);
    }

    @Test
    void aFailingOEmbedEndpointMovesOnToTheNextFetcher() {
        server.expect(requestTo(containsString("youtube.com/oembed"))).andRespond(withServerError());

        assertThat(new OEmbedFetcher(builder.build()).fetch(VIDEO)).isEmpty();
    }

    @Test
    void longValuesAreCutToTheColumnSizes() {
        assertThat(titled("x".repeat(600)).title()).hasSize(500);
    }
}
