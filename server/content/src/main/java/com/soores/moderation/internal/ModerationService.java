package com.soores.moderation.internal;

import com.soores.resources.BlockKind;
import com.soores.resources.ResourceAdmin;
import com.soores.resources.ResourceEdit;
import com.soores.shared.CurrentUser;
import com.soores.shared.Role;
import com.soores.shared.content.ContentProvider;
import com.soores.shared.content.ContentType;
import com.soores.users.UserDirectory;
import io.microhooks.common.Event;
import io.microhooks.source.EventProducer;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

// Each moderator action is one method, one transaction: it acts through the owner (ContentProvider, ResourceAdmin),
// closes the target's open reports, and appends to the audit log. Owners in this service commit with it. Accounts
// (iam) and comments (community) live in other services: there the action is a command on the content-moderation
// stream (Microhooks custom events), applied within moments, and checks read this service's copies of users and
// comments.
@Service
class ModerationService {

    private final List<ContentProvider> providers;
    private final UserDirectory users;
    private final EventProducer microhooks;
    private final ResourceAdmin resourceAdmin;
    private final ReportRepository reports;
    private final AuditLog audit;

    ModerationService(List<ContentProvider> providers, UserDirectory users, EventProducer microhooks,
                      ResourceAdmin resourceAdmin, ReportRepository reports, AuditLog audit) {
        this.providers = providers;
        this.users = users;
        this.microhooks = microhooks;
        this.resourceAdmin = resourceAdmin;
        this.reports = reports;
        this.audit = audit;
    }

    @Transactional
    int dismiss(ReportTargetType type, String id, String reason) {
        String actionId = audit.append(CurrentUser.id(), ModerationActionType.DISMISS, type.name(), id, reason, Map.of());
        return close(type, id, ReportStatus.DISMISSED, actionId);
    }

    @Transactional
    void remove(ContentType type, String id, String reason) {
        ContentProvider provider = provider(type, id);
        provider.remove(id, reason);
        decision(type, id, "CONTENT_REMOVED", reason);
        String actionId = audit.append(CurrentUser.id(), ModerationActionType.REMOVE, type.name(), id, reason, Map.of());
        close(ReportTargetType.valueOf(type.name()), id, ReportStatus.RESOLVED, actionId);
    }

    @Transactional
    void restore(ContentType type, String id, String reason) {
        provider(type, id).restore(id);
        decision(type, id, "CONTENT_RESTORED", reason);
        String actionId = audit.append(CurrentUser.id(), ModerationActionType.RESTORE, type.name(), id, reason, Map.of());
        close(ReportTargetType.valueOf(type.name()), id, ReportStatus.RESOLVED, actionId);
    }

    @Transactional
    void editResource(String id, ResourceEdit changes, String reason) {
        resourceAdmin.edit(id, changes);
        Map<String, Object> payload = new HashMap<>();
        payload.put("changes", changesOf(changes));
        String actionId = audit.append(CurrentUser.id(), ModerationActionType.EDIT_RESOURCE, "RESOURCE", id, reason, payload);
        close(ReportTargetType.RESOURCE, id, ReportStatus.RESOLVED, actionId);
    }

    // Ends the user's sessions and blocks sign-in; with removeContent, also removes everything they published.
    // Nobody bans themselves or an administrator, and only administrators ban moderators (NFR-SEC-01/02).
    @Transactional
    void ban(String userId, String reason, boolean removeContent) {
        String me = CurrentUser.id();
        Role role = users.roleOf(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (userId.equals(me)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can't ban yourself");
        }
        if (role == Role.ADMINISTRATOR || (role == Role.MODERATOR && !CurrentUser.isAdministrator())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can't ban this account");
        }
        command(userId, "BAN", reason);
        if (removeContent) {
            providers.forEach(p -> p.removeAllBy(userId));
        }
        String actionId = audit.append(me, ModerationActionType.BAN, "USER", userId, reason,
                Map.of("removeContent", removeContent));
        close(ReportTargetType.USER, userId, ReportStatus.RESOLVED, actionId);
    }

    @Transactional
    void unban(String userId, String reason) {
        users.find(userId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        command(userId, "UNBAN", reason);
        audit.append(CurrentUser.id(), ModerationActionType.UNBAN, "USER", userId, reason, Map.of());
    }

    @Transactional
    String block(BlockKind kind, String value, String reason) {
        String stored = resourceAdmin.block(kind, value, reason, CurrentUser.id());
        audit.append(CurrentUser.id(), ModerationActionType.BLOCK, kind.name(), stored, reason, Map.of());
        return stored;
    }

    @Transactional
    void unblock(BlockKind kind, String value, String reason) {
        String stored = resourceAdmin.unblock(kind, value);
        audit.append(CurrentUser.id(), ModerationActionType.UNBLOCK, kind.name(), stored, reason, Map.of());
    }

    // iam bans or unbans the account: sign-in refused, sessions ended.
    private void command(String userId, String label, String reason) {
        microhooks.publish(userId, new Event<>(Map.of("reason", reason), label), "moderation");
    }

    // FR-MOD-04: tells the author (notify pushes it) that a resource, guide or path was removed or restored, and why.
    // Comments already travel as REMOVE/RESTORE commands (CommentViews), which notify reads too.
    private void decision(ContentType type, String id, String label, String reason) {
        if (type == ContentType.COMMENT) return;
        ContentProvider.forType(providers, type).find(id).filter(i -> i.authorId() != null).ifPresent(i -> {
            Map<String, Object> payload = new HashMap<>();
            payload.put("authorId", i.authorId());
            payload.put("type", type.name());
            payload.put("title", i.title() == null ? "" : i.title());
            payload.put("reason", reason == null ? "" : reason);
            microhooks.publish(id, new Event<>(payload, label), "moderation");
        });
    }

    private ContentProvider provider(ContentType type, String id) {
        ContentProvider provider = ContentProvider.forType(providers, type);
        provider.find(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Content not found"));
        return provider;
    }

    // Acting on a target resolves (or dismisses) all its open reports.
    private int close(ReportTargetType type, String id, ReportStatus status, String actionId) {
        List<Report> open = reports.findByTargetTypeAndTargetIdAndStatusOrderByCreatedAt(type, id, ReportStatus.OPEN);
        open.forEach(r -> r.close(status, actionId));
        reports.saveAll(open);
        return open.size();
    }

    // What changed, for the audit record (only the fields that were sent).
    private static Map<String, Object> changesOf(ResourceEdit e) {
        Map<String, Object> changes = new HashMap<>();
        put(changes, "title", e.title());
        put(changes, "description", e.description());
        put(changes, "thumbnailUrl", e.thumbnailUrl());
        put(changes, "instructors", e.instructors());
        put(changes, "languageCode", e.languageCode());
        put(changes, "providerName", e.providerName());
        put(changes, "resourceType", e.resourceType());
        put(changes, "estimatedDurationMinutes", e.estimatedDurationMinutes());
        put(changes, "subjectId", e.subjectId());
        put(changes, "entryLevel", e.entryLevel() == null ? null : e.entryLevel().name());
        put(changes, "exitLevel", e.exitLevel() == null ? null : e.exitLevel().name());
        put(changes, "materialPurpose", e.materialPurpose() == null ? null : e.materialPurpose().name());
        return changes;
    }

    private static void put(Map<String, Object> map, String key, Object value) {
        if (value != null) map.put(key, value);
    }
}
