package com.soores.shared.content;

import java.util.List;
import java.util.Optional;

// Implemented by each module that owns content (resources, curation, community). Community and moderation use it to
// check and act on any item, so they never import the owning module. Spring hands every implementation to whoever
// asks for a List<ContentProvider>.
public interface ContentProvider {

    boolean supports(ContentType type);

    // Empty when the item doesn't exist (or was deleted by its author).
    Optional<ContentInfo> find(String id);

    // A moderator's remove and restore. Both are idempotent.
    void remove(String id, String reason);

    void restore(String id);

    // A ban with "also remove all their content".
    void removeAllBy(String userId);

    // Every item this provider would put in content_index, to rebuild it. Comments have none.
    default List<ContentSnapshot> snapshots() {
        return List.of();
    }

    // The provider for a type, or 404: callers pass types that come from a request.
    static ContentProvider forType(List<ContentProvider> providers, ContentType type) {
        return providers.stream().filter(p -> p.supports(type)).findFirst()
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.NOT_FOUND, "Content not found"));
    }
}
