package com.soores.community;

import com.soores.community.internal.ScoreService;
import com.soores.shared.content.ContentRef;
import java.util.List;
import org.springframework.stereotype.Service;

// Lets catalog read an item's current counts, and rebuild content_index: recomputes every item's counts and score from the votes and comments tables
// (the dev seed inserts them with SQL, which publishes no events) and returns them.
@Service
public class ScoreDirectory {
    public record Score(ContentRef ref, int upvotes, int downvotes, double score, int commentCount) {}

    private final ScoreService scores;

    public ScoreDirectory(ScoreService scores) {
        this.scores = scores;
    }

    public List<Score> recomputeAll() {
        return scores.recomputeAll();
    }

    // The item's counts and score as they are now (catalog re-reads them, so out-of-order events can't leave old ones).
    public Score current(ContentRef ref) {
        return scores.current(ref);
    }
}
