package com.soores.resources.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.shared.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

// Step 1 of adding a resource: paste a link, get back what we could fetch. Requires a signed-in user, and every
// draft is visible to its owner only.
@RestController
@RequestMapping("/api/v1/resources-drafts")
public class ResourceDraftController {
    record CreateDraftRequest(@NotBlank @Size(min = 1, max = 2048) String url) {}
    record DraftResponse(@Schema(requiredMode = REQUIRED) String id, @Schema(requiredMode = REQUIRED) String url,
                         String title, String description, String thumbnailUrl, String instructors,
                         @Schema(requiredMode = REQUIRED) String host, String language, Integer estimatedDurationMinutes,
                         Instant lastUpdateAt, @Schema(requiredMode = REQUIRED) boolean urlValid,
                         @Schema(requiredMode = REQUIRED) Instant createdAt,
                         @Schema(requiredMode = REQUIRED) Instant expiresAt) {}

    private final ResourceDraftService service;

    public ResourceDraftController(ResourceDraftService service) {
        this.service = service;
    }

    // 201 with a new draft, or the user's unfinished draft of the same link. 409 (with resourceId) if the link is
    // already a resource.
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(operationId = "createResourceDraft")
    public DraftResponse create(@Valid @RequestBody CreateDraftRequest request) {
        return toResponse(service.create(request.url(), CurrentUser.id()));
    }

    @GetMapping
    @Operation(operationId = "listMyResourceDrafts", summary = "The signed-in user's unfinished drafts, newest first")
    public List<DraftResponse> mine() {
        return service.mine(CurrentUser.id()).stream().map(ResourceDraftController::toResponse).toList();
    }

    @GetMapping("/{id}")
    @Operation(operationId = "getResourceDraft")
    public DraftResponse get(@PathVariable String id) {
        return toResponse(service.get(id, CurrentUser.id()));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(operationId = "discardResourceDraft")
    public void discard(@PathVariable String id) {
        service.discard(id, CurrentUser.id());
    }

    private static DraftResponse toResponse(ResourceDraft d) {
        return new DraftResponse(d.getId(), d.getNormalizedUrl(), d.getTitle(), d.getDescription(), d.getThumbnailUrl(),
                d.getInstructors(), d.getHost().getName(),
                d.getLanguage() == null ? null : d.getLanguage().getCode(),
                d.getEstimatedDuration(), d.getLastUpdateAt(), d.isUrlValid(), d.getCreatedAt(),
                d.getCreatedAt().plus(ResourceDraftService.LIFETIME));
    }
}
