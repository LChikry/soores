package com.soores.moderation.internal;

import com.soores.shared.Ulid;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

// moderation_actions: the append-only audit log of every moderator and administrator action (FR-SYS-09, NFR-SEC-11).
// Each row's hash = sha256(prev_hash | action_id | created_at | actor | action | target_type | target_id | reason |
// payload), so editing or deleting a row breaks every hash after it, which verify() detects.
// Written in the action's own transaction: the action and its record commit (or fail) together.
@Component
public class AuditLog {
    static final String GENESIS = "0".repeat(64);
    private static final JsonMapper JSON = JsonMapper.builder().build();

    public record Entry(long seq, String actionId, String actorId, String action, String targetType, String targetId,
                        String reason, Map<String, Object> payload, Instant createdAt) {}

    public record Verification(boolean ok, long checked, Long firstBrokenSeq) {}

    private final NamedParameterJdbcTemplate jdbc;

    AuditLog(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // Returns the new action's id (reports point at it).
    @Transactional(propagation = Propagation.MANDATORY)
    String append(String actorId, ModerationActionType action, String targetType, String targetId, String reason,
                  Map<String, Object> payload) {
        // One writer at a time, until this transaction ends: two actions can't both chain onto the same row.
        jdbc.query("SELECT pg_advisory_xact_lock(hashtext('moderation_actions'))", new MapSqlParameterSource(), rs -> null);
        List<String> last = jdbc.query("SELECT hash FROM moderation_actions ORDER BY seq DESC LIMIT 1",
                new MapSqlParameterSource(), (rs, n) -> rs.getString(1));
        String prev = last.isEmpty() ? GENESIS : last.get(0);
        String id = Ulid.next();
        Instant at = Instant.now().truncatedTo(ChronoUnit.MICROS); // all PostgreSQL keeps, so verify sees the same
        String details = canonical(payload);
        String hash = hash(prev, id, at, actorId, action.name(), targetType, targetId, reason, details);
        jdbc.update("""
                INSERT INTO moderation_actions (action_id, actor_id, action, target_type, target_id, reason, payload,
                    created_at, prev_hash, hash)
                VALUES (:id, :actor, :action, :type, :target, :reason, CAST(:payload AS jsonb), :at, :prev, :hash)
                """, new MapSqlParameterSource("id", id).addValue("actor", actorId).addValue("action", action.name())
                .addValue("type", targetType).addValue("target", targetId).addValue("reason", reason)
                .addValue("payload", details).addValue("at", Timestamp.from(at)).addValue("prev", prev)
                .addValue("hash", hash));
        return id;
    }

    // Newest first; cursor = the last seq seen.
    @Transactional(readOnly = true)
    public List<Entry> page(Long beforeSeq, int limit) {
        return jdbc.query("""
                SELECT * FROM moderation_actions WHERE seq < :before ORDER BY seq DESC LIMIT :limit
                """, new MapSqlParameterSource("before", beforeSeq == null ? Long.MAX_VALUE : beforeSeq)
                .addValue("limit", limit), (rs, n) -> new Entry(rs.getLong("seq"), rs.getString("action_id"),
                rs.getString("actor_id"), rs.getString("action"), rs.getString("target_type"),
                rs.getString("target_id"), rs.getString("reason"), parse(rs.getString("payload")),
                rs.getTimestamp("created_at").toInstant()));
    }

    // Walks the whole chain in order. The first row whose prev_hash or hash doesn't match is where it was tampered with.
    @Transactional(readOnly = true)
    public Verification verify() {
        long[] checked = {0};
        Long[] broken = {null};
        String[] prev = {GENESIS};
        jdbc.query("SELECT * FROM moderation_actions ORDER BY seq", new MapSqlParameterSource(), rs -> {
            if (broken[0] != null) return;
            checked[0]++;
            String expected = hash(prev[0], rs.getString("action_id"), rs.getTimestamp("created_at").toInstant(),
                    rs.getString("actor_id"), rs.getString("action"), rs.getString("target_type"),
                    rs.getString("target_id"), rs.getString("reason"), canonical(parse(rs.getString("payload"))));
            if (!prev[0].equals(rs.getString("prev_hash")) || !expected.equals(rs.getString("hash"))) {
                broken[0] = rs.getLong("seq");
            }
            prev[0] = rs.getString("hash");
        });
        return new Verification(broken[0] == null, checked[0], broken[0]);
    }

    static String hash(String prev, String id, Instant at, String actor, String action, String targetType,
                       String targetId, String reason, String details) {
        String text = String.join("|", prev, id, at.truncatedTo(ChronoUnit.MICROS).toString(), actor == null ? "" : actor,
                action, targetType, targetId, reason, details);
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e); // every Java has SHA-256
        }
    }

    // jsonb reorders keys and spacing, so the hashed text is rebuilt from the parsed value with sorted keys.
    static String canonical(Map<String, ?> payload) {
        return JSON.writeValueAsString(sorted(payload == null ? Map.of() : payload));
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> parse(String json) {
        return json == null ? Map.of() : JSON.readValue(json, Map.class);
    }

    private static Object sorted(Object value) {
        if (value instanceof Map<?, ?> map) {
            Map<String, Object> out = new TreeMap<>();
            map.forEach((k, v) -> out.put(String.valueOf(k), sorted(v)));
            return out;
        }
        if (value instanceof List<?> list) {
            return list.stream().map(AuditLog::sorted).toList();
        }
        return value;
    }
}
