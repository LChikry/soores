package com.soores.resources.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

// The choices a contributor picks from (seeded in V2__resources.sql). Public: they are the same for everyone.
@RestController
@RequestMapping("/api/v1")
public class ReferenceDataController {
    record ResourceTypeResponse(@Schema(requiredMode = REQUIRED) String name) {}
    record LanguageResponse(@Schema(requiredMode = REQUIRED) String code, @Schema(requiredMode = REQUIRED) String name) {}

    private final ResourceTypeRepository types;
    private final LanguageRepository languages;

    public ReferenceDataController(ResourceTypeRepository types, LanguageRepository languages) {
        this.types = types;
        this.languages = languages;
    }

    @GetMapping("/resource-types")
    @Operation(operationId = "listResourceTypes")
    public List<ResourceTypeResponse> resourceTypes() {
        return types.findAll(Sort.by("name")).stream().map(t -> new ResourceTypeResponse(t.getName())).toList();
    }

    @GetMapping("/languages")
    @Operation(operationId = "listLanguages", summary = "Languages a resource or its subtitles can be in (ISO 639-1)")
    public List<LanguageResponse> languages() {
        return languages.findAll(Sort.by("code")).stream().map(l -> new LanguageResponse(l.getCode(), l.getName())).toList();
    }
}
