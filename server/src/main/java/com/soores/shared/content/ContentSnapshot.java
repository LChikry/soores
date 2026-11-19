package com.soores.shared.content;

import java.time.Instant;
import java.util.List;

// Everything catalog's content_index stores about one resource, guide or path, as its owner sees it now.
// Lists hold one value for a resource and the distinct values of all items for a guide or a path.
// visible = anyone may find it (published, not removed, and for a guide: its main resource not removed).
public record ContentSnapshot(ContentRef ref, String title, String description, String url, String thumbnailUrl,
                              String subjectId, EntryLevel entryLevel, ExitLevel exitLevel,
                              MaterialPurpose materialPurpose, List<String> languageCodes, List<String> resourceTypes,
                              List<String> hostNames, List<String> providerNames, Integer durationMinutes,
                              Integer itemCount, String contributorId, boolean visible, Instant createdAt,
                              Instant updatedAt) {
}
