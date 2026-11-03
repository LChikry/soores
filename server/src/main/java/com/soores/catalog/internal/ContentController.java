package com.soores.catalog.internal;

import com.soores.resources.ResourceSearch;
import com.soores.shared.CursorPage;
import java.time.Instant;
import org.springframework.web.bind.annotation.*;

// Search across every content type. Release 1 only has resources; guides and paths join here later.
@RestController
@RequestMapping("/api/v1/contents")
public class ContentController {
    record ContentResponse(String type, String id, String url, String title, String description, String thumbnailUrl,
                           String host, String resourceType, Instant createdAt) {}

    private final ResourceSearch resources;

    public ContentController(ResourceSearch resources) {
        this.resources = resources;
    }

    // GET /api/v1/contents?search_query=spring&cursor=ID
    @GetMapping
    public CursorPage<ContentResponse> search(@RequestParam(name = "search_query", required = false) String searchQuery,
                                              @RequestParam(required = false) String cursor,
                                              @RequestParam(defaultValue = "20") int limit) {
        return resources.search(searchQuery, cursor, limit).map(r -> new ContentResponse("resource", r.id(), r.url(),
                r.title(), r.description(), r.thumbnailUrl(), r.host(), r.resourceType(), r.createdAt()));
    }
}
