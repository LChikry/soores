package com.soores.community.internal;

import com.soores.community.CommentCountChanged;
import com.soores.community.ScoreChanged;
import com.soores.shared.content.ContentRef;
import com.soores.shared.content.ContentType;
import io.microhooks.common.Event;
import io.microhooks.source.EventProducer;
import java.util.ArrayList;
import java.util.List;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// content_scores: each item's up/down counts, score and visible comment count. Always recomputed from the votes and
// comments tables, never incremented, so an event delivered twice (an outbox retry) can't make a count drift.
// Every new count goes out on the community-scores stream for content's search index (Microhooks custom events).
@Service
public class ScoreService {
    private static final double Z = 1.96; // 95% confidence

    private final NamedParameterJdbcTemplate jdbc;
    private final EventProducer microhooks;

    ScoreService(NamedParameterJdbcTemplate jdbc, EventProducer microhooks) {
        this.jdbc = jdbc;
        this.microhooks = microhooks;
    }

    // Wilson lower bound of up / (up + down): 5 up and 0 down ranks below 480 up and 20 down. 0 without votes.
    static double wilson(int up, int down) {
        int n = up + down;
        if (n == 0) return 0;
        double p = (double) up / n;
        return (p + Z * Z / (2 * n) - Z * Math.sqrt((p * (1 - p) + Z * Z / (4.0 * n)) / n)) / (1 + Z * Z / n);
    }

    // After every vote change, in its own transaction once the vote is committed (FR-SYS-04).
    @ApplicationModuleListener
    void on(VoteChanged event) {
        announceVotes(recomputeVotes(event.ref()));
    }

    // Called inside the comment's own transaction, so the count and the event commit with the comment.
    @Transactional
    void commentsChanged(ContentRef ref) {
        lock(ref);
        int count = countComments(ref);
        jdbc.update("""
                INSERT INTO content_scores (target_type, target_id, comment_count) VALUES (:type, :id, :count)
                ON CONFLICT (target_type, target_id) DO UPDATE SET comment_count = EXCLUDED.comment_count
                """, key(ref).addValue("count", count));
        publish(ref, "COMMENTS", new CommentCountChanged(ref, count));
    }

    @Transactional(readOnly = true)
    Score current(ContentRef ref) {
        List<Score> found = jdbc.query(
                "SELECT * FROM content_scores WHERE target_type = :type AND target_id = :id", key(ref),
                (rs, n) -> new Score(ref, rs.getInt("upvotes"), rs.getInt("downvotes"), rs.getDouble("score"),
                        rs.getInt("comment_count")));
        return found.isEmpty() ? new Score(ref, 0, 0, 0, 0) : found.get(0);
    }

    // Dev only (soores.replay-on-startup): the seed inserts votes and comments with SQL, so every item's counts are
    // recomputed and announced once.
    @Transactional
    void announceAll() {
        for (Score s : recomputeAll()) {
            announceVotes(s);
            publish(s.ref(), "COMMENTS", new CommentCountChanged(s.ref(), s.commentCount()));
        }
    }

    private List<Score> recomputeAll() {
        List<ContentRef> refs = jdbc.query("""
                SELECT target_type, target_id FROM votes
                UNION SELECT target_type, target_id FROM comments
                UNION SELECT target_type, target_id FROM content_scores
                """, new MapSqlParameterSource(),
                (rs, n) -> new ContentRef(ContentType.valueOf(rs.getString(1)), rs.getString(2)));
        List<Score> all = new ArrayList<>();
        for (ContentRef ref : refs) {
            recomputeVotes(ref);
            int count = countComments(ref);
            jdbc.update("UPDATE content_scores SET comment_count = :count WHERE target_type = :type AND target_id = :id",
                    key(ref).addValue("count", count));
            all.add(current(ref));
        }
        return all;
    }

    private Score recomputeVotes(ContentRef ref) {
        lock(ref); // two listeners for the same item can't interleave their read and write
        int[] counts = jdbc.queryForObject("""
                SELECT COUNT(*) FILTER (WHERE value = 'UP'), COUNT(*) FILTER (WHERE value = 'DOWN')
                FROM votes WHERE target_type = :type AND target_id = :id
                """, key(ref), (rs, n) -> new int[] {rs.getInt(1), rs.getInt(2)});
        double score = wilson(counts[0], counts[1]);
        jdbc.update("""
                INSERT INTO content_scores (target_type, target_id, upvotes, downvotes, score)
                VALUES (:type, :id, :up, :down, :score)
                ON CONFLICT (target_type, target_id) DO UPDATE
                SET upvotes = EXCLUDED.upvotes, downvotes = EXCLUDED.downvotes, score = EXCLUDED.score
                """, key(ref).addValue("up", counts[0]).addValue("down", counts[1]).addValue("score", score));
        return new Score(ref, counts[0], counts[1], score, 0);
    }

    private void announceVotes(Score s) {
        publish(s.ref(), "SCORE", new ScoreChanged(s.ref(), s.upvotes(), s.downvotes(), s.score()));
    }

    // Keyed by the item's id, so one item's counts arrive in order.
    private void publish(ContentRef ref, String label, Object counts) {
        microhooks.publish(ref.id(), new Event<>(counts, label), "scores");
    }

    // Visible comments and replies.
    private int countComments(ContentRef ref) {
        Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM comments WHERE target_type = :type AND target_id = :id AND status = 'VISIBLE'",
                key(ref), Integer.class);
        return count == null ? 0 : count;
    }

    private void lock(ContentRef ref) {
        jdbc.query("SELECT pg_advisory_xact_lock(hashtext(:k))",
                new MapSqlParameterSource("k", "score " + ref.type() + " " + ref.id()), rs -> null);
    }

    private static MapSqlParameterSource key(ContentRef ref) {
        return new MapSqlParameterSource("type", ref.type().name()).addValue("id", ref.id());
    }
}
