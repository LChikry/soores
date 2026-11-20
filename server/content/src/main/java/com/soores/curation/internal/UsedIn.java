package com.soores.curation.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.curation.internal.CurationViews.ResourceItem;
import com.soores.resources.ResourceLookup.ResourceSummary;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

// "Used in" lists on resource and guide pages: the published, visible guides and paths that include them.
// Served by curation (it owns guides and paths) under /resources/{id}/used-in too.
@RestController
public class UsedIn {
    record UsedInItem(@Schema(requiredMode = REQUIRED) RefType type, @Schema(requiredMode = REQUIRED) String id,
                      @Schema(requiredMode = REQUIRED) String title, String thumbnailUrl) {}

    private static final Set<CurationStatus> PUBLISHED = Set.of(CurationStatus.PUBLISHED);

    private final GuideRepository guides;
    private final PathRepository paths;
    private final CurationViews views;

    UsedIn(GuideRepository guides, PathRepository paths, CurationViews views) {
        this.guides = guides;
        this.paths = paths;
        this.views = views;
    }

    @GetMapping("/api/v1/resources/{id}/used-in")
    @Operation(operationId = "getResourceUsedIn", summary = "Published guides and paths that include this resource")
    @Transactional(readOnly = true)
    public List<UsedInItem> resource(@PathVariable String id) {
        List<UsedInItem> items = new ArrayList<>();
        for (Guide g : guides.usingResource(id, PUBLISHED)) {
            Map<String, ResourceSummary> found = views.resources(CurationViews.resourceIds(g));
            if (CurationViews.visible(g, found)) {
                items.add(new UsedInItem(RefType.GUIDE, g.getId(), g.getTitle(), CurationViews.thumbnail(g, found)));
            }
        }
        for (Path p : paths.usingItems(ItemType.RESOURCE, List.of(id), PUBLISHED)) {
            items.add(pathItem(p));
        }
        return items;
    }

    @Transactional(readOnly = true)
    List<UsedInItem> guide(String id) {
        return paths.usingItems(ItemType.GUIDE, List.of(id), PUBLISHED).stream().map(this::pathItem).toList();
    }

    private UsedInItem pathItem(Path p) {
        Map<String, Guide> foundGuides = views.guidesOf(p);
        return new UsedInItem(RefType.PATH, p.getId(), p.getTitle(),
                CurationViews.thumbnail(p, foundGuides, views.resourcesOf(p, foundGuides)));
    }
}
