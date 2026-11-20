package com.soores.curation.internal;

import com.soores.shared.content.EntryLevel;
import com.soores.shared.content.ExitLevel;
import com.soores.shared.content.MaterialPurpose;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

// What the builders send: the whole document on every save, with the version it started from (release_2.md
// "Builders and lifecycle"). Everything but the version may be missing in a draft; publishing checks completeness.
// Counts (50 sections, 200 items) are checked by the services, so they answer 422 like the other document errors.
final class Documents {

    private Documents() {}

    record PrerequisiteInput(@NotNull RefType type, @NotBlank String id) {}

    record SupplementInput(@NotBlank String resourceId, @Valid Annotation annotation) {}

    record GuideDocument(
            @NotNull Integer version,
            @Size(max = 200) String title,
            @Size(max = 2000) String description,
            String subjectId,
            EntryLevel entryLevel,
            ExitLevel exitLevel,
            MaterialPurpose materialPurpose,
            @Size(max = 10) List<@Valid PrerequisiteInput> prerequisites,
            String mainResourceId,
            @Valid Annotation mainAnnotation,
            @Size(max = 100_000) String bodyMd,
            List<@Valid SupplementInput> supplements,
            String thumbnailResourceId) {}

    record ItemInput(@NotNull ItemType type, @NotBlank String refId, @Valid Annotation annotation) {}

    record SectionInput(@Size(max = 200) String title, @Size(max = 2000) String description,
                        List<@Valid ItemInput> items) {}

    record PathDocument(
            @NotNull Integer version,
            @Size(max = 200) String title,
            @Size(max = 2000) String description,
            String subjectId,
            EntryLevel entryLevel,
            ExitLevel exitLevel,
            MaterialPurpose materialPurpose,
            @Size(max = 10) List<@Valid PrerequisiteInput> prerequisites,
            List<@Valid SectionInput> sections,
            String thumbnailResourceId) {}
}
