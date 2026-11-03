package com.soores.resources.internal;

import com.soores.resources.EntryLevel;
import com.soores.resources.ExitLevel;
import com.soores.shared.CurrentUser;
import com.soores.shared.CursorPage;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/resources")
public class ResourceController {
    record ResourceResponse(String id, String url, String title, String description, String thumbnailUrl,
                            String instructors, String host, String provider, String language, String resourceType,
                            Integer estimatedDurationMinutes, String contributorId, String subjectId, EntryLevel entryLevel,
                            ExitLevel exitLevel, MaterialPurpose materialPurpose, List<String> subtitles,
                            List<String> prerequisiteIds, boolean urlValid, Instant lastUpdateAt, Instant createdAt) {}

    private final ResourceService service;

    public ResourceController(ResourceService service) {
        this.service = service;
    }

    // GET /api/v1/resources              → newest first
    // GET /api/v1/resources?q=spring     → search in titles
    // GET /api/v1/resources?cursor=ID    → the page after that resource
    @GetMapping
    @Operation(operationId = "listResources")
    public CursorPage<ResourceResponse> list(@RequestParam(required = false) String q,
                                             @RequestParam(required = false) String cursor,
                                             @RequestParam(defaultValue = "20") int limit) {
        return service.list(q, cursor, limit).map(this::toResponse);
    }

    @GetMapping("/{id}")
    @Operation(operationId = "getResource")
    public ResourceResponse get(@PathVariable String id) {
        return toResponse(service.get(id));
    }

    // Step 2: turn a draft into a resource. Requires a signed-in user, who becomes its contributor.
    @PostMapping
    @Operation(operationId = "createResource")
    @ResponseStatus(HttpStatus.CREATED)
    public ResourceResponse create(@Valid @RequestBody CreateResourceRequest request) {
        return toResponse(service.create(request, CurrentUser.id()));
    }

    private ResourceResponse toResponse(Resource r) {
        return new ResourceResponse(r.getId(), r.getNormalizedUrl(), r.getTitle(), r.getDescription(),
                r.getThumbnailUrl(), r.getInstructors(), r.getHost().getName(),
                r.getProvider() == null ? null : r.getProvider().getName(),
                r.getLanguage() == null ? null : r.getLanguage().getCode(),
                r.getResourceType().getName(), r.getEstimatedDuration(), r.getContributorId(), r.getSubjectId(),
                r.getEntryLevel(), r.getExitLevel(), r.getMaterialPurpose(),
                r.getSubtitles().stream().map(Language::getCode).sorted().toList(),
                r.getPrerequisites().stream().map(Resource::getId).sorted().toList(),
                r.isUrlValid(), r.getLastUpdateAt(), r.getCreatedAt());
    }
}
