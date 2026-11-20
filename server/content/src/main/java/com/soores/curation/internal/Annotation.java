package com.soores.curation.internal;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.util.List;

// What a creator adds to an item in a guide or a path: an optional note and at most one typed part. One flat record
// (not one type per kind), because it generates simpler TypeScript. Stored as JSONB. Fields that don't belong to
// `kind` are dropped when saved (see Annotations.clean).
public record Annotation(
        AnnotationKind kind,
        @Min(0) Integer startSeconds,
        @Min(0) Integer endSeconds,
        @Min(1) Integer fromItem,
        @Min(1) Integer toItem,
        @Size(max = 20) List<@Size(min = 1, max = 200) String> sections,
        @Size(max = 500) String note) {
}
