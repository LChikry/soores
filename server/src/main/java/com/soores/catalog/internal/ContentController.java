package com.soores.catalog.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.catalog.internal.ContentSearch.CardType;
import com.soores.catalog.internal.ContentSearch.Period;
import com.soores.catalog.internal.ContentSearch.Row;
import com.soores.catalog.internal.ContentSearch.Sort;
import com.soores.iam.UserDirectory;
import com.soores.iam.UserDirectory.UserSummary;
import com.soores.shared.content.EntryLevel;
import com.soores.shared.content.ExitLevel;
import com.soores.shared.content.MaterialPurpose;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;
import org.springframework.web.bind.annotation.*;

// Search across resources, guides and paths (FR-BRS-03..07): what Explore, search, the ranking page and profile lists
// show. Reads catalog's content_index, never the owning modules. REQUIRED marks what is never null, so the generated
// TypeScript types don't make every field optional.
@RestController
@RequestMapping("/api/v1/contents")
public class ContentController {
    record Ref(@Schema(requiredMode = REQUIRED) String id, @Schema(requiredMode = REQUIRED) String name) {}
    record Contributor(@Schema(requiredMode = REQUIRED) String id, @Schema(requiredMode = REQUIRED) String username,
                       @Schema(requiredMode = REQUIRED) String displayName, String avatarUrl) {}
    record ContentCard(@Schema(requiredMode = REQUIRED) CardType type,
                       @Schema(requiredMode = REQUIRED) String id,
                       @Schema(requiredMode = REQUIRED) String title,
                       String url,                    // resources only
                       String thumbnailUrl,
                       @Schema(requiredMode = REQUIRED) Ref subject,
                       @Schema(requiredMode = REQUIRED) EntryLevel entryLevel,
                       @Schema(requiredMode = REQUIRED) ExitLevel exitLevel,
                       String resourceType,           // resources only
                       @Schema(requiredMode = REQUIRED, description = "Distinct hosts of the item's resources")
                       List<String> hosts,
                       Integer itemCount,             // guides and paths
                       Integer estimatedDurationMinutes,
                       @Schema(requiredMode = REQUIRED, description = "Up-votes minus down-votes")
                       int netVotes,
                       @Schema(requiredMode = REQUIRED) int commentCount,
                       String contentLanguage,        // ISO 639-1, the first of the item's languages
                       Contributor contributor,       // null once the account is deleted
                       @Schema(requiredMode = REQUIRED) Instant createdAt) {}
    record ContentPage(@Schema(requiredMode = REQUIRED) List<ContentCard> items, String nextCursor) {}

    private final ContentSearch search;
    private final UserDirectory users;

    public ContentController(ContentSearch search, UserDirectory users) {
        this.search = search;
        this.users = users;
    }

    @GetMapping
    @Operation(operationId = "listContents", summary = "Search, filter and sort resources, guides and paths")
    public ContentPage list(
            @RequestParam(required = false) String q,
            @RequestParam(name = "type", required = false) List<CardType> types,
            @RequestParam(required = false) String subjectId,
            @RequestParam(required = false) EntryLevel entryLevel,
            @RequestParam(required = false) ExitLevel exitLevel,
            @RequestParam(name = "language", required = false) List<String> languages,
            @RequestParam(name = "resourceType", required = false) List<String> resourceTypes,
            @RequestParam(name = "host", required = false) List<String> hosts,
            @RequestParam(name = "provider", required = false) List<String> providers,
            @RequestParam(required = false) MaterialPurpose purpose,
            @RequestParam(required = false) Integer durationMin,
            @RequestParam(required = false) Integer durationMax,
            @RequestParam(required = false) String contributorId,
            @RequestParam(required = false) Sort sort,
            @RequestParam(required = false) Period period,
            @RequestParam(required = false) String cursor,
            @RequestParam(defaultValue = "20") int limit) {
        ContentSearch.Page page = search.search(new ContentSearch.Query(q, types, subjectId, entryLevel, exitLevel,
                languages, resourceTypes, hosts, providers, purpose, durationMin, durationMax, contributorId, sort, period,
                cursor, limit));

        // One query for the whole page's contributors instead of one per card.
        Map<String, UserSummary> contributors = users.findAll(page.rows().stream().map(Row::contributorId)
                .filter(Objects::nonNull).collect(Collectors.toSet()));
        return new ContentPage(page.rows().stream().map(r -> card(r, contributors.get(r.contributorId()))).toList(),
                page.nextCursor());
    }

    private static ContentCard card(Row r, UserSummary contributor) {
        CardType type = CardType.valueOf(r.type());
        return new ContentCard(type, r.id(), r.title(), r.url(), r.thumbnailUrl(),
                new Ref(r.subjectId(), r.subjectName()),
                r.entryLevel() == null ? null : EntryLevel.valueOf(r.entryLevel()),
                r.exitLevel() == null ? null : ExitLevel.valueOf(r.exitLevel()),
                type == CardType.resource && !r.resourceTypes().isEmpty() ? r.resourceTypes().get(0) : null,
                r.hosts(), type == CardType.resource ? null : r.itemCount(), r.durationMinutes(),
                r.upvotes() - r.downvotes(), r.commentCount(),
                r.languages().isEmpty() ? null : r.languages().get(0),
                contributor == null ? null : new Contributor(contributor.id(), contributor.username(),
                        contributor.displayName(), contributor.avatarUrl()),
                r.createdAt());
    }
}
