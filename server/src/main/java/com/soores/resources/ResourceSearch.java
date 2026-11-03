package com.soores.resources;

import com.soores.resources.internal.ResourceService;
import com.soores.shared.CursorPage;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// The only class other modules may call. It answers with its own record, so resources' entities stay internal.
@Service
public class ResourceSearch {
    public record Result(String id, String url, String title, String description, String thumbnailUrl,
                         String hostId, String host, String resourceType, String languageCode,
                         Integer estimatedDurationMinutes, EntryLevel entryLevel, ExitLevel exitLevel,
                         String subjectId, String contributorId, Instant createdAt) {}

    private final ResourceService resources;

    public ResourceSearch(ResourceService resources) {
        this.resources = resources;
    }

    @Transactional(readOnly = true)
    public CursorPage<Result> search(String query, String cursor, int limit) {
        return resources.list(query, cursor, limit).map(r -> new Result(r.getId(), r.getNormalizedUrl(), r.getTitle(),
                r.getDescription(), r.getThumbnailUrl(), r.getHost().getId(), r.getHost().getName(),
                r.getResourceType().getName(), r.getLanguage() == null ? null : r.getLanguage().getCode(),
                r.getEstimatedDuration(), r.getEntryLevel(), r.getExitLevel(), r.getSubjectId(), r.getContributorId(),
                r.getCreatedAt()));
    }
}
