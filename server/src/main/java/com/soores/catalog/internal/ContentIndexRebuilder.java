package com.soores.catalog.internal;

import com.soores.community.ScoreDirectory;
import com.soores.shared.content.ContentProvider;
import com.soores.shared.content.ContentRef;
import com.soores.shared.content.ContentSnapshot;
import java.util.ArrayList;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

// Rebuilds content_index from the owners (ContentProvider.snapshots) and community's scores. Handy after seeding (the
// dev seed inserts rows with SQL, which publishes no events), in tests, and for the next milestone's search service.
// soores.content-index.rebuild-on-startup turns it on at startup (the dev profile does).
@Component
public class ContentIndexRebuilder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(ContentIndexRebuilder.class);

    private final List<ContentProvider> providers;
    private final ScoreDirectory scores;
    private final ContentIndex index;
    private final boolean onStartup;

    ContentIndexRebuilder(List<ContentProvider> providers, ScoreDirectory scores, ContentIndex index,
                          @Value("${soores.content-index.rebuild-on-startup:false}") boolean onStartup) {
        this.providers = providers;
        this.scores = scores;
        this.index = index;
        this.onStartup = onStartup;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (onStartup) {
            log.info("Rebuilt content_index: {} items", rebuild());
        }
    }

    @Transactional
    public int rebuild() {
        List<ContentRef> refs = new ArrayList<>();
        for (ContentProvider provider : providers) {
            for (ContentSnapshot snapshot : provider.snapshots()) {
                index.upsert(snapshot);
                refs.add(snapshot.ref());
            }
        }
        index.deleteAllExcept(refs);
        for (ScoreDirectory.Score s : scores.recomputeAll()) {
            index.setScore(s.ref(), s.upvotes(), s.downvotes(), s.score());
            index.setCommentCount(s.ref(), s.commentCount());
        }
        return refs.size();
    }
}
