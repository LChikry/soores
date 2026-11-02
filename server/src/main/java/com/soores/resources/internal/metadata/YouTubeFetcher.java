package com.soores.resources.internal.metadata;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

// YouTube Data API v3: the only source that gives us a video's duration.
// Needs SOORES_YOUTUBE_API_KEY. Without it, YouTube links simply go to OEmbedFetcher.
@Component
@Order(1)
public class YouTubeFetcher implements MetadataFetcher {

    @JsonIgnoreProperties(ignoreUnknown = true)
    record VideoList(List<Video> items) {}
    @JsonIgnoreProperties(ignoreUnknown = true)
    record Video(Snippet snippet, ContentDetails contentDetails) {}
    @JsonIgnoreProperties(ignoreUnknown = true)
    record Snippet(String title, String description, String channelTitle, Instant publishedAt,
                   String defaultAudioLanguage, Thumbnails thumbnails) {}
    @JsonIgnoreProperties(ignoreUnknown = true)
    record Thumbnails(Thumbnail high) {}
    @JsonIgnoreProperties(ignoreUnknown = true)
    record Thumbnail(String url) {}
    @JsonIgnoreProperties(ignoreUnknown = true)
    record ContentDetails(String duration) {}

    private final RestClient client;
    private final String apiKey;

    public YouTubeFetcher(RestClient client, @Value("${soores.youtube.api-key}") String apiKey) {
        this.client = client;
        this.apiKey = apiKey;
    }

    @Override
    public boolean supports(URI url) {
        return !apiKey.isBlank() && videoId(url) != null;
    }

    @Override
    public Optional<Metadata> fetch(URI url) {
        try {
            VideoList found = client.get()
                    .uri("https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id={id}&key={key}",
                            videoId(url), apiKey)
                    .retrieve()
                    .body(VideoList.class);
            if (found == null || found.items() == null || found.items().isEmpty()) {
                return Optional.empty(); // removed or private
            }
            Video video = found.items().get(0);
            Snippet s = video.snippet();
            String thumbnail = s.thumbnails() == null || s.thumbnails().high() == null ? null : s.thumbnails().high().url();
            return Optional.of(new Metadata(s.title(), s.description(), thumbnail, s.channelTitle(),
                    Metadata.baseLanguage(s.defaultAudioLanguage()), minutes(video.contentDetails()),
                    s.publishedAt(), true));
        } catch (RestClientException e) {
            return Optional.empty(); // quota used up, bad key, network: the next fetcher takes over
        }
    }

    // youtube.com/watch?v=ID, youtube.com/shorts/ID, youtube.com/embed/ID, youtu.be/ID. Null for anything else (playlists...).
    static String videoId(URI url) {
        String host = url.getHost();
        String path = url.getPath() == null ? "" : url.getPath();
        if ("youtu.be".equals(host)) {
            return blankToNull(path.replaceFirst("^/", ""));
        }
        if (!"youtube.com".equals(host) && !"m.youtube.com".equals(host)) {
            return null;
        }
        if (path.equals("/watch") && url.getQuery() != null) {
            for (String param : url.getQuery().split("&")) {
                if (param.startsWith("v=")) return blankToNull(param.substring(2));
            }
            return null;
        }
        if (path.startsWith("/shorts/")) return blankToNull(path.substring("/shorts/".length()));
        if (path.startsWith("/embed/")) return blankToNull(path.substring("/embed/".length()));
        return null;
    }

    // The API sends ISO 8601 durations, e.g. PT1H2M3S. Rounded up, so a 30 s video isn't 0 minutes.
    private static Integer minutes(ContentDetails details) {
        if (details == null || details.duration() == null) return null;
        try {
            long seconds = Duration.parse(details.duration()).toSeconds();
            return seconds == 0 ? null : (int) ((seconds + 59) / 60); // live streams report P0D
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    private static String blankToNull(String value) {
        return value.isBlank() ? null : value;
    }
}
