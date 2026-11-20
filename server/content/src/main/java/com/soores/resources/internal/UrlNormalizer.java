package com.soores.resources.internal;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Arrays;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

// One link = one resource (FR-SYS-02): different spellings of the same URL become the same text.
final class UrlNormalizer {

    private UrlNormalizer() {}

    static URI normalize(String raw) {
        URI uri;
        try {
            uri = new URI(raw.trim());
        } catch (URISyntaxException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This is not a valid URL");
        }
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
        if (!scheme.equals("http") && !scheme.equals("https") || uri.getHost() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only http and https links are accepted");
        }
        String host = uri.getHost().toLowerCase();
        if (host.startsWith("www.")) host = host.substring(4); // www.youtube.com = youtube.com
        String port = uri.getPort() == -1 ? "" : ":" + uri.getPort();
        String path = uri.getRawPath() == null ? "" : uri.getRawPath().replaceAll("/+$", "");
        String query = withoutTracking(uri.getRawQuery());
        return URI.create(scheme + "://" + host + port + path + (query.isEmpty() ? "" : "?" + query));
        // the #fragment is dropped on purpose
    }

    // the website the link lives on, e.g. youtube.com (already lowercase and without www.)
    static String hostName(URI normalizedUrl) {
        return normalizedUrl.getHost();
    }

    // drop utm_source=... and friends, keep real parameters like ?v=VIDEO_ID
    private static String withoutTracking(String rawQuery) {
        if (rawQuery == null) return "";
        return Arrays.stream(rawQuery.split("&"))
                .filter(param -> !param.isBlank() && !param.toLowerCase().startsWith("utm_"))
                .collect(Collectors.joining("&"));
    }
}
