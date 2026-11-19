package com.soores.moderation.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.iam.UserDirectory;
import com.soores.iam.UserDirectory.UserSummary;
import com.soores.shared.CursorPage;
import com.soores.shared.content.ContentInfo;
import com.soores.shared.content.ContentProvider;
import com.soores.shared.content.ContentType;
import io.swagger.v3.oas.annotations.media.Schema;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

// The moderation queue (FR-MOD-01/02): open reports grouped by target, oldest first, with the count, the reasons, the
// reporters and the author. Titles and authors come from the owners (ContentProvider) or iam (UserDirectory).
@Component
class ModerationQueue {
    record ReasonCount(@Schema(requiredMode = REQUIRED) ReportReason reason, @Schema(requiredMode = REQUIRED) int count) {}
    record ReportLine(@Schema(requiredMode = REQUIRED) String id, @Schema(requiredMode = REQUIRED) ReportReason reason,
                      String details, UserSummary reporter, @Schema(requiredMode = REQUIRED) Instant createdAt) {}
    record QueueParent(@Schema(requiredMode = REQUIRED) ContentType type, @Schema(requiredMode = REQUIRED) String id) {}
    record QueueItem(@Schema(requiredMode = REQUIRED) ReportTargetType targetType,
                     @Schema(requiredMode = REQUIRED) String targetId,
                     @Schema(description = "The content's title, a comment's start, or the user's display name")
                     String title,
                     @Schema(description = "Who wrote the content, or the reported user") UserSummary author,
                     @Schema(requiredMode = REQUIRED, description = "False when it is already removed") boolean visible,
                     @Schema(description = "For a comment: the resource, guide or path it was posted on. Absent otherwise")
                     QueueParent parent,
                     @Schema(requiredMode = REQUIRED) int reportCount,
                     @Schema(requiredMode = REQUIRED) List<ReasonCount> reasons,
                     @Schema(requiredMode = REQUIRED) List<ReportLine> reports,
                     @Schema(requiredMode = REQUIRED) Instant firstReportedAt) {}

    private static final int MAX_PAGE_SIZE = 50;

    private final NamedParameterJdbcTemplate jdbc;
    private final ReportRepository reports;
    private final List<ContentProvider> providers;
    private final UserDirectory users;

    ModerationQueue(NamedParameterJdbcTemplate jdbc, ReportRepository reports, List<ContentProvider> providers,
                    UserDirectory users) {
        this.jdbc = jdbc;
        this.reports = reports;
        this.providers = providers;
        this.users = users;
    }

    record Group(ReportTargetType type, String id, Instant first) {}

    @Transactional(readOnly = true)
    CursorPage<QueueItem> page(String cursor, int limit) {
        int size = Math.min(Math.max(limit, 1), MAX_PAGE_SIZE);
        MapSqlParameterSource p = new MapSqlParameterSource("limit", size + 1);
        String after = "";
        if (cursor != null && !cursor.isBlank()) {
            String[] c = decode(cursor);
            after = "HAVING (MIN(created_at), target_type, target_id) > (CAST(:at AS timestamptz), :ctype, :cid)";
            p.addValue("at", c[0]).addValue("ctype", c[1]).addValue("cid", c[2]);
        }
        List<Group> groups = jdbc.query("""
                SELECT target_type, target_id, MIN(created_at) AS first FROM reports WHERE status = 'OPEN'
                GROUP BY target_type, target_id %s
                ORDER BY MIN(created_at), target_type, target_id LIMIT :limit
                """.formatted(after), p, (rs, n) -> new Group(ReportTargetType.valueOf(rs.getString(1)),
                rs.getString(2), rs.getTimestamp(3).toInstant()));
        boolean more = groups.size() > size;
        List<Group> page = more ? groups.subList(0, size) : groups;

        Map<Group, List<Report>> open = new LinkedHashMap<>();
        Set<String> userIds = new HashSet<>();
        Map<Group, ContentInfo> infos = new LinkedHashMap<>();
        for (Group g : page) {
            List<Report> rs = reports.findByTargetTypeAndTargetIdAndStatusOrderByCreatedAt(g.type(), g.id(), ReportStatus.OPEN);
            open.put(g, rs);
            rs.forEach(r -> { if (r.getReporterId() != null) userIds.add(r.getReporterId()); });
            if (g.type() == ReportTargetType.USER) {
                userIds.add(g.id());
            } else {
                Optional<ContentInfo> info = ContentProvider.forType(providers, g.type().contentType()).find(g.id());
                info.ifPresent(i -> {
                    infos.put(g, i);
                    if (i.authorId() != null) userIds.add(i.authorId());
                });
            }
        }
        Map<String, UserSummary> summaries = users.findAll(userIds);

        List<QueueItem> items = new ArrayList<>();
        for (Group g : page) {
            List<Report> rs = open.get(g);
            Map<ReportReason, Integer> counts = new LinkedHashMap<>();
            rs.forEach(r -> counts.merge(r.getReason(), 1, Integer::sum));
            ContentInfo info = infos.get(g);
            UserSummary author = g.type() == ReportTargetType.USER ? summaries.get(g.id())
                    : info == null || info.authorId() == null ? null : summaries.get(info.authorId());
            String title = g.type() == ReportTargetType.USER ? (author == null ? null : author.displayName())
                    : info == null ? null : info.title();
            boolean visible = g.type() == ReportTargetType.USER || (info != null && info.visible());
            QueueParent parent = info == null || info.parent() == null ? null
                    : new QueueParent(info.parent().type(), info.parent().id());
            items.add(new QueueItem(g.type(), g.id(), title, author, visible, parent, rs.size(),
                    counts.entrySet().stream().map(e -> new ReasonCount(e.getKey(), e.getValue())).toList(),
                    rs.stream().map(r -> new ReportLine(r.getId(), r.getReason(), r.getDetails(),
                            r.getReporterId() == null ? null : summaries.get(r.getReporterId()), r.getCreatedAt())).toList(),
                    g.first()));
        }
        return new CursorPage<>(items, more ? encode(page.get(page.size() - 1)) : null);
    }

    private static String encode(Group g) {
        String raw = Timestamp.from(g.first()).toInstant() + "|" + g.type().name() + "|" + g.id();
        return Base64.getUrlEncoder().withoutPadding().encodeToString(raw.getBytes(StandardCharsets.UTF_8));
    }

    private static String[] decode(String cursor) {
        try {
            String[] parts = new String(Base64.getUrlDecoder().decode(cursor), StandardCharsets.UTF_8).split("\\|", 3);
            if (parts.length == 3) {
                Instant.parse(parts[0]);
                ReportTargetType.valueOf(parts[1]);
                return parts;
            }
        } catch (RuntimeException ignored) {
            // falls through to the 400
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid cursor");
    }
}
