package com.soores.notifications.internal;

import io.microhooks.common.Event;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

// notify's copies of content and comments (from content-contents and community-comments), written by the custom sinks
// so each one can tell what an event changed. Plain SQL: the rows are projections. Events arrive on one consumer thread.
@Component
class Views {

    record ContentRow(String type, String title, String authorId) {}

    record CommentRow(String authorId, String targetType, String targetId) {}

    private final NamedParameterJdbcTemplate jdbc;

    Views(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // An event newer than this service's first start: only those push. A new consumer group reads every stream from
    // the beginning, and history must fill the copies without notifying anyone.
    boolean isNew(Event<?> event) {
        Instant installedAt = jdbc.queryForObject("SELECT installed_at FROM notify_state WHERE id = 1", Map.of(),
                Timestamp.class).toInstant();
        return event.getTimestamp() > installedAt.toEpochMilli();
    }

    // Copies the item. True when this event announces it: the first time it is seen visible.
    @Transactional
    boolean upsertContent(String id, String type, String title, String authorId, String subjectId, boolean visible) {
        List<Boolean> announced = jdbc.queryForList(
                "SELECT announced FROM content_views WHERE content_id = :id FOR UPDATE", Map.of("id", id), Boolean.class);
        boolean wasAnnounced = !announced.isEmpty() && announced.getFirst();
        Map<String, Object> p = new HashMap<>();
        p.put("id", id);
        p.put("type", type);
        p.put("title", title == null ? "" : title);
        p.put("author", authorId);
        p.put("subject", subjectId);
        p.put("visible", visible);
        p.put("announced", wasAnnounced || visible);
        jdbc.update("""
                INSERT INTO content_views (content_id, type, title, author_id, subject_id, visible, announced)
                VALUES (:id, :type, :title, :author, :subject, :visible, :announced)
                ON CONFLICT (content_id) DO UPDATE SET type = EXCLUDED.type, title = EXCLUDED.title,
                    author_id = EXCLUDED.author_id, subject_id = EXCLUDED.subject_id, visible = EXCLUDED.visible,
                    announced = EXCLUDED.announced""", p);
        return visible && !wasAnnounced;
    }

    void deleteContent(String id) {
        jdbc.update("DELETE FROM content_views WHERE content_id = :id", Map.of("id", id));
    }

    Optional<ContentRow> content(String id) {
        return jdbc.query("SELECT type, title, author_id FROM content_views WHERE content_id = :id", Map.of("id", id),
                (rs, i) -> new ContentRow(rs.getString("type"), rs.getString("title"), rs.getString("author_id")))
                .stream().findFirst();
    }

    // True the first time this comment is seen.
    boolean rememberComment(String id, String authorId, String targetType, String targetId) {
        Map<String, Object> p = new HashMap<>();
        p.put("id", id);
        p.put("author", authorId);
        p.put("type", targetType);
        p.put("target", targetId);
        return jdbc.update("""
                INSERT INTO comment_views (comment_id, author_id, target_type, target_id)
                VALUES (:id, :author, :type, :target) ON CONFLICT (comment_id) DO NOTHING""", p) == 1;
    }

    Optional<CommentRow> comment(String id) {
        return jdbc.query("SELECT author_id, target_type, target_id FROM comment_views WHERE comment_id = :id",
                Map.of("id", id), (rs, i) -> new CommentRow(rs.getString("author_id"), rs.getString("target_type"),
                        rs.getString("target_id"))).stream().findFirst();
    }

    void deleteComment(String id) {
        jdbc.update("DELETE FROM comment_views WHERE comment_id = :id", Map.of("id", id));
    }
}
