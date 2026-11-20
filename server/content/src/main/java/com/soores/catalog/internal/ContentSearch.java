package com.soores.catalog.internal;

import com.soores.shared.content.EntryLevel;
import com.soores.shared.content.ExitLevel;
import com.soores.shared.content.MaterialPurpose;
import java.nio.charset.StandardCharsets;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

// GET /contents on content_index (FR-BRS-03..07): text search, every filter, every sort, keyset pagination.
// One endpoint serves Explore, search, the ranking page and profile lists. Only visible rows are ever returned.
@Component
class ContentSearch {

    enum CardType { resource, guide, path }
    enum Sort { relevance, newest, score, longest, shortest }
    enum Period { week, month, all }

    record Query(String q, List<CardType> types, String subjectId, EntryLevel entryLevel, ExitLevel exitLevel,
                 List<String> languages, List<String> resourceTypes, List<String> hosts, List<String> providers,
                 MaterialPurpose purpose, Integer durationMin, Integer durationMax, String contributorId, Sort sort,
                 Period period, String cursor, int limit) {}

    record Row(String type, String id, String title, String url, String thumbnailUrl, String subjectId,
               String subjectName, String entryLevel, String exitLevel, List<String> resourceTypes,
               List<String> hosts, List<String> languages, Integer durationMinutes, Integer itemCount, int upvotes,
               int downvotes, int commentCount, String contributorId, Instant createdAt, String sortValue) {}

    record Page(List<Row> rows, String nextCursor) {}

    static final int MAX_PAGE_SIZE = 50;

    private final NamedParameterJdbcTemplate jdbc;

    ContentSearch(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    Page search(Query query) {
        int size = Math.min(Math.max(query.limit(), 1), MAX_PAGE_SIZE);
        String tsQuery = tsQuery(query.q());
        // relevance needs a query: without one the default (and the fallback) is newest
        Sort sort = query.sort() == null || (query.sort() == Sort.relevance && tsQuery == null)
                ? (tsQuery == null ? Sort.newest : Sort.relevance)
                : query.sort();

        MapSqlParameterSource p = new MapSqlParameterSource();
        List<String> where = new ArrayList<>(List.of("ci.visible"));
        if (tsQuery != null) {
            where.add("ci.search @@ to_tsquery('simple', soores_unaccent(lower(:tsq)))");
            p.addValue("tsq", tsQuery);
        }
        if (query.types() != null && !query.types().isEmpty()) {
            where.add("ci.content_type IN (:types)");
            p.addValue("types", query.types().stream().map(t -> t.name().toUpperCase(Locale.ROOT)).toList());
        }
        eq(where, p, "ci.subject_id", "subject", query.subjectId());
        eq(where, p, "ci.entry_level", "entry", query.entryLevel() == null ? null : query.entryLevel().name());
        eq(where, p, "ci.exit_level", "exit", query.exitLevel() == null ? null : query.exitLevel().name());
        eq(where, p, "ci.material_purpose", "purpose", query.purpose() == null ? null : query.purpose().name());
        eq(where, p, "ci.contributor_id", "contributor", query.contributorId());
        overlaps(where, p, "ci.language_codes", "languages", lower(query.languages()));
        overlaps(where, p, "ci.resource_types", "rtypes", lower(query.resourceTypes()));
        overlaps(where, p, "ci.host_names", "hosts", lower(query.hosts()));
        overlaps(where, p, "ci.provider_names", "providers", query.providers());
        if (query.durationMin() != null) {
            where.add("ci.duration_minutes >= :dmin");
            p.addValue("dmin", query.durationMin());
        }
        if (query.durationMax() != null) {
            where.add("ci.duration_minutes <= :dmax");
            p.addValue("dmax", query.durationMax());
        }
        if (query.period() == Period.week || query.period() == Period.month) {
            where.add("ci.created_at >= :since");
            p.addValue("since", Timestamp.from(Instant.now().minus(Duration.ofDays(query.period() == Period.week ? 7 : 30))));
        }

        // The sort key and its type in SQL; the cursor carries the last row's key and id.
        String key = switch (sort) {
            case relevance -> "ts_rank(ci.search, to_tsquery('simple', soores_unaccent(lower(:tsq))))";
            case newest -> "ci.created_at";
            case score -> "ci.score";
            case longest -> "COALESCE(ci.duration_minutes, -1)";
            case shortest -> "COALESCE(ci.duration_minutes, 2147483647)"; // unknown durations last
        };
        String keyType = switch (sort) {
            case relevance -> "real";
            case newest -> "timestamptz";
            case score -> "double precision";
            case longest, shortest -> "integer";
        };
        boolean ascending = sort == Sort.shortest;
        if (query.cursor() != null && !query.cursor().isBlank()) {
            String[] cursor = decode(query.cursor(), sort);
            where.add("(%s, ci.content_id) %s (CAST(:ckey AS %s), :cid)".formatted(key, ascending ? ">" : "<", keyType));
            p.addValue("ckey", cursor[0]).addValue("cid", cursor[1]);
        }
        String direction = ascending ? "ASC" : "DESC";
        String sql = """
                SELECT ci.*, s.subject_name, CAST(%s AS text) AS sort_value
                FROM content_index ci LEFT JOIN subjects s ON s.subject_id = ci.subject_id
                WHERE %s
                ORDER BY %s %s, ci.content_id %s
                LIMIT :limit
                """.formatted(key, String.join(" AND ", where), key, direction, direction);
        p.addValue("limit", size + 1); // +1 to see if more exist

        List<Row> rows = jdbc.query(sql, p, (rs, n) -> row(rs));
        boolean more = rows.size() > size;
        List<Row> page = more ? rows.subList(0, size) : rows;
        String next = more ? encode(sort, page.get(page.size() - 1)) : null;
        return new Page(page, next);
    }

    // Each word becomes a prefix ("algeb" finds "Algèbre"), all words required. Only letters and digits are kept, so the
    // user's text can't inject tsquery operators.
    static String tsQuery(String q) {
        if (q == null || q.isBlank()) return null;
        List<String> words = Arrays.stream(q.toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{N}]+"))
                .filter(w -> !w.isEmpty())
                .map(w -> w + ":*")
                .toList();
        return words.isEmpty() ? null : String.join(" & ", words);
    }

    private static void eq(List<String> where, MapSqlParameterSource p, String column, String name, String value) {
        if (value != null && !value.isBlank()) {
            where.add(column + " = :" + name);
            p.addValue(name, value.trim());
        }
    }

    private static void overlaps(List<String> where, MapSqlParameterSource p, String column, String name,
                                 List<String> values) {
        if (values != null && !values.isEmpty()) {
            where.add(column + " && CAST(:" + name + " AS text[])");
            p.addValue(name, values.toArray(String[]::new));
        }
    }

    private static List<String> lower(List<String> values) {
        return values == null ? null : values.stream().map(v -> v.trim().toLowerCase(Locale.ROOT)).toList();
    }

    // Opaque to the client: base64 of "sort|key|id". A cursor from another sort, or garbage, is a 400.
    private static String encode(Sort sort, Row last) {
        String raw = sort.name() + "|" + last.sortValue() + "|" + last.id();
        return Base64.getUrlEncoder().withoutPadding().encodeToString(raw.getBytes(StandardCharsets.UTF_8));
    }

    private static String[] decode(String cursor, Sort sort) {
        try {
            String[] parts = new String(Base64.getUrlDecoder().decode(cursor), StandardCharsets.UTF_8).split("\\|", 3);
            if (parts.length == 3 && parts[0].equals(sort.name()) && parts[2].matches("[0-9A-Z]{26}")) {
                return new String[] {parts[1], parts[2]};
            }
        } catch (IllegalArgumentException ignored) {
            // falls through to the 400 below
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid cursor");
    }

    private static Row row(ResultSet rs) throws SQLException {
        return new Row(rs.getString("content_type").toLowerCase(Locale.ROOT), rs.getString("content_id"),
                rs.getString("title"), rs.getString("url"), rs.getString("thumbnail_url"), rs.getString("subject_id"),
                rs.getString("subject_name"), rs.getString("entry_level"), rs.getString("exit_level"),
                strings(rs, "resource_types"), strings(rs, "host_names"), strings(rs, "language_codes"),
                (Integer) rs.getObject("duration_minutes"), (Integer) rs.getObject("item_count"), rs.getInt("upvotes"),
                rs.getInt("downvotes"), rs.getInt("comment_count"), rs.getString("contributor_id"),
                rs.getTimestamp("created_at").toInstant(), rs.getString("sort_value"));
    }

    private static List<String> strings(ResultSet rs, String column) throws SQLException {
        java.sql.Array array = rs.getArray(column);
        return array == null ? List.of() : List.of((String[]) array.getArray());
    }
}
