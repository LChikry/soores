package com.soores.resources.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.shared.content.EntryLevel;
import com.soores.shared.content.ExitLevel;
import com.soores.shared.content.MaterialPurpose;
import com.soores.shared.CurrentUser;
import com.soores.shared.CursorPage;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/resources")
public class ResourceController {
    // REQUIRED marks what is never null, for the generated TypeScript types.
    record ResourceResponse(@Schema(requiredMode = REQUIRED) String id, @Schema(requiredMode = REQUIRED) String url,
                            @Schema(requiredMode = REQUIRED) String title, String description, String thumbnailUrl,
                            String instructors, @Schema(requiredMode = REQUIRED) String host, String provider,
                            String language, @Schema(requiredMode = REQUIRED) String resourceType,
                            Integer estimatedDurationMinutes,
                            String contributorId, // null once the account is deleted (FR-ACP-03)
                            @Schema(requiredMode = REQUIRED) String subjectId,
                            @Schema(requiredMode = REQUIRED) EntryLevel entryLevel,
                            @Schema(requiredMode = REQUIRED) ExitLevel exitLevel,
                            @Schema(requiredMode = REQUIRED) MaterialPurpose materialPurpose,
                            @Schema(requiredMode = REQUIRED) List<String> subtitles,
                            @Schema(requiredMode = REQUIRED) List<PrerequisiteSummary> prerequisites,
                            @Schema(requiredMode = REQUIRED) boolean urlValid, Instant lastUpdateAt,
                            @Schema(requiredMode = REQUIRED) Instant createdAt,
                            @Schema(requiredMode = REQUIRED) ResourceStatus status,
                            @Schema(description = "Why moderators removed it; only its contributor and moderators see it")
                            String removedReason) {}
    // Enough to show and link a prerequisite without fetching it.
    record PrerequisiteSummary(@Schema(requiredMode = REQUIRED) String id, @Schema(requiredMode = REQUIRED) String title,
                               String thumbnailUrl) {}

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
                r.getPrerequisites().stream()
                        .filter(Resource::isVisible)
                        .sorted(Comparator.comparing(Resource::getTitle))
                        .map(p -> new PrerequisiteSummary(p.getId(), p.getTitle(), p.getThumbnailUrl()))
                        .toList(),
                r.isUrlValid(), r.getLastUpdateAt(), r.getCreatedAt(), r.getStatus(),
                r.isVisible() || !ResourceService.mayManage(r) ? null : r.getRemovedReason());
    }
}
