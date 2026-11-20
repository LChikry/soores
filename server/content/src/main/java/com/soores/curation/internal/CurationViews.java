package com.soores.curation.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.resources.ResourceLookup;
import com.soores.resources.ResourceLookup.ResourceSummary;
import com.soores.shared.content.ContentRef;
import com.soores.shared.content.ContentSnapshot;
import com.soores.shared.content.ContentType;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

// Turns guides and paths into what readers see: items resolved to display records (a removed resource or guide becomes a
// greyed placeholder without a link), and the aggregates computed from the resources (FR-GUD-01, FR-PTH-01), never
// typed by the author. Also builds the snapshots catalog indexes.
@Component
class CurationViews {
    record ResourceItem(@Schema(requiredMode = REQUIRED) String id, String title, String url, String thumbnailUrl,
                        String resourceType, String host, String provider, String languageCode,
                        Integer durationMinutes, Instant lastUpdateAt,
                        @Schema(requiredMode = REQUIRED, description = "Removed by moderators: show a placeholder, no link")
                        boolean removed) {}
    record GuideItem(@Schema(requiredMode = REQUIRED) String id, String title, String thumbnailUrl,
                     Integer durationMinutes, Integer itemCount,
                     @Schema(requiredMode = REQUIRED, description = "Removed, deleted or hidden: show a placeholder")
                     boolean removed) {}
    record Aggregates(Integer durationMinutes, @Schema(requiredMode = REQUIRED) List<String> hosts,
                      @Schema(requiredMode = REQUIRED) List<String> providers,
                      @Schema(requiredMode = REQUIRED) List<String> languages,
                      @Schema(requiredMode = REQUIRED) List<String> resourceTypes,
                      Instant oldestUpdateAt, Instant newestUpdateAt) {}
    record PrerequisiteView(@Schema(requiredMode = REQUIRED) RefType type, @Schema(requiredMode = REQUIRED) String id,
                            String title, @Schema(requiredMode = REQUIRED) boolean removed) {}

    private final ResourceLookup resources;
    private final GuideRepository guides;
    private final PathRepository paths;

    CurationViews(ResourceLookup resources, GuideRepository guides, PathRepository paths) {
        this.resources = resources;
        this.guides = guides;
        this.paths = paths;
    }

    Map<String, ResourceSummary> resources(Collection<String> ids) {
        return ids.isEmpty() ? Map.of() : resources.findAll(new HashSet<>(ids));
    }

    Map<String, Guide> guides(Collection<String> ids) {
        return ids.isEmpty() ? Map.of() : guides.findAllById(new HashSet<>(ids)).stream()
                .collect(Collectors.toMap(Guide::getId, Function.identity()));
    }

    static ResourceItem resourceItem(String id, Map<String, ResourceSummary> found) {
        ResourceSummary r = found.get(id);
        if (r == null || !r.visible()) {
            return new ResourceItem(id, null, null, null, null, null, null, null, null, null, true);
        }
        return new ResourceItem(r.id(), r.title(), r.url(), r.thumbnailUrl(), r.resourceType(), r.host(), r.provider(),
                r.languageCode(), r.durationMinutes(), r.lastUpdateAt(), false);
    }

    // ---- guides ----

    static List<String> resourceIds(Guide g) {
        List<String> ids = new ArrayList<>();
        if (g.getMainResourceId() != null) ids.add(g.getMainResourceId());
        g.getSupplements().forEach(s -> ids.add(s.getResourceId()));
        return ids;
    }

    // Published, and its main resource still up: a guide whose main resource is removed leaves search until fixed.
    static boolean visible(Guide g, Map<String, ResourceSummary> found) {
        ResourceSummary main = g.getMainResourceId() == null ? null : found.get(g.getMainResourceId());
        return g.getStatus() == CurationStatus.PUBLISHED && main != null && main.visible();
    }

    static String thumbnail(Guide g, Map<String, ResourceSummary> found) {
        String id = g.getThumbnailResourceId() != null ? g.getThumbnailResourceId() : g.getMainResourceId();
        ResourceSummary r = id == null ? null : found.get(id);
        return r == null || !r.visible() ? null : r.thumbnailUrl();
    }

    static Aggregates aggregates(Guide g, Map<String, ResourceSummary> found) {
        Totals totals = new Totals();
        if (g.getMainResourceId() != null) totals.add(found.get(g.getMainResourceId()), g.getMainAnnotation());
        g.getSupplements().forEach(s -> totals.add(found.get(s.getResourceId()), s.getAnnotation()));
        return totals.result();
    }

    GuideItem guideItem(String id, Map<String, Guide> foundGuides, Map<String, ResourceSummary> found) {
        Guide g = foundGuides.get(id);
        if (g == null || !visible(g, found)) {
            return new GuideItem(id, null, null, null, null, true);
        }
        return new GuideItem(g.getId(), g.getTitle(), thumbnail(g, found), aggregates(g, found).durationMinutes(),
                1 + g.getSupplements().size(), false);
    }

    @Transactional(readOnly = true)
    ContentSnapshot snapshot(Guide g) {
        Map<String, ResourceSummary> found = resources(resourceIds(g));
        Aggregates a = aggregates(g, found);
        return new ContentSnapshot(new ContentRef(ContentType.GUIDE, g.getId()), g.getTitle(), g.getDescription(), null,
                thumbnail(g, found), g.getSubjectId(), g.getEntryLevel(), g.getExitLevel(), g.getMaterialPurpose(),
                a.languages(), a.resourceTypes(), a.hosts(), a.providers(), a.durationMinutes(),
                1 + g.getSupplements().size(), g.getAuthorId(), visible(g, found),
                g.getPublishedAt() != null ? g.getPublishedAt() : g.getCreatedAt(), g.getUpdatedAt());
    }

    // ---- paths ----

    // The path's own resources and its guides' resources, in one lookup.
    Map<String, ResourceSummary> resourcesOf(Path p, Map<String, Guide> foundGuides) {
        Set<String> ids = new LinkedHashSet<>();
        for (PathItem item : p.allItems()) {
            if (item.getItemType() == ItemType.RESOURCE) ids.add(item.getRefId());
        }
        foundGuides.values().forEach(g -> ids.addAll(resourceIds(g)));
        return resources(ids);
    }

    Map<String, Guide> guidesOf(Path p) {
        return guides(p.allItems().stream().filter(i -> i.getItemType() == ItemType.GUIDE).map(PathItem::getRefId).toList());
    }

    static Aggregates aggregates(Path p, Map<String, Guide> foundGuides, Map<String, ResourceSummary> found) {
        Totals totals = new Totals();
        for (PathItem item : p.allItems()) {
            if (item.getItemType() == ItemType.RESOURCE) {
                totals.add(found.get(item.getRefId()), item.getAnnotation());
            } else {
                Guide g = foundGuides.get(item.getRefId());
                if (g != null && visible(g, found)) {
                    if (g.getMainResourceId() != null) totals.add(found.get(g.getMainResourceId()), g.getMainAnnotation());
                    g.getSupplements().forEach(s -> totals.add(found.get(s.getResourceId()), s.getAnnotation()));
                }
            }
        }
        return totals.result();
    }

    // The chosen resource's thumbnail, else the first item's (a guide's is its main resource's).
    static String thumbnail(Path p, Map<String, Guide> foundGuides, Map<String, ResourceSummary> found) {
        if (p.getThumbnailResourceId() != null) {
            ResourceSummary r = found.get(p.getThumbnailResourceId());
            if (r != null && r.visible()) return r.thumbnailUrl();
        }
        for (PathItem item : p.allItems()) {
            String thumbnail = item.getItemType() == ItemType.RESOURCE
                    ? (found.get(item.getRefId()) != null && found.get(item.getRefId()).visible()
                        ? found.get(item.getRefId()).thumbnailUrl() : null)
                    : (foundGuides.get(item.getRefId()) == null ? null : thumbnail(foundGuides.get(item.getRefId()), found));
            if (thumbnail != null) return thumbnail;
        }
        return null;
    }

    @Transactional(readOnly = true)
    ContentSnapshot snapshot(Path p) {
        Map<String, Guide> foundGuides = guidesOf(p);
        Map<String, ResourceSummary> found = resourcesOf(p, foundGuides);
        Aggregates a = aggregates(p, foundGuides, found);
        return new ContentSnapshot(new ContentRef(ContentType.PATH, p.getId()), p.getTitle(), p.getDescription(), null,
                thumbnail(p, foundGuides, found), p.getSubjectId(), p.getEntryLevel(), p.getExitLevel(),
                p.getMaterialPurpose(), a.languages(), a.resourceTypes(), a.hosts(), a.providers(), a.durationMinutes(),
                p.allItems().size(), p.getAuthorId(), p.getStatus() == CurationStatus.PUBLISHED,
                p.getPublishedAt() != null ? p.getPublishedAt() : p.getCreatedAt(), p.getUpdatedAt());
    }

    // ---- prerequisites ----

    List<PrerequisiteView> prerequisites(List<Prerequisites.Ref> refs) {
        Map<String, ResourceSummary> res = resources(refs.stream().filter(r -> r.type() == RefType.RESOURCE)
                .map(Prerequisites.Ref::id).toList());
        Map<String, Guide> gs = guides(refs.stream().filter(r -> r.type() == RefType.GUIDE)
                .map(Prerequisites.Ref::id).toList());
        Map<String, Path> ps = refs.stream().noneMatch(r -> r.type() == RefType.PATH) ? Map.of()
                : paths.findAllById(refs.stream().filter(r -> r.type() == RefType.PATH).map(Prerequisites.Ref::id).toList())
                        .stream().collect(Collectors.toMap(Path::getId, Function.identity()));
        return refs.stream().map(ref -> switch (ref.type()) {
            case RESOURCE -> {
                ResourceSummary r = res.get(ref.id());
                yield r != null && r.visible() ? new PrerequisiteView(ref.type(), ref.id(), r.title(), false)
                        : new PrerequisiteView(ref.type(), ref.id(), null, true);
            }
            case GUIDE -> {
                Guide g = gs.get(ref.id());
                yield g != null && g.getStatus() == CurationStatus.PUBLISHED
                        ? new PrerequisiteView(ref.type(), ref.id(), g.getTitle(), false)
                        : new PrerequisiteView(ref.type(), ref.id(), null, true);
            }
            case PATH -> {
                Path p = ps.get(ref.id());
                yield p != null && p.getStatus() == CurationStatus.PUBLISHED
                        ? new PrerequisiteView(ref.type(), ref.id(), p.getTitle(), false)
                        : new PrerequisiteView(ref.type(), ref.id(), null, true);
            }
        }).toList();
    }

    // Sums effective durations and collects the distinct hosts, providers, languages, types and update dates of the
    // visible resources it is given (a removed resource doesn't count).
    private static final class Totals {
        private int minutes;
        private boolean anyMinutes;
        private final Set<String> hosts = new LinkedHashSet<>();
        private final Set<String> providers = new LinkedHashSet<>();
        private final Set<String> languages = new LinkedHashSet<>();
        private final Set<String> types = new LinkedHashSet<>();
        private Instant oldest;
        private Instant newest;

        void add(ResourceSummary r, Annotation annotation) {
            if (r == null || !r.visible()) return;
            Integer m = Annotations.effectiveMinutes(annotation, r.durationMinutes());
            if (m != null) {
                minutes += m;
                anyMinutes = true;
            }
            hosts.add(r.host());
            if (r.provider() != null) providers.add(r.provider());
            if (r.languageCode() != null) languages.add(r.languageCode());
            types.add(r.resourceType());
            if (r.lastUpdateAt() != null) {
                oldest = oldest == null || r.lastUpdateAt().isBefore(oldest) ? r.lastUpdateAt() : oldest;
                newest = newest == null || r.lastUpdateAt().isAfter(newest) ? r.lastUpdateAt() : newest;
            }
        }

        Aggregates result() {
            return new Aggregates(anyMinutes ? minutes : null, List.copyOf(hosts.stream().filter(Objects::nonNull).toList()),
                    List.copyOf(providers), List.copyOf(languages), List.copyOf(types), oldest, newest);
        }
    }
}
