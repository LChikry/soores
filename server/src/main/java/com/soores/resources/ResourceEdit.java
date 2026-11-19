package com.soores.resources;

import com.soores.shared.content.EntryLevel;
import com.soores.shared.content.ExitLevel;
import com.soores.shared.content.MaterialPurpose;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

// A moderator's metadata edit (FR-MOD-07). null = keep; "" clears description, thumbnail and instructors.
public record ResourceEdit(
        @Size(min = 1, max = 500) String title,
        String description,
        @Size(max = 2048) String thumbnailUrl,
        @Size(max = 500) String instructors,
        @Size(max = 10) String languageCode,
        @Size(max = 255) String providerName,
        String resourceType,
        @Positive Integer estimatedDurationMinutes,
        String subjectId,
        EntryLevel entryLevel,
        ExitLevel exitLevel,
        MaterialPurpose materialPurpose) {
}
