package com.soores.resources.internal;

import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

// Step 1 of adding a resource: paste a link, get back what we could fetch. Requires a signed-in user.
@RestController
@RequestMapping("/api/v1/resources-drafts")
public class ResourceDraftController {
    record CreateDraftRequest(@NotBlank @Size(min = 1, max = 2048) String url) {}
    record DraftResponse(String id, String url, String title, String description, String thumbnailUrl,
                         String instructors, String host, String language, Integer estimatedDurationMinutes,
                         Instant lastUpdateAt, boolean urlValid) {}

    private final ResourceDraftService service;

    public ResourceDraftController(ResourceDraftService service) {
        this.service = service;
    }

    @PostMapping
    @Operation(operationId = "createResourceDraft")
    @ResponseStatus(HttpStatus.CREATED)
    public DraftResponse create(@Valid @RequestBody CreateDraftRequest request) {
        ResourceDraft d = service.create(request.url());
        return new DraftResponse(d.getId(), d.getNormalizedUrl(), d.getTitle(), d.getDescription(), d.getThumbnailUrl(),
                d.getInstructors(), d.getHost().getName(),
                d.getLanguage() == null ? null : d.getLanguage().getCode(),
                d.getEstimatedDuration(), d.getLastUpdateAt(), d.isUrlValid());
    }
}
