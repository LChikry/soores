package com.soores.community.internal;

import io.microhooks.internal.SourceListener;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

// Dev only (soores.replay-on-startup): the seed inserts votes and comments with SQL, which Microhooks doesn't see. At
// startup every comment goes once through Microhooks' own update hook, and every item's counts are announced.
@Component
@ConditionalOnProperty("soores.replay-on-startup")
class CommunityReplay implements ApplicationRunner {

    private final CommentRepository comments;
    private final ScoreService scores;

    CommunityReplay(CommentRepository comments, ScoreService scores) {
        this.comments = comments;
        this.scores = scores;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        SourceListener microhooks = new SourceListener();
        for (Comment comment : comments.findAll()) {
            microhooks.onPostUpdate(comment);
        }
        scores.announceAll();
    }
}
