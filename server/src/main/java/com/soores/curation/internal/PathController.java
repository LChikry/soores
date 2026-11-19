package com.soores.curation.internal;

import com.soores.curation.internal.PathService.PathResponse;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

// Paths (release_2.md contract): same lifecycle and access rules as guides.
@RestController
@RequestMapping("/api/v1/paths")
public class PathController {

    private final PathService paths;

    public PathController(PathService paths) {
        this.paths = paths;
    }

    @PostMapping
    @Operation(operationId = "createPath", summary = "Start an empty path draft")
    @ResponseStatus(HttpStatus.CREATED)
    public PathResponse create() {
        return paths.create();
    }

    @GetMapping("/{id}")
    @Operation(operationId = "getPath")
    public PathResponse get(@PathVariable String id) {
        return paths.get(id);
    }

    @PutMapping("/{id}")
    @Operation(operationId = "savePath", summary = "Replace the whole path; 409 stale_version, 422 invalid")
    public PathResponse save(@PathVariable String id, @Valid @RequestBody Documents.PathDocument document) {
        return paths.save(id, document);
    }

    @PostMapping("/{id}/publish")
    @Operation(operationId = "publishPath", summary = "Publish a draft; 422 incomplete with the missing fields")
    public PathResponse publish(@PathVariable String id) {
        return paths.publish(id);
    }

    @DeleteMapping("/{id}")
    @Operation(operationId = "deletePath")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id) {
        paths.delete(id);
    }
}
