package com.soores.catalog.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

// GET is public (Explore filters need the list); POST and PATCH are for administrators (SecurityConfig).
@RestController
@RequestMapping("/api/v1/subjects")
public class SubjectController {
    record SubjectResponse(@Schema(requiredMode = REQUIRED) String id, @Schema(requiredMode = REQUIRED) String name) {}
    record CreateSubjectRequest(@NotBlank @Size(min = 1, max = 100) String name) {}
    record RenameSubjectRequest(@NotBlank @Size(min = 1, max = 100) String name) {}

    private final SubjectService service;

    public SubjectController(SubjectService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(operationId = "listSubjects")
    public List<SubjectResponse> list() {
        return service.findAll().stream().map(SubjectController::toResponse).toList();
    }

    @GetMapping("/{id}")
    @Operation(operationId = "getSubject")
    public SubjectResponse get(@PathVariable String id) {
        return toResponse(service.get(id));
    }

    @PostMapping
    @Operation(operationId = "createSubject", summary = "Create a subject (administrators)")
    @ResponseStatus(HttpStatus.CREATED)
    public SubjectResponse create(@Valid @RequestBody CreateSubjectRequest request) {
        return toResponse(service.create(request.name()));
    }

    @PatchMapping("/{id}")
    @Operation(operationId = "renameSubject", summary = "Rename a subject (administrators); 409 if the name is taken")
    public SubjectResponse rename(@PathVariable String id, @Valid @RequestBody RenameSubjectRequest request) {
        return toResponse(service.rename(id, request.name()));
    }

    private static SubjectResponse toResponse(Subject s) {
        return new SubjectResponse(s.getId(), s.getName());
    }
}
