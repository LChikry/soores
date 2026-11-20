package com.soores.curation.internal;

import com.soores.curation.internal.GuideService.GuideResponse;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

// Guides (release_2.md contract). GET is public for published guides; drafts and removed guides answer only their
// author and moderators. Writes need sign-in (SecurityConfig); the service checks author or moderator.
@RestController
@RequestMapping("/api/v1/guides")
public class GuideController {

    private final GuideService guides;
    private final UsedIn usedIn;

    public GuideController(GuideService guides, UsedIn usedIn) {
        this.guides = guides;
        this.usedIn = usedIn;
    }

    @PostMapping
    @Operation(operationId = "createGuide", summary = "Start an empty guide draft")
    @ResponseStatus(HttpStatus.CREATED)
    public GuideResponse create() {
        return guides.create();
    }

    @GetMapping("/{id}")
    @Operation(operationId = "getGuide")
    public GuideResponse get(@PathVariable String id) {
        return guides.get(id);
    }

    @PutMapping("/{id}")
    @Operation(operationId = "saveGuide", summary = "Replace the whole guide; 409 stale_version, 422 invalid")
    public GuideResponse save(@PathVariable String id, @Valid @RequestBody Documents.GuideDocument document) {
        return guides.save(id, document);
    }

    @PostMapping("/{id}/publish")
    @Operation(operationId = "publishGuide", summary = "Publish a draft; 422 incomplete with the missing fields")
    public GuideResponse publish(@PathVariable String id) {
        return guides.publish(id);
    }

    @DeleteMapping("/{id}")
    @Operation(operationId = "deleteGuide")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id) {
        guides.delete(id);
    }

    @GetMapping("/{id}/used-in")
    @Operation(operationId = "getGuideUsedIn", summary = "Published paths that include this guide")
    public List<UsedIn.UsedInItem> usedIn(@PathVariable String id) {
        return usedIn.guide(id);
    }
}
