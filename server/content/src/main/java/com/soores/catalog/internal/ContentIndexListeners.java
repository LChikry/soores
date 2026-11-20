package com.soores.catalog.internal;

import com.soores.shared.content.ContentDeleted;
import com.soores.shared.content.ContentProvider;
import com.soores.shared.content.ContentRef;
import com.soores.shared.content.ContentUpserted;
import com.soores.shared.content.ContentVisibilityChanged;
import java.util.List;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

// Keeps content_index in step with the owning modules. Each listener runs after the owner's transaction commits, in
// its own transaction, and Modulith's event_publication table retries it if it fails: new content shows up in search
// within seconds. Votes and comment counts come from the community service instead (CommunityScores).
// Listeners run in parallel, so two events about one item may be handled in either order. Snapshots carry their
// updated_at (an older one never overwrites a newer one). For visibility, the listener locks the item and re-reads the
// current value from its owner instead of trusting the event: whichever runs last writes the latest value.
@Component
class ContentIndexListeners {

    private final ContentIndex index;
    private final List<ContentProvider> providers;

    ContentIndexListeners(ContentIndex index, List<ContentProvider> providers) {
        this.index = index;
        this.providers = providers;
    }

    @ApplicationModuleListener
    void on(ContentUpserted event) {
        index.upsert(event.snapshot());
    }

    @ApplicationModuleListener
    void on(ContentVisibilityChanged event) {
        ContentRef ref = event.ref();
        if (!ContentIndex.indexed(ref.type())) return;
        index.lock(ref);
        boolean visible = ContentProvider.forType(providers, ref.type()).find(ref.id())
                .map(info -> info.visible()).orElse(false);
        index.setVisible(ref, visible);
    }

    @ApplicationModuleListener
    void on(ContentDeleted event) {
        index.delete(event.ref());
    }
}
