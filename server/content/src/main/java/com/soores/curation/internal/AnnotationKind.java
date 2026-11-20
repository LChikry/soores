package com.soores.curation.internal;

import java.util.Set;

// The typed part of an annotation (release_2.md), and which resource types each one fits.
public enum AnnotationKind {
    TIME_RANGE(Set.of("podcast", "panel talk", "tutorial", "exercise")),   // startSeconds..endSeconds
    ITEM_RANGE(Set.of("playlist", "course")),                              // fromItem..toItem (videos, lessons)
    SECTIONS(Set.of("article", "tutorial", "exercise"));                   // chapter names, headings, pages

    private final Set<String> resourceTypes;

    AnnotationKind(Set<String> resourceTypes) {
        this.resourceTypes = resourceTypes;
    }

    boolean fits(String resourceType) {
        return resourceType != null && resourceTypes.contains(resourceType.toLowerCase(java.util.Locale.ROOT));
    }
}
