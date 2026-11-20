package com.soores.resources.internal.metadata;

import java.io.IOException;
import java.net.URI;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Optional;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

// Reads a page's Open Graph tags (<meta property="og:title" ...>).
// Coursera and most blogs publish these, so this is the fallback for every host without its own fetcher.
@Component
@Order(3)
public class OpenGraphFetcher implements MetadataFetcher {

    @Override
    public boolean supports(URI url) {
        return true;
    }

    @Override
    public Optional<Metadata> fetch(URI url) {
        try {
            Document page = Jsoup.connect(url.toString())
                    .userAgent("SOORES metadata fetcher")
                    .timeout(5000)
                    .get();
            return Optional.of(new Metadata(
                    meta(page, "og:title", page.title()),
                    meta(page, "og:description", meta(page, "description", null)),
                    meta(page, "og:image", null),
                    meta(page, "author", null),
                    language(page),
                    null,
                    modified(page),
                    true));
        } catch (IOException e) {
            return Optional.of(Metadata.unreachable()); // still saved as a draft; the user fills in the details
        }
    }

    private static String meta(Document page, String key, String fallback) {
        Element tag = page.selectFirst("meta[property=\"" + key + "\"], meta[name=\"" + key + "\"]");
        String value = tag == null ? null : tag.attr("content").trim();
        return value == null || value.isEmpty() ? blankToNull(fallback) : value;
    }

    private static String language(Document page) {
        Element html = page.selectFirst("html");
        return html == null ? null : Metadata.baseLanguage(html.attr("lang")); // e.g. "en-US"
    }

    private static Instant modified(Document page) {
        String value = meta(page, "article:modified_time", null);
        try {
            return value == null ? null : OffsetDateTime.parse(value).toInstant();
        } catch (RuntimeException e) {
            return null;
        }
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
