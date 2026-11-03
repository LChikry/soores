package com.soores.catalog.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.iam.UserDirectory;
import com.soores.iam.UserDirectory.UserSummary;
import com.soores.resources.EntryLevel;
import com.soores.resources.ExitLevel;
import com.soores.resources.ResourceSearch;
import com.soores.shared.CursorPage;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.web.bind.annotation.*;

// Search across every content type: what Explore and the search page show. Release 1 only has resources;
// guides and paths join here later, which is why the card has a type and fields only some types fill.
// REQUIRED marks what is never null, so the generated TypeScript types don't make every field optional.
@RestController
@RequestMapping("/api/v1/contents")
public class ContentController {
    public enum ContentType { resource, guide, path }
    record Ref(@Schema(requiredMode = REQUIRED) String id, @Schema(requiredMode = REQUIRED) String name) {}
    record Contributor(@Schema(requiredMode = REQUIRED) String id, @Schema(requiredMode = REQUIRED) String username,
                       @Schema(requiredMode = REQUIRED) String displayName, String avatarUrl) {}
    record ContentCard(@Schema(requiredMode = REQUIRED) ContentType type,
                       @Schema(requiredMode = REQUIRED) String id,
                       @Schema(requiredMode = REQUIRED) String title,
                       String url, String thumbnailUrl,
                       @Schema(requiredMode = REQUIRED) Ref subject,
                       @Schema(requiredMode = REQUIRED) EntryLevel entryLevel,
                       @Schema(requiredMode = REQUIRED) ExitLevel exitLevel,
                       String resourceType,           // resources only
                       Ref host,                      // resources only
                       Integer itemCount,             // paths only
                       Integer estimatedDurationMinutes,
                       @Schema(requiredMode = REQUIRED, description = "0 until voting exists")
                       int rankingScore,
                       @Schema(requiredMode = REQUIRED, description = "0 until reviews exist")
                       int reviewCount,
                       String contentLanguage,        // ISO 639-1
                       Contributor contributor,       // null once the account is deleted (FR-ACP-03)
                       @Schema(requiredMode = REQUIRED) Instant createdAt) {}
    record ContentPage(@Schema(requiredMode = REQUIRED) List<ContentCard> items,
                       String nextCursor) {}

    private final ResourceSearch resources;
    private final SubjectRepository subjects;
    private final UserDirectory users;

    public ContentController(ResourceSearch resources, SubjectRepository subjects, UserDirectory users) {
        this.resources = resources;
        this.subjects = subjects;
        this.users = users;
    }

    // GET /api/v1/contents?search_query=spring&cursor=ID. No query = everything, newest first.
    @GetMapping
    @Operation(operationId = "listContents", summary = "Browse or search content cards, newest first")
    public ContentPage search(@RequestParam(name = "search_query", required = false) String searchQuery,
                              @RequestParam(required = false) String cursor,
                              @RequestParam(defaultValue = "20") int limit) {
        CursorPage<ResourceSearch.Result> page = resources.search(searchQuery, cursor, limit);

        // Two queries for the whole page instead of two per card.
        Set<String> subjectIds = new HashSet<>();
        Set<String> contributorIds = new HashSet<>();
        page.items().forEach(r -> {
            subjectIds.add(r.subjectId());
            if (r.contributorId() != null) contributorIds.add(r.contributorId());
        });
        Map<String, String> subjectNames = subjects.findAllById(subjectIds).stream()
                .collect(Collectors.toMap(Subject::getId, Subject::getName));
        Map<String, UserSummary> contributors = users.findAll(contributorIds);

        return new ContentPage(page.items().stream().map(r -> new ContentCard(ContentType.resource, r.id(), r.title(),
                r.url(), r.thumbnailUrl(), new Ref(r.subjectId(), subjectNames.get(r.subjectId())),
                r.entryLevel(), r.exitLevel(), r.resourceType(), new Ref(r.hostId(), r.host()), null,
                r.estimatedDurationMinutes(), 0, 0, r.languageCode(),
                contributor(contributors.get(r.contributorId())), r.createdAt())).toList(), page.nextCursor());
    }

    private static Contributor contributor(UserSummary user) {
        return user == null ? null : new Contributor(user.id(), user.username(), user.displayName(), user.avatarUrl());
    }
}
