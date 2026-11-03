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

@RestController
@RequestMapping("/api/v1/subjects")
public class SubjectController {
    record SubjectResponse(@Schema(requiredMode = REQUIRED) String id, @Schema(requiredMode = REQUIRED) String name) {}
    record CreateSubjectRequest(@NotBlank @Size(min = 1, max = 100) String name) {}

    private final SubjectService service;

    public SubjectController(SubjectService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(operationId = "listSubjects")
    public List<SubjectResponse> list() {
        return service.findAll().stream()
                .map(s -> new SubjectResponse(s.getId(), s.getName()))
                .toList();
    }

    // Public, unlike the list: a resource page names its subject.
    @GetMapping("/{id}")
    @Operation(operationId = "getSubject")
    public SubjectResponse get(@PathVariable String id) {
        Subject s = service.get(id);
        return new SubjectResponse(s.getId(), s.getName());
    }

    @PostMapping
    @Operation(operationId = "createSubject")
    @ResponseStatus(HttpStatus.CREATED)
    public SubjectResponse create(@Valid @RequestBody CreateSubjectRequest request) {
        Subject s = service.create(request.name());
        return new SubjectResponse(s.getId(), s.getName());
    }
}
