package com.soores.resources.internal.metadata;

import java.time.Instant;

// What a fetcher found out about a link. Anything it couldn't find is null; the user fills in the rest.
public record Metadata(String title, String description, String thumbnailUrl, String instructors,
                       String languageCode, Integer estimatedDurationMinutes, Instant lastUpdateAt, boolean reachable) {

    public Metadata {
        // the sizes of the database columns
        title = cut(title, 500);
        thumbnailUrl = cut(thumbnailUrl, 2048);
        instructors = cut(instructors, 500);
    }

    static Metadata unreachable() {
        return new Metadata(null, null, null, null, null, null, null, false);
    }

    // "en-US" -> "en"
    static String baseLanguage(String tag) {
        return tag == null || tag.isBlank() ? null : tag.split("-")[0].toLowerCase();
    }

    private static String cut(String value, int max) {
        return value == null || value.length() <= max ? value : value.substring(0, max);
    }
}
