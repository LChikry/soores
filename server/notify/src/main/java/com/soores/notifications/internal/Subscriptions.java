package com.soores.notifications.internal;

import com.soores.shared.ApiException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

// Who subscribed to which subject. A subject id notify has never heard of is accepted: subjects live in content, and an
// unknown one simply never gets new items.
@Component
class Subscriptions {

    private final NamedParameterJdbcTemplate jdbc;
    private final int maxPerUser;

    Subscriptions(NamedParameterJdbcTemplate jdbc,
                  @Value("${soores.notify.max-subscriptions-per-user:200}") int maxPerUser) {
        this.jdbc = jdbc;
        this.maxPerUser = maxPerUser;
    }

    List<String> of(String userId) {
        return jdbc.queryForList("""
                SELECT subject_id FROM subject_subscriptions WHERE user_id = :user ORDER BY created_at""",
                Map.of("user", userId), String.class);
    }

    @Transactional
    void add(String userId, String subjectId) {
        Map<String, Object> p = Map.of("user", userId, "subject", subjectId, "now", Timestamp.from(Instant.now()));
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM subject_subscriptions WHERE user_id = :user", p,
                Integer.class);
        if (count != null && count >= maxPerUser) {
            throw new ApiException(HttpStatus.CONFLICT, "limit_reached",
                    "You can subscribe to " + maxPerUser + " subjects at most");
        }
        jdbc.update("""
                INSERT INTO subject_subscriptions (user_id, subject_id, created_at) VALUES (:user, :subject, :now)
                ON CONFLICT DO NOTHING""", p);
    }

    void remove(String userId, String subjectId) {
        jdbc.update("DELETE FROM subject_subscriptions WHERE user_id = :user AND subject_id = :subject",
                Map.of("user", userId, "subject", subjectId));
    }

    List<String> subscribersOf(String subjectId) {
        return jdbc.queryForList("SELECT user_id FROM subject_subscriptions WHERE subject_id = :subject",
                Map.of("subject", subjectId), String.class);
    }
}
