package com.soores.curation.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.curation.internal.CurationViews.Aggregates;
import com.soores.curation.internal.CurationViews.PrerequisiteView;
import com.soores.curation.internal.CurationViews.ResourceItem;
import com.soores.iam.UserDirectory;
import com.soores.iam.UserDirectory.UserSummary;
import com.soores.resources.ResourceLookup.ResourceSummary;
import com.soores.shared.CurrentUser;
import com.soores.shared.content.EntryLevel;
import com.soores.shared.content.ExitLevel;
import com.soores.shared.content.MaterialPurpose;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

// Guides (FR-GUD-01): an empty draft, whole-document saves with a version check, publish with completeness checks,
// soft delete. What readers get has every item resolved and the aggregates computed.
@Service
class GuideService {
    static final int MAX_SUPPLEMENTS = 50;

    record SupplementView(@Schema(requiredMode = REQUIRED) ResourceItem resource, Annotation annotation) {}
    record GuideResponse(@Schema(requiredMode = REQUIRED) String id,
                         @Schema(requiredMode = REQUIRED) CurationStatus status,
                         @Schema(requiredMode = REQUIRED, description = "Send it back with the next save")
                         int version,
                         UserSummary author, String title, String description, String bodyMd, String subjectId,
                         EntryLevel entryLevel, ExitLevel exitLevel, MaterialPurpose materialPurpose,
                         @Schema(requiredMode = REQUIRED) List<PrerequisiteView> prerequisites,
                         ResourceItem mainResource, Annotation mainAnnotation,
                         @Schema(requiredMode = REQUIRED) List<SupplementView> supplements,
                         String thumbnailResourceId, String thumbnailUrl,
                         @Schema(requiredMode = REQUIRED) Aggregates aggregates,
                         @Schema(requiredMode = REQUIRED, description = "Findable in search (published, main resource up)")
                         boolean visible,
                         @Schema(description = "Why moderators removed it; only its author and moderators see it")
                         String removedReason,
                         @Schema(requiredMode = REQUIRED) Instant createdAt,
                         @Schema(requiredMode = REQUIRED) Instant updatedAt, Instant publishedAt) {}

    private final GuideRepository guides;
    private final Prerequisites prerequisites;
    private final CurationViews views;
    private final CurationRules rules;
    private final CurationEvents events;
    private final UserDirectory users;

    GuideService(GuideRepository guides, Prerequisites prerequisites, CurationViews views, CurationRules rules,
                 CurationEvents events, UserDirectory users) {
        this.guides = guides;
        this.prerequisites = prerequisites;
        this.views = views;
        this.rules = rules;
        this.events = events;
        this.users = users;
    }

    @Transactional
    GuideResponse create() {
        return response(guides.save(new Guide(CurrentUser.id())));
    }

    @Transactional(readOnly = true)
    GuideResponse get(String id) {
        Guide g = find(id);
        CurationRules.requireReadable(g.getStatus(), g.getAuthorId());
        return response(g);
    }

    // Replaces the whole document (sections... rebuilt in one transaction). A published guide must stay complete.
    @Transactional
    GuideResponse save(String id, Documents.GuideDocument doc) {
        Guide g = guides.lockById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Guide not found"));
        rules.requireEditable(g.getStatus(), g.getAuthorId(), g.getVersion(), doc.version());

        Map<String, String> errors = new LinkedHashMap<>();
        rules.ownFields(doc.subjectId(), doc.entryLevel(), doc.exitLevel(), errors);
        List<Prerequisites.Ref> prereqs = rules.prerequisites(doc.prerequisites(), RefType.GUIDE, id, errors);
        List<Documents.SupplementInput> inputs = doc.supplements() == null ? List.of() : doc.supplements();
        if (inputs.size() > MAX_SUPPLEMENTS) {
            errors.put("supplements", "at most %d supplementary resources".formatted(MAX_SUPPLEMENTS));
        }
        String mainId = CurationRules.trimToNull(doc.mainResourceId());
        Set<String> ids = new HashSet<>();
        if (mainId != null) ids.add(mainId);
        inputs.forEach(s -> ids.add(s.resourceId().trim()));
        Map<String, ResourceSummary> found = views.resources(ids);

        Annotation mainAnnotation = null;
        if (mainId != null) {
            ResourceSummary main = CurationRules.visibleResource(mainId, found, "mainResourceId", errors);
            if (main != null) {
                mainAnnotation = Annotations.forResource(doc.mainAnnotation(), main.resourceType(), "mainAnnotation", errors);
            }
        }
        List<Guide.Supplement> supplements = new ArrayList<>();
        for (int i = 0; i < inputs.size(); i++) {
            String field = "supplements[%d]".formatted(i);
            String resourceId = inputs.get(i).resourceId().trim();
            ResourceSummary r = CurationRules.visibleResource(resourceId, found, field + ".resourceId", errors);
            if (r != null) {
                supplements.add(new Guide.Supplement(resourceId,
                        Annotations.forResource(inputs.get(i).annotation(), r.resourceType(), field + ".annotation", errors)));
            }
        }
        String thumbnail = CurationRules.trimToNull(doc.thumbnailResourceId());
        if (thumbnail != null && !ids.contains(thumbnail)) {
            errors.put("thumbnailResourceId", "must be one of the guide's resources");
        }
        CurationRules.failIfAny(errors, "invalid");

        g.replace(CurationRules.trimToNull(doc.title()), CurationRules.trimToNull(doc.description()),
                doc.bodyMd() == null || doc.bodyMd().isBlank() ? null : doc.bodyMd(), doc.subjectId(), doc.entryLevel(),
                doc.exitLevel(), doc.materialPurpose(), mainId, mainAnnotation, supplements, thumbnail);
        if (g.getStatus() == CurationStatus.PUBLISHED) {
            requireComplete(g, prereqs);
        }
        guides.saveAndFlush(g);
        prerequisites.replace("GUIDE", id, prereqs);
        if (g.getStatus() == CurationStatus.PUBLISHED) {
            events.upserted(g);
        }
        return response(g);
    }

    // Author only. 422 code "incomplete" with the missing fields.
    @Transactional
    GuideResponse publish(String id) {
        Guide g = guides.lockById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Guide not found"));
        if (g.getStatus() == CurationStatus.DELETED) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Guide not found");
        }
        if (!CurrentUser.id().equals(g.getAuthorId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only its author can publish it");
        }
        if (g.getStatus() == CurationStatus.DRAFT) {
            requireComplete(g, prerequisites.of("GUIDE", id));
            g.publish();
            guides.saveAndFlush(g);
            events.upserted(g);
        }
        return response(g);
    }

    // Soft delete (author or moderator): gone for everyone, and out of search.
    @Transactional
    void delete(String id) {
        Guide g = find(id);
        if (!CurationRules.mayManage(g.getAuthorId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only its author or a moderator can delete it");
        }
        boolean wasListed = g.getStatus() != CurationStatus.DRAFT;
        g.delete();
        guides.saveAndFlush(g);
        if (wasListed) events.deleted(g);
    }

    // Publish needs the own fields, a main resource and a body; every referenced item must still be visible.
    private void requireComplete(Guide g, List<Prerequisites.Ref> prereqs) {
        Map<String, String> errors = new LinkedHashMap<>();
        CurationRules.completeOwnFields(g.getTitle(), g.getSubjectId(), g.getEntryLevel(), g.getExitLevel(),
                g.getMaterialPurpose(), errors);
        if (g.getMainResourceId() == null) errors.put("mainResourceId", "is required to publish");
        if (g.getBodyMd() == null || g.getBodyMd().isBlank()) errors.put("bodyMd", "is required to publish");
        Map<String, ResourceSummary> found = views.resources(CurationViews.resourceIds(g));
        if (g.getMainResourceId() != null) {
            CurationRules.visibleResource(g.getMainResourceId(), found, "mainResourceId", errors);
        }
        for (int i = 0; i < g.getSupplements().size(); i++) {
            CurationRules.visibleResource(g.getSupplements().get(i).getResourceId(), found,
                    "supplements[%d].resourceId".formatted(i), errors);
        }
        List<PrerequisiteView> resolved = views.prerequisites(prereqs);
        for (int i = 0; i < resolved.size(); i++) {
            if (resolved.get(i).removed()) errors.put("prerequisites[%d]".formatted(i), "doesn't exist or was removed");
        }
        CurationRules.failIfAny(errors, "incomplete");
    }

    Guide find(String id) {
        return guides.findById(id).filter(g -> g.getStatus() != CurationStatus.DELETED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Guide not found"));
    }

    GuideResponse response(Guide g) {
        Map<String, ResourceSummary> found = views.resources(CurationViews.resourceIds(g));
        return new GuideResponse(g.getId(), g.getStatus(), g.getVersion(),
                g.getAuthorId() == null ? null : users.find(g.getAuthorId()).orElse(null),
                g.getTitle(), g.getDescription(), g.getBodyMd(), g.getSubjectId(), g.getEntryLevel(), g.getExitLevel(),
                g.getMaterialPurpose(), views.prerequisites(prerequisites.of("GUIDE", g.getId())),
                g.getMainResourceId() == null ? null : CurationViews.resourceItem(g.getMainResourceId(), found),
                g.getMainAnnotation(),
                g.getSupplements().stream().map(s -> new SupplementView(
                        CurationViews.resourceItem(s.getResourceId(), found), s.getAnnotation())).toList(),
                g.getThumbnailResourceId(), CurationViews.thumbnail(g, found), CurationViews.aggregates(g, found),
                CurationViews.visible(g, found),
                g.getStatus() == CurationStatus.REMOVED && CurationRules.mayManage(g.getAuthorId()) ? g.getRemovedReason() : null,
                g.getCreatedAt(), g.getUpdatedAt(), g.getPublishedAt());
    }
}
