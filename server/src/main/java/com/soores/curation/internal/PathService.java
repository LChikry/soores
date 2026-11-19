package com.soores.curation.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.curation.internal.CurationViews.Aggregates;
import com.soores.curation.internal.CurationViews.GuideItem;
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

// Paths (FR-PTH-01..07): ordered sections of ordered items, each a resource or a guide, never a path. Same lifecycle
// as guides. Publishing needs at least one section, no empty section and at least two items.
@Service
class PathService {
    static final int MAX_SECTIONS = 50;
    static final int MAX_ITEMS = 200;

    record ItemView(@Schema(requiredMode = REQUIRED) String id, @Schema(requiredMode = REQUIRED) ItemType type,
                    ResourceItem resource, GuideItem guide, Annotation annotation,
                    @Schema(requiredMode = REQUIRED, description = "The resource or guide is gone: show a placeholder")
                    boolean removed) {}
    record SectionView(@Schema(requiredMode = REQUIRED) String id, String title, String description,
                       @Schema(requiredMode = REQUIRED) List<ItemView> items) {}
    record PathResponse(@Schema(requiredMode = REQUIRED) String id,
                        @Schema(requiredMode = REQUIRED) CurationStatus status,
                        @Schema(requiredMode = REQUIRED, description = "Send it back with the next save") int version,
                        UserSummary author, String title, String description, String subjectId,
                        EntryLevel entryLevel, ExitLevel exitLevel, MaterialPurpose materialPurpose,
                        @Schema(requiredMode = REQUIRED) List<PrerequisiteView> prerequisites,
                        @Schema(requiredMode = REQUIRED) List<SectionView> sections,
                        String thumbnailResourceId, String thumbnailUrl,
                        @Schema(requiredMode = REQUIRED) Aggregates aggregates,
                        @Schema(requiredMode = REQUIRED) boolean visible,
                        @Schema(description = "Why moderators removed it; only its author and moderators see it")
                        String removedReason,
                        @Schema(requiredMode = REQUIRED) Instant createdAt,
                        @Schema(requiredMode = REQUIRED) Instant updatedAt, Instant publishedAt) {}

    private final PathRepository paths;
    private final Prerequisites prerequisites;
    private final CurationViews views;
    private final CurationRules rules;
    private final CurationEvents events;
    private final UserDirectory users;

    PathService(PathRepository paths, Prerequisites prerequisites, CurationViews views, CurationRules rules,
                CurationEvents events, UserDirectory users) {
        this.paths = paths;
        this.prerequisites = prerequisites;
        this.views = views;
        this.rules = rules;
        this.events = events;
        this.users = users;
    }

    @Transactional
    PathResponse create() {
        return response(paths.save(new Path(CurrentUser.id())));
    }

    @Transactional(readOnly = true)
    PathResponse get(String id) {
        Path p = find(id);
        CurationRules.requireReadable(p.getStatus(), p.getAuthorId());
        return response(p);
    }

    @Transactional
    PathResponse save(String id, Documents.PathDocument doc) {
        Path p = paths.lockById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Path not found"));
        rules.requireEditable(p.getStatus(), p.getAuthorId(), p.getVersion(), doc.version());

        Map<String, String> errors = new LinkedHashMap<>();
        rules.ownFields(doc.subjectId(), doc.entryLevel(), doc.exitLevel(), errors);
        List<Prerequisites.Ref> prereqs = rules.prerequisites(doc.prerequisites(), RefType.PATH, id, errors);
        List<Documents.SectionInput> sectionInputs = doc.sections() == null ? List.of() : doc.sections();
        int itemCount = sectionInputs.stream().mapToInt(s -> s.items() == null ? 0 : s.items().size()).sum();
        if (sectionInputs.size() > MAX_SECTIONS) errors.put("sections", "at most %d sections".formatted(MAX_SECTIONS));
        if (itemCount > MAX_ITEMS) errors.put("sections", "at most %d items in total".formatted(MAX_ITEMS));
        CurationRules.failIfAny(errors, "invalid");

        Set<String> resourceIds = new HashSet<>();
        Set<String> guideIds = new HashSet<>();
        sectionInputs.forEach(s -> (s.items() == null ? List.<Documents.ItemInput>of() : s.items()).forEach(i ->
                (i.type() == ItemType.RESOURCE ? resourceIds : guideIds).add(i.refId().trim())));
        Map<String, Guide> foundGuides = views.guides(guideIds);
        foundGuides.values().forEach(g -> resourceIds.addAll(CurationViews.resourceIds(g)));
        Map<String, ResourceSummary> found = views.resources(resourceIds);

        List<PathSection> sections = new ArrayList<>();
        for (int s = 0; s < sectionInputs.size(); s++) {
            Documents.SectionInput input = sectionInputs.get(s);
            List<PathItem> items = new ArrayList<>();
            List<Documents.ItemInput> itemInputs = input.items() == null ? List.of() : input.items();
            for (int i = 0; i < itemInputs.size(); i++) {
                String field = "sections[%d].items[%d]".formatted(s, i);
                Documents.ItemInput item = itemInputs.get(i);
                String refId = item.refId().trim();
                if (item.type() == ItemType.RESOURCE) {
                    ResourceSummary r = CurationRules.visibleResource(refId, found, field + ".refId", errors);
                    if (r != null) {
                        items.add(new PathItem(ItemType.RESOURCE, refId,
                                Annotations.forResource(item.annotation(), r.resourceType(), field + ".annotation", errors)));
                    }
                } else {
                    Guide g = foundGuides.get(refId);
                    if (g == null || !CurationViews.visible(g, found)) {
                        errors.put(field + ".refId", "Unknown, unpublished or removed guide");
                    } else {
                        items.add(new PathItem(ItemType.GUIDE, refId,
                                Annotations.forGuide(item.annotation(), field + ".annotation", errors)));
                    }
                }
            }
            sections.add(new PathSection(CurationRules.trimToNull(input.title()),
                    CurationRules.trimToNull(input.description()), items));
        }
        String thumbnail = CurationRules.trimToNull(doc.thumbnailResourceId());
        if (thumbnail != null && !resourceIds.contains(thumbnail)) {
            errors.put("thumbnailResourceId", "must be one of the path's resources (or a guide's)");
        }
        CurationRules.failIfAny(errors, "invalid");

        p.replace(CurationRules.trimToNull(doc.title()), CurationRules.trimToNull(doc.description()), doc.subjectId(),
                doc.entryLevel(), doc.exitLevel(), doc.materialPurpose(), sections, thumbnail);
        if (p.getStatus() == CurationStatus.PUBLISHED) {
            requireComplete(p, prereqs);
        }
        paths.saveAndFlush(p);
        prerequisites.replace("PATH", id, prereqs);
        if (p.getStatus() == CurationStatus.PUBLISHED) {
            events.upserted(p);
        }
        return response(p);
    }

    @Transactional
    PathResponse publish(String id) {
        Path p = paths.lockById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Path not found"));
        if (p.getStatus() == CurationStatus.DELETED) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Path not found");
        }
        if (!CurrentUser.id().equals(p.getAuthorId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only its author can publish it");
        }
        if (p.getStatus() == CurationStatus.DRAFT) {
            requireComplete(p, prerequisites.of("PATH", id));
            p.publish();
            paths.saveAndFlush(p);
            events.upserted(p);
        }
        return response(p);
    }

    @Transactional
    void delete(String id) {
        Path p = find(id);
        if (!CurationRules.mayManage(p.getAuthorId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only its author or a moderator can delete it");
        }
        boolean wasListed = p.getStatus() != CurationStatus.DRAFT;
        p.delete();
        paths.saveAndFlush(p);
        if (wasListed) events.deleted(p);
    }

    private void requireComplete(Path p, List<Prerequisites.Ref> prereqs) {
        Map<String, String> errors = new LinkedHashMap<>();
        CurationRules.completeOwnFields(p.getTitle(), p.getSubjectId(), p.getEntryLevel(), p.getExitLevel(),
                p.getMaterialPurpose(), errors);
        if (p.getSections().isEmpty()) errors.put("sections", "at least one section is required to publish");
        for (int s = 0; s < p.getSections().size(); s++) {
            if (p.getSections().get(s).getItems().isEmpty()) {
                errors.put("sections[%d]".formatted(s), "a section can't be empty");
            }
        }
        if (p.allItems().size() < 2) errors.put("items", "a path needs at least 2 items");
        Map<String, Guide> foundGuides = views.guidesOf(p);
        Map<String, ResourceSummary> found = views.resourcesOf(p, foundGuides);
        for (int s = 0; s < p.getSections().size(); s++) {
            List<PathItem> items = p.getSections().get(s).getItems();
            for (int i = 0; i < items.size(); i++) {
                if (itemView(items.get(i), foundGuides, found).removed()) {
                    errors.put("sections[%d].items[%d].refId".formatted(s, i), "was removed");
                }
            }
        }
        List<PrerequisiteView> resolved = views.prerequisites(prereqs);
        for (int i = 0; i < resolved.size(); i++) {
            if (resolved.get(i).removed()) errors.put("prerequisites[%d]".formatted(i), "doesn't exist or was removed");
        }
        CurationRules.failIfAny(errors, "incomplete");
    }

    Path find(String id) {
        return paths.findById(id).filter(p -> p.getStatus() != CurationStatus.DELETED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Path not found"));
    }

    private ItemView itemView(PathItem item, Map<String, Guide> foundGuides, Map<String, ResourceSummary> found) {
        if (item.getItemType() == ItemType.RESOURCE) {
            ResourceItem r = CurationViews.resourceItem(item.getRefId(), found);
            return new ItemView(item.getId(), ItemType.RESOURCE, r, null, item.getAnnotation(), r.removed());
        }
        GuideItem g = views.guideItem(item.getRefId(), foundGuides, found);
        return new ItemView(item.getId(), ItemType.GUIDE, null, g, item.getAnnotation(), g.removed());
    }

    PathResponse response(Path p) {
        Map<String, Guide> foundGuides = views.guidesOf(p);
        Map<String, ResourceSummary> found = views.resourcesOf(p, foundGuides);
        return new PathResponse(p.getId(), p.getStatus(), p.getVersion(),
                p.getAuthorId() == null ? null : users.find(p.getAuthorId()).orElse(null),
                p.getTitle(), p.getDescription(), p.getSubjectId(), p.getEntryLevel(), p.getExitLevel(),
                p.getMaterialPurpose(), views.prerequisites(prerequisites.of("PATH", p.getId())),
                p.getSections().stream().map(s -> new SectionView(s.getId(), s.getTitle(), s.getDescription(),
                        s.getItems().stream().map(i -> itemView(i, foundGuides, found)).toList())).toList(),
                p.getThumbnailResourceId(), CurationViews.thumbnail(p, foundGuides, found),
                CurationViews.aggregates(p, foundGuides, found), p.getStatus() == CurationStatus.PUBLISHED,
                p.getStatus() == CurationStatus.REMOVED && CurationRules.mayManage(p.getAuthorId()) ? p.getRemovedReason() : null,
                p.getCreatedAt(), p.getUpdatedAt(), p.getPublishedAt());
    }
}
