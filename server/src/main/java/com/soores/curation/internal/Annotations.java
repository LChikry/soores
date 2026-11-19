package com.soores.curation.internal;

import java.util.List;
import java.util.Map;

// Checks a typed annotation against the item it is on (release_2.md "Typed annotations"), and drops the fields that
// don't belong to its kind so the stored JSON only holds what means something.
final class Annotations {

    private Annotations() {}

    // A resource's annotation: its kind must fit the resource's type. Errors go into `errors` under `field`.
    static Annotation forResource(Annotation a, String resourceType, String field, Map<String, String> errors) {
        if (a == null) return null;
        Annotation clean = clean(a);
        if (clean.kind() != null && !clean.kind().fits(resourceType)) {
            errors.put(field + ".kind", "%s doesn't fit a resource of type %s".formatted(clean.kind(), resourceType));
            return clean;
        }
        if (clean.kind() == AnnotationKind.TIME_RANGE && clean.startSeconds() != null && clean.endSeconds() != null
                && clean.startSeconds() >= clean.endSeconds()) {
            errors.put(field + ".endSeconds", "must be after startSeconds");
        }
        if (clean.kind() == AnnotationKind.ITEM_RANGE) {
            if (clean.fromItem() == null || clean.toItem() == null) {
                errors.put(field + ".fromItem", "fromItem and toItem are both required");
            } else if (clean.fromItem() > clean.toItem()) {
                errors.put(field + ".toItem", "must not be before fromItem");
            }
        }
        if (clean.kind() == AnnotationKind.SECTIONS && (clean.sections() == null || clean.sections().isEmpty()
                || clean.sections().stream().anyMatch(s -> s == null || s.isBlank()))) {
            errors.put(field + ".sections", "give 1 to 20 non-empty sections");
        }
        return clean;
    }

    // A guide inside a path takes a note only.
    static Annotation forGuide(Annotation a, String field, Map<String, String> errors) {
        if (a == null) return null;
        if (a.kind() != null) {
            errors.put(field + ".kind", "a guide item takes a note only");
        }
        String note = a.note() == null || a.note().isBlank() ? null : a.note().trim();
        return blankToNull(new Annotation(null, null, null, null, null, null, note));
    }

    // TIME_RANGE with both ends: the item counts for end - start, rounded up to whole minutes.
    static Integer effectiveMinutes(Annotation a, Integer resourceMinutes) {
        if (a != null && a.kind() == AnnotationKind.TIME_RANGE && a.startSeconds() != null && a.endSeconds() != null
                && a.endSeconds() > a.startSeconds()) {
            return (int) Math.ceil((a.endSeconds() - a.startSeconds()) / 60.0);
        }
        return resourceMinutes;
    }

    private static Annotation clean(Annotation a) {
        String note = a.note() == null || a.note().isBlank() ? null : a.note().trim();
        Annotation clean = a.kind() == null ? new Annotation(null, null, null, null, null, null, note)
                : switch (a.kind()) {
                    case TIME_RANGE -> new Annotation(a.kind(), a.startSeconds(), a.endSeconds(), null, null, null, note);
                    case ITEM_RANGE -> new Annotation(a.kind(), null, null, a.fromItem(), a.toItem(), null, note);
                    case SECTIONS -> new Annotation(a.kind(), null, null, null, null,
                            a.sections() == null ? null : a.sections().stream().map(s -> s == null ? null : s.trim()).toList(),
                            note);
                };
        return blankToNull(clean);
    }

    // An annotation with nothing in it is stored as no annotation.
    private static Annotation blankToNull(Annotation a) {
        boolean empty = a.kind() == null && a.note() == null;
        return empty ? null : a;
    }

    static List<String> nonNull(List<String> values) {
        return values == null ? List.of() : values;
    }
}
