package com.soores.resources;

import com.soores.resources.internal.ResourceAdminService;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Service;

// What moderation may do in resources (FR-MOD-07, FR-MOD-08): edit a resource's metadata, and manage the blocklist.
// Blocking removes the matching existing resources. Callers check the caller's role (URL rules).
@Service
public class ResourceAdmin {
    public record BlockEntry(BlockKind kind, String value, String reason, String createdBy, Instant createdAt) {}

    private final ResourceAdminService service;

    public ResourceAdmin(ResourceAdminService service) {
        this.service = service;
    }

    public void edit(String resourceId, ResourceEdit edit) {
        service.edit(resourceId, edit);
    }

    // Returns the stored value (a normalized URL, or a lowercase host without www.).
    public String block(BlockKind kind, String value, String reason, String actorId) {
        return kind == BlockKind.URL ? service.blockUrl(value, reason, actorId) : service.blockHost(value, reason, actorId);
    }

    // Returns the stored value that was unblocked.
    public String unblock(BlockKind kind, String value) {
        return service.unblock(kind, value);
    }

    public List<BlockEntry> blocklist() {
        return service.blocklist();
    }
}
