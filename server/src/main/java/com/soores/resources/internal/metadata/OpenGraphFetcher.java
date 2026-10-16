package com.soores.resources.internal.metadata;

import java.io.IOException;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.time.Instant;
import java.time.OffsetDateTime;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

// Reads a page's Open Graph tags (<meta property="og:title" ...>).
// YouTube, Coursera and most blogs publish these, so one fetcher covers them for Release 1.
@Component
public class OpenGraphFetcher {

    public record Metadata(String title, String description, String thumbnailUrl, String instructors,
                           String languageCode, Instant lastUpdateAt, boolean reachable) {

        static Metadata unreachable() {
            return new Metadata(null, null, null, null, null, null, false);
        }
    }

    public Metadata fetch(URI url) {
        requirePublicAddress(url); // SSRF protection
        try {
            Document page = Jsoup.connect(url.toString())
                    .userAgent("SOORES metadata fetcher")
                    .timeout(5000)
                    .get();
            return new Metadata(
                    cut(meta(page, "og:title", page.title()), 500),
                    meta(page, "og:description", meta(page, "description", null)),
                    cut(meta(page, "og:image", null), 2048),
                    cut(meta(page, "author", null), 500),
                    language(page),
                    modified(page),
                    true);
        } catch (IOException e) {
            return Metadata.unreachable(); // still saved as a draft; the user fills in the details
        }
    }

    // SSRF: users submit URLs that OUR server opens. Refuse any address inside our own network.
    private static void requirePublicAddress(URI url) {
        try {
            for (InetAddress address : InetAddress.getAllByName(url.getHost())) {
                boolean ipv6Private = address instanceof Inet6Address && (address.getAddress()[0] & 0xfe) == 0xfc;
                if (address.isLoopbackAddress() || address.isSiteLocalAddress() || address.isLinkLocalAddress()
                        || address.isAnyLocalAddress() || ipv6Private) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This link points to a private address");
                }
            }
        } catch (UnknownHostException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This website could not be found");
        }
        // Release 1 limit: redirects are followed without re-checking each hop.
    }

    private static String meta(Document page, String key, String fallback) {
        Element tag = page.selectFirst("meta[property=\"" + key + "\"], meta[name=\"" + key + "\"]");
        String value = tag == null ? null : tag.attr("content").trim();
        return value == null || value.isEmpty() ? blankToNull(fallback) : value;
    }

    private static String language(Document page) {
        Element html = page.selectFirst("html");
        String lang = html == null ? "" : html.attr("lang"); // e.g. "en-US"
        return lang.isBlank() ? null : lang.split("-")[0].toLowerCase();
    }

    private static Instant modified(Document page) {
        String value = meta(page, "article:modified_time", null);
        try {
            return value == null ? null : OffsetDateTime.parse(value).toInstant();
        } catch (RuntimeException e) {
            return null;
        }
    }

    private static String cut(String value, int max) {
        return value == null || value.length() <= max ? value : value.substring(0, max);
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
