package com.soores.resources.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

// The choices a contributor picks from (seeded in V2__resources.sql) and the search filter options. Public.
@RestController
@RequestMapping("/api/v1")
public class ReferenceDataController {
    record ResourceTypeResponse(@Schema(requiredMode = REQUIRED) String name) {}
    record LanguageResponse(@Schema(requiredMode = REQUIRED) String code, @Schema(requiredMode = REQUIRED) String name) {}

    private final ResourceTypeRepository types;
    private final LanguageRepository languages;
    private final HostRepository hosts;
    private final ProviderRepository providers;

    public ReferenceDataController(ResourceTypeRepository types, LanguageRepository languages, HostRepository hosts,
                                   ProviderRepository providers) {
        this.types = types;
        this.languages = languages;
        this.hosts = hosts;
        this.providers = providers;
    }

    // Search filter options (FR-BRS-06): names starting with q, at most 20.
    @GetMapping("/hosts")
    @Operation(operationId = "listHosts", summary = "Websites resources come from, by prefix (top 20)")
    public List<String> hosts(@RequestParam(defaultValue = "") String q) {
        return hosts.findTop20ByNameStartingWithIgnoreCaseOrderByName(q.trim()).stream().map(Host::getName).toList();
    }

    @GetMapping("/providers")
    @Operation(operationId = "listProviders", summary = "Organizations that published resources, by prefix (top 20)")
    public List<String> providers(@RequestParam(defaultValue = "") String q) {
        return providers.findTop20ByNameStartingWithIgnoreCaseOrderByName(q.trim()).stream().map(Provider::getName).toList();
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
