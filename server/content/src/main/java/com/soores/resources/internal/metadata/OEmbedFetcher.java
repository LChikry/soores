package com.soores.resources.internal.metadata;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.net.URI;
import java.util.Map;
import java.util.Optional;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

// oEmbed (oembed.com): we ask the host's own endpoint about a link, with no API key.
// Only endpoints listed here: a link can't send our server to an address the link chose.
@Component
@Order(2)
public class OEmbedFetcher implements MetadataFetcher {

    @JsonIgnoreProperties(ignoreUnknown = true)
    record Response(String title,
                    String description,                      // Vimeo only
                    @JsonProperty("author_name") String author,
                    @JsonProperty("thumbnail_url") String thumbnailUrl,
                    Integer duration) {}                     // seconds, Vimeo only

    private static final String YOUTUBE = "https://www.youtube.com/oembed?format=json&url={url}";
    private static final Map<String, String> ENDPOINTS = Map.of(
            "youtube.com", YOUTUBE,
            "m.youtube.com", YOUTUBE,
            "youtu.be", YOUTUBE,
            "vimeo.com", "https://vimeo.com/api/oembed.json?url={url}",
            "soundcloud.com", "https://soundcloud.com/oembed?format=json&url={url}",
            "open.spotify.com", "https://open.spotify.com/oembed?url={url}");

    private final RestClient client;

    public OEmbedFetcher(RestClient client) {
        this.client = client;
    }

    @Override
    public boolean supports(URI url) {
        return ENDPOINTS.containsKey(url.getHost());
    }

    @Override
    public Optional<Metadata> fetch(URI url) {
        try {
            Response found = client.get()
                    .uri(ENDPOINTS.get(url.getHost()), url.toString())
                    .retrieve()
                    .body(Response.class);
            if (found == null || found.title() == null) {
                return Optional.empty();
            }
            Integer minutes = found.duration() == null || found.duration() == 0 ? null : (found.duration() + 59) / 60;
            return Optional.of(new Metadata(found.title(), found.description(), found.thumbnailUrl(), found.author(),
                    null, minutes, null, true));
        } catch (RestClientException e) {
            return Optional.empty(); // the next fetcher takes over
        }
    }
}
