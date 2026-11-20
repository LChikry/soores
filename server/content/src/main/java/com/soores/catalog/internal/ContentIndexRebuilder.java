package com.soores.catalog.internal;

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

// Rebuilds content_index from the owners (ContentProvider.snapshots) and announces every item on the content-contents
// stream. Handy after seeding (the dev seed inserts rows with SQL, which publishes no events). Votes and comment counts
// stay as they are: community announces them (and replays them all in dev). soores.content-index.rebuild-on-startup
// turns it on at startup (the dev profile does), before Microhooks starts consuming.
@Component
public class ContentIndexRebuilder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(ContentIndexRebuilder.class);

    private final List<ContentProvider> providers;
    private final ContentIndex index;
    private final ContentStream stream;
    private final boolean onStartup;

    ContentIndexRebuilder(List<ContentProvider> providers, ContentIndex index, ContentStream stream,
                          @Value("${soores.content-index.rebuild-on-startup:false}") boolean onStartup) {
        this.providers = providers;
        this.index = index;
        this.stream = stream;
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
        refs.forEach(stream::announce);
        return refs.size();
    }
}
