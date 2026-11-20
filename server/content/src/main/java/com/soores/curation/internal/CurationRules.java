package com.soores.curation.internal;

import com.soores.catalog.SubjectDirectory;
import com.soores.resources.ResourceLookup.ResourceSummary;
import com.soores.shared.ApiException;
import com.soores.shared.AttemptLimiter;
import com.soores.shared.CurrentUser;
import com.soores.shared.RateLimits;
import com.soores.shared.content.EntryLevel;
import com.soores.shared.content.ExitLevel;
import com.soores.shared.content.MaterialPurpose;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

// The rules guides and paths share: who may read and change them, the version check, the checks on own fields and
// prerequisites, and how errors are reported (422 with a field map: code "invalid" on save, "incomplete" on publish).
@Component
class CurationRules {

    private final SubjectDirectory subjects;
    private final CurationViews views;
    private final AttemptLimiter limiter;
    private final RateLimits limits;

    CurationRules(SubjectDirectory subjects, CurationViews views, AttemptLimiter limiter, RateLimits limits) {
        this.subjects = subjects;
        this.views = views;
        this.limiter = limiter;
        this.limits = limits;
    }

    // The author, or a moderator (release_2.md: "the author (and moderators) can edit or delete at any time").
    static boolean mayManage(String authorId) {
        return CurrentUser.isModerator() || Objects.equals(CurrentUser.idOrNull(), authorId);
    }

    // Drafts and removed items are shown to their author and moderators only; deleted ones to no one.
    static void requireReadable(CurationStatus status, String authorId) {
        boolean readable = status == CurationStatus.PUBLISHED
                || ((status == CurationStatus.DRAFT || status == CurationStatus.REMOVED) && mayManage(authorId));
        if (!readable) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Not found");
        }
    }

    void requireEditable(CurationStatus status, String authorId, int currentVersion, int sentVersion) {
        if (status == CurationStatus.DELETED) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Not found");
        }
        if (!mayManage(authorId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only its author or a moderator can change it");
        }
        if (status == CurationStatus.REMOVED) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Moderators removed it");
        }
        limiter.take("curation save " + CurrentUser.id(), limits.curationSavesPerUser());
        if (currentVersion != sentVersion) {
            throw new ApiException(HttpStatus.CONFLICT, "stale_version",
                    "This was saved elsewhere since you opened it: reload to get the latest version",
                    Map.of("currentVersion", currentVersion));
        }
    }

    void ownFields(String subjectId, EntryLevel entry, ExitLevel exit, Map<String, String> errors) {
        if (subjectId != null && !subjects.exists(subjectId)) {
            errors.put("subjectId", "Unknown subject");
        }
        if (entry != null && exit != null && exit.rank() < entry.rank()) {
            errors.put("exitLevel", "can't be below the entry level");
        }
    }

    // Publishing needs every own field (FR-GUD-01, FR-PTH-01).
    static void completeOwnFields(String title, String subjectId, EntryLevel entry, ExitLevel exit,
                                  MaterialPurpose purpose, Map<String, String> errors) {
        if (title == null || title.isBlank()) errors.put("title", "is required to publish");
        if (subjectId == null) errors.put("subjectId", "is required to publish");
        if (entry == null) errors.put("entryLevel", "is required to publish");
        if (exit == null) errors.put("exitLevel", "is required to publish");
        if (purpose == null) errors.put("materialPurpose", "is required to publish");
    }

    // Prerequisites must exist and be visible, and an item can't be its own prerequisite.
    List<Prerequisites.Ref> prerequisites(List<Documents.PrerequisiteInput> inputs, RefType self, String selfId,
                                          Map<String, String> errors) {
        List<Prerequisites.Ref> refs = new ArrayList<>();
        if (inputs == null) return refs;
        List<Prerequisites.Ref> asked = inputs.stream().map(i -> new Prerequisites.Ref(i.type(), i.id().trim()))
                .distinct().toList();
        List<CurationViews.PrerequisiteView> found = views.prerequisites(asked);
        for (int i = 0; i < asked.size(); i++) {
            Prerequisites.Ref ref = asked.get(i);
            if (ref.type() == self && ref.id().equals(selfId)) {
                errors.put("prerequisites[%d]".formatted(i), "can't be itself");
            } else if (found.get(i).removed()) {
                errors.put("prerequisites[%d]".formatted(i), "doesn't exist or was removed");
            } else {
                refs.add(ref);
            }
        }
        return refs;
    }

    // A referenced resource must exist and be visible (FR-SYS-02's single record is reused, never copied).
    static ResourceSummary visibleResource(String id, Map<String, ResourceSummary> found, String field,
                                           Map<String, String> errors) {
        ResourceSummary r = found.get(id);
        if (r == null) {
            errors.put(field, "Unknown resource");
            return null;
        }
        if (!r.visible()) {
            errors.put(field, "This resource was removed by moderators");
            return null;
        }
        return r;
    }

    static void failIfAny(Map<String, String> errors, String code) {
        if (!errors.isEmpty()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, code,
                    "incomplete".equals(code) ? "Some fields are missing to publish" : "Some fields are invalid",
                    Map.of("errors", new LinkedHashMap<>(errors)));
        }
    }

    static String trimToNull(String text) {
        return text == null || text.isBlank() ? null : text.trim();
    }
}
