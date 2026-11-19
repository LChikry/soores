package com.soores.resources;

import com.soores.resources.internal.Resource;
import com.soores.resources.internal.ResourceRepository;
import java.time.Instant;
import java.util.Collection;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// What curation needs to show and check the resources inside guides and paths, without touching resources' entities.
// A removed resource comes back with visible = false: curation shows it as a greyed placeholder.
@Service
public class ResourceLookup {
    public record ResourceSummary(String id, String title, String url, String thumbnailUrl, String resourceType,
                                  String host, String provider, String languageCode, Integer durationMinutes,
                                  Instant lastUpdateAt, boolean visible) {}

    private final ResourceRepository resources;

    public ResourceLookup(ResourceRepository resources) {
        this.resources = resources;
    }

    // Ids that don't exist are simply missing from the map.
    @Transactional(readOnly = true)
    public Map<String, ResourceSummary> findAll(Collection<String> ids) {
        return resources.findAllById(ids).stream().map(ResourceLookup::summary)
                .collect(Collectors.toMap(ResourceSummary::id, Function.identity()));
    }

    private static ResourceSummary summary(Resource r) {
        return new ResourceSummary(r.getId(), r.getTitle(), r.getNormalizedUrl(), r.getThumbnailUrl(),
                r.getResourceType().getName(), r.getHost().getName(),
                r.getProvider() == null ? null : r.getProvider().getName(),
                r.getLanguage() == null ? null : r.getLanguage().getCode(), r.getEstimatedDuration(),
                r.getLastUpdateAt(), r.isVisible());
    }
}
