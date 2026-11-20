package com.soores.resources.internal;

import com.soores.shared.content.EntryLevel;
import com.soores.shared.content.ExitLevel;
import com.soores.shared.content.MaterialPurpose;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;

// What the browser sends for POST /api/v1/resources (step 2: turn a draft into a resource).
public record CreateResourceRequest(
        @NotBlank String draftId,
        @NotBlank String subjectId,
        @NotNull EntryLevel entryLevel,
        @NotNull ExitLevel exitLevel,
        @NotNull MaterialPurpose materialPurpose,
        @NotBlank String resourceType,           // e.g. "course", "article"
        @Size(max = 500) String title,           // optional: overrides the fetched title
        String description,                      // optional: overrides the fetched one; "" removes it
        @Size(max = 500) String instructors,     // optional: overrides the fetched ones; "" removes them
        @Size(max = 10) String languageCode,     // optional, ISO 639-1: overrides the fetched one; "" removes it
        @Size(max = 255) String providerName,    // optional, e.g. "MIT"
        @Positive Integer estimatedDurationMinutes,
        List<String> subtitleLanguageCodes,      // e.g. ["en", "fr"]
        @Size(max = 10) List<String> prerequisiteIds) { // ids of resources to know first; a long list helps no one
}
