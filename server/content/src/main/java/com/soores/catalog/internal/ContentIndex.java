package com.soores.catalog.internal;

import com.soores.shared.content.ContentRef;
import com.soores.shared.content.ContentSnapshot;
import com.soores.shared.content.ContentType;
import java.sql.Timestamp;
import java.util.List;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

// Writes catalog's content_index, the read model behind search, filters, ranking and profile lists.
// Every write is idempotent, because events can be redelivered: an upsert replaces the row with the snapshot (unless
// the row already holds a newer one), scores and comment counts are absolute values, not increments.
// Plain SQL rather than JPA: the row is a projection, and ON CONFLICT does the "insert or update" in one statement.
@Component
public class ContentIndex {

    private final NamedParameterJdbcTemplate jdbc;

    ContentIndex(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // Comments are never indexed: they aren't searchable.
    static boolean indexed(ContentType type) {
        return type == ContentType.RESOURCE || type == ContentType.GUIDE || type == ContentType.PATH;
    }

    // Leaves the counters (votes, score, comments) alone: they come from community's own events.
    @Transactional
    public void upsert(ContentSnapshot s) {
        if (!indexed(s.ref().type())) return;
        MapSqlParameterSource p = key(s.ref())
                .addValue("title", s.title() == null ? "" : s.title())
                .addValue("description", s.description())
                .addValue("url", s.url())
                .addValue("thumbnail", s.thumbnailUrl())
                .addValue("subject", s.subjectId())
                .addValue("entry", s.entryLevel() == null ? null : s.entryLevel().name())
                .addValue("exit", s.exitLevel() == null ? null : s.exitLevel().name())
                .addValue("purpose", s.materialPurpose() == null ? null : s.materialPurpose().name())
                .addValue("languages", array(s.languageCodes()))
                .addValue("types", array(s.resourceTypes()))
                .addValue("hosts", array(s.hostNames()))
                .addValue("providers", array(s.providerNames()))
                .addValue("duration", s.durationMinutes())
                .addValue("items", s.itemCount())
                .addValue("contributor", s.contributorId())
                .addValue("visible", s.visible())
                .addValue("created", Timestamp.from(s.createdAt()))
                .addValue("updated", Timestamp.from(s.updatedAt()));
        jdbc.update("""
                INSERT INTO content_index (content_type, content_id, title, description, url, thumbnail_url, subject_id,
                    entry_level, exit_level, material_purpose, language_codes, resource_types, host_names, provider_names,
                    duration_minutes, item_count, contributor_id, visible, created_at, updated_at)
                VALUES (:type, :id, :title, :description, :url, :thumbnail, :subject, :entry, :exit, :purpose,
                    CAST(:languages AS text[]), CAST(:types AS text[]), CAST(:hosts AS text[]), CAST(:providers AS text[]),
                    :duration, :items, :contributor, :visible, :created, :updated)
                ON CONFLICT (content_type, content_id) DO UPDATE SET
                    title = EXCLUDED.title, description = EXCLUDED.description, url = EXCLUDED.url,
                    thumbnail_url = EXCLUDED.thumbnail_url, subject_id = EXCLUDED.subject_id,
                    entry_level = EXCLUDED.entry_level, exit_level = EXCLUDED.exit_level,
                    material_purpose = EXCLUDED.material_purpose, language_codes = EXCLUDED.language_codes,
                    resource_types = EXCLUDED.resource_types, host_names = EXCLUDED.host_names,
                    provider_names = EXCLUDED.provider_names, duration_minutes = EXCLUDED.duration_minutes,
                    item_count = EXCLUDED.item_count, contributor_id = EXCLUDED.contributor_id,
                    visible = EXCLUDED.visible, created_at = EXCLUDED.created_at, updated_at = EXCLUDED.updated_at
                WHERE content_index.updated_at <= EXCLUDED.updated_at -- a late, older snapshot doesn't win
                """, p);
    }

    @Transactional
    public void setVisible(ContentRef ref, boolean visible) {
        if (!indexed(ref.type())) return;
        jdbc.update("UPDATE content_index SET visible = :visible WHERE content_type = :type AND content_id = :id",
                key(ref).addValue("visible", visible));
    }

    @Transactional
    public void delete(ContentRef ref) {
        jdbc.update("DELETE FROM content_index WHERE content_type = :type AND content_id = :id", key(ref));
    }

    @Transactional
    public void setScore(ContentRef ref, int upvotes, int downvotes, double score) {
        jdbc.update("""
                UPDATE content_index SET upvotes = :up, downvotes = :down, score = :score
                WHERE content_type = :type AND content_id = :id
                """, key(ref).addValue("up", upvotes).addValue("down", downvotes).addValue("score", score));
    }

    @Transactional
    public void setCommentCount(ContentRef ref, int count) {
        jdbc.update("UPDATE content_index SET comment_count = :count WHERE content_type = :type AND content_id = :id",
                key(ref).addValue("count", count));
    }

    // Serializes the listeners of one item until the transaction ends (see ContentIndexListeners).
    @Transactional
    public void lock(ContentRef ref) {
        jdbc.query("SELECT pg_advisory_xact_lock(hashtext(:k))",
                new MapSqlParameterSource("k", "index " + ref.type() + " " + ref.id()), rs -> null);
    }

    // Rows whose owner no longer lists them (used by the rebuild).
    @Transactional
    public void deleteAllExcept(List<ContentRef> keep) {
        List<String> keys = keep.stream().map(r -> r.type().name() + ":" + r.id()).toList();
        if (keys.isEmpty()) {
            jdbc.update("DELETE FROM content_index", new MapSqlParameterSource());
            return;
        }
        jdbc.update("DELETE FROM content_index WHERE NOT (content_type || ':' || content_id = ANY(CAST(:keys AS text[])))",
                new MapSqlParameterSource("keys", array(keys)));
    }

    // The item's subject, for the content-contents stream (notify's Subscribe). Null when it has none or isn't indexed.
    public String subjectOf(ContentRef ref) {
        return jdbc.query("SELECT subject_id FROM content_index WHERE content_type = :type AND content_id = :id",
                key(ref), (rs, i) -> rs.getString(1)).stream().filter(java.util.Objects::nonNull).findFirst().orElse(null);
    }

    private static MapSqlParameterSource key(ContentRef ref) {
        return new MapSqlParameterSource("type", ref.type().name()).addValue("id", ref.id());
    }

    private static String[] array(List<String> values) {
        return values == null ? new String[0] : values.stream().filter(v -> v != null && !v.isBlank()).distinct()
                .toArray(String[]::new);
    }
}
