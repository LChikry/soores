package com.soores.notifications.internal;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

// The browsers that accept pushes, by their Firebase registration token.
@Component
class DeviceStore {

    record Device(String token, String locale) {}

    private final NamedParameterJdbcTemplate jdbc;
    private final int maxPerUser;

    DeviceStore(NamedParameterJdbcTemplate jdbc, @Value("${soores.notify.max-devices-per-user:10}") int maxPerUser) {
        this.jdbc = jdbc;
        this.maxPerUser = maxPerUser;
    }

    // Turning notifications on, or the same browser coming back (its token can change): the token belongs to whoever
    // is signed in on it now. Past maxPerUser, the browsers seen longest ago are forgotten.
    @Transactional
    void register(String token, String userId, String locale) {
        Map<String, Object> p = Map.of("token", token, "user", userId, "locale", locale,
                "now", Timestamp.from(Instant.now()), "max", maxPerUser);
        jdbc.update("""
                INSERT INTO push_devices (token, user_id, locale, created_at, last_seen_at)
                VALUES (:token, :user, :locale, :now, :now)
                ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id, locale = EXCLUDED.locale,
                    last_seen_at = EXCLUDED.last_seen_at""", p);
        jdbc.update("""
                DELETE FROM push_devices WHERE user_id = :user AND token NOT IN (
                    SELECT token FROM push_devices WHERE user_id = :user ORDER BY last_seen_at DESC LIMIT :max)""", p);
    }

    // Only the signed-in owner turns a browser off.
    void remove(String token, String userId) {
        jdbc.update("DELETE FROM push_devices WHERE token = :token AND user_id = :user",
                Map.of("token", token, "user", userId));
    }

    // Firebase said the token is dead.
    void forget(String token) {
        jdbc.update("DELETE FROM push_devices WHERE token = :token", Map.of("token", token));
    }

    List<Device> of(Collection<String> userIds) {
        if (userIds.isEmpty()) return List.of();
        return jdbc.query("SELECT token, locale FROM push_devices WHERE user_id IN (:users)", Map.of("users", userIds),
                (rs, i) -> new Device(rs.getString("token"), rs.getString("locale")));
    }
}
