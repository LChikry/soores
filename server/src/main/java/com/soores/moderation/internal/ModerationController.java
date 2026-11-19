package com.soores.moderation.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.iam.UserDirectory;
import com.soores.iam.UserDirectory.UserSummary;
import com.soores.resources.BlockKind;
import com.soores.resources.ResourceAdmin;
import com.soores.resources.ResourceEdit;
import com.soores.shared.CursorPage;
import com.soores.shared.content.ContentType;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

// Moderators and administrators only (/api/v1/moderation/**, SecurityConfig). Every action needs a reason and is written
// to the audit log; acting on a target resolves its open reports (FR-MOD-01..08, FR-SYS-09).
@RestController
@RequestMapping("/api/v1/moderation")
public class ModerationController {
    record ReasonRequest(@NotBlank @Size(min = 1, max = 500) String reason) {}
    record BanRequest(@NotBlank @Size(min = 1, max = 500) String reason, boolean removeContent) {}
    record EditResourceRequest(@NotBlank @Size(min = 1, max = 500) String reason,
                               @NotNull @Valid ResourceEdit changes) {}
    record BlockRequest(@NotNull BlockKind kind, @NotBlank @Size(min = 1, max = 2048) String value,
                        @NotBlank @Size(min = 1, max = 500) String reason) {}
    record BlockEntryResponse(@Schema(requiredMode = REQUIRED) BlockKind kind,
                              @Schema(requiredMode = REQUIRED) String value,
                              @Schema(requiredMode = REQUIRED) String reason, String createdBy,
                              @Schema(requiredMode = REQUIRED) Instant createdAt) {}
    record DismissResponse(@Schema(requiredMode = REQUIRED) int dismissedReports) {}
    record AuditEntry(@Schema(requiredMode = REQUIRED) long seq, @Schema(requiredMode = REQUIRED) String id,
                      String actorId,
                      @Schema(description = "Who acted; absent once the account is gone (actorId stays)")
                      UserSummary actor,
                      @Schema(requiredMode = REQUIRED) String action,
                      @Schema(requiredMode = REQUIRED) String targetType,
                      @Schema(requiredMode = REQUIRED) String targetId,
                      @Schema(requiredMode = REQUIRED) String reason,
                      @Schema(requiredMode = REQUIRED) Map<String, Object> payload,
                      @Schema(requiredMode = REQUIRED) Instant createdAt) {}

    private static final int MAX_PAGE_SIZE = 50;

    private final ModerationQueue queue;
    private final ModerationService moderation;
    private final ResourceAdmin resourceAdmin;
    private final AuditLog audit;
    private final UserDirectory users;

    public ModerationController(ModerationQueue queue, ModerationService moderation, ResourceAdmin resourceAdmin,
                                AuditLog audit, UserDirectory users) {
        this.queue = queue;
        this.moderation = moderation;
        this.resourceAdmin = resourceAdmin;
        this.audit = audit;
        this.users = users;
    }

    @GetMapping("/queue")
    @Operation(operationId = "getModerationQueue", summary = "Open reports grouped by target, oldest first")
    public CursorPage<ModerationQueue.QueueItem> queue(@RequestParam(required = false) String cursor,
                                                       @RequestParam(defaultValue = "20") int limit) {
        return queue.page(cursor, limit);
    }

    @PostMapping("/targets/{type}/{id}/dismiss")
    @Operation(operationId = "dismissReports", summary = "Dismiss every open report on a target")
    public DismissResponse dismiss(@PathVariable ReportTargetType type, @PathVariable String id,
                                   @Valid @RequestBody ReasonRequest body) {
        return new DismissResponse(moderation.dismiss(type, id, body.reason().trim()));
    }

    @PostMapping("/content/{type}/{id}/remove")
    @Operation(operationId = "removeContent", summary = "Remove a resource, guide, path or comment (in place)")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@PathVariable ContentType type, @PathVariable String id, @Valid @RequestBody ReasonRequest body) {
        moderation.remove(type, id, body.reason().trim());
    }

    @PostMapping("/content/{type}/{id}/restore")
    @Operation(operationId = "restoreContent")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void restore(@PathVariable ContentType type, @PathVariable String id, @Valid @RequestBody ReasonRequest body) {
        moderation.restore(type, id, body.reason().trim());
    }

    @PatchMapping("/resources/{id}")
    @Operation(operationId = "moderateResourceMetadata", summary = "Edit a resource's metadata")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void editResource(@PathVariable String id, @Valid @RequestBody EditResourceRequest body) {
        moderation.editResource(id, body.changes(), body.reason().trim());
    }

    @PostMapping("/users/{id}/ban")
    @Operation(operationId = "banUser", summary = "Ban a user: ends their sessions and blocks sign-in")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void ban(@PathVariable String id, @Valid @RequestBody BanRequest body) {
        moderation.ban(id, body.reason().trim(), body.removeContent());
    }

    @PostMapping("/users/{id}/unban")
    @Operation(operationId = "unbanUser")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unban(@PathVariable String id, @Valid @RequestBody ReasonRequest body) {
        moderation.unban(id, body.reason().trim());
    }

    @GetMapping("/blocklist")
    @Operation(operationId = "getBlocklist")
    public List<BlockEntryResponse> blocklist() {
        return resourceAdmin.blocklist().stream().map(e -> new BlockEntryResponse(e.kind(), e.value(), e.reason(),
                e.createdBy(), e.createdAt())).toList();
    }

    @PostMapping("/blocklist")
    @Operation(operationId = "blockUrlOrHost", summary = "Block a URL or a whole host; matching resources are removed")
    @ResponseStatus(HttpStatus.CREATED)
    public BlockEntryResponse block(@Valid @RequestBody BlockRequest body) {
        String stored = moderation.block(body.kind(), body.value(), body.reason().trim());
        return resourceAdmin.blocklist().stream().filter(e -> e.kind() == body.kind() && e.value().equals(stored))
                .findFirst().map(e -> new BlockEntryResponse(e.kind(), e.value(), e.reason(), e.createdBy(), e.createdAt()))
                .orElseThrow();
    }

    @DeleteMapping("/blocklist")
    @Operation(operationId = "unblockUrlOrHost")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unblock(@Valid @RequestBody BlockRequest body) {
        moderation.unblock(body.kind(), body.value(), body.reason().trim());
    }

    @GetMapping("/audit")
    @Operation(operationId = "getAuditLog", summary = "Moderator and administrator actions, newest first")
    public CursorPage<AuditEntry> audit(@RequestParam(required = false) Long cursor,
                                        @RequestParam(defaultValue = "20") int limit) {
        int size = Math.min(Math.max(limit, 1), MAX_PAGE_SIZE);
        List<AuditLog.Entry> found = audit.page(cursor, size + 1);
        boolean more = found.size() > size;
        List<AuditLog.Entry> page = more ? found.subList(0, size) : found;
        // One query for the page's actors, so the audit page doesn't look each one up.
        Map<String, UserSummary> actors = users.findAll(page.stream().map(AuditLog.Entry::actorId)
                .filter(java.util.Objects::nonNull).collect(java.util.stream.Collectors.toSet()));
        return new CursorPage<>(page.stream().map(e -> new AuditEntry(e.seq(), e.actionId(), e.actorId(),
                e.actorId() == null ? null : actors.get(e.actorId()), e.action(),
                e.targetType(), e.targetId(), e.reason(), e.payload(), e.createdAt())).toList(),
                more ? String.valueOf(page.get(page.size() - 1).seq()) : null);
    }
}
