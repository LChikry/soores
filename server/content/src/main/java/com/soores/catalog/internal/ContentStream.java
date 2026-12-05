package com.soores.catalog.internal;

import com.soores.shared.content.ContentDeleted;
import com.soores.shared.content.ContentProvider;
import com.soores.shared.content.ContentRef;
import com.soores.shared.content.ContentType;
import com.soores.shared.content.ContentUpserted;
import com.soores.shared.content.ContentVisibilityChanged;
import io.microhooks.common.Event;
import io.microhooks.source.EventProducer;
import java.util.List;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

// Feeds the content-contents stream: community keeps a copy of every resource, guide and path to check votes and
// comments without calling content; notify, to tell a subject's subscribers about new items. Each event is the item as its owner sees it now, with Microhooks' record labels,
// so community's copy is a plain @Sink. Like the index listeners, it runs after the owner's transaction commits and
// Modulith retries it if it fails.
@Component
class ContentStream {

    // What community needs about an item: whether it may be voted on or commented, and by whom it was written.
    // subjectId: for notify (Subscribe); community's copy ignores it.
    record ContentCard(String id, ContentType type, String title, String authorId, boolean visible, String subjectId) {}

    private final List<ContentProvider> providers;
    private final EventProducer microhooks;
    private final ContentIndex index;

    ContentStream(List<ContentProvider> providers, EventProducer microhooks, ContentIndex index) {
        this.providers = providers;
        this.microhooks = microhooks;
        this.index = index;
    }

    // The snapshot has the subject: the index may not have it yet (its listener runs alongside this one).
    @ApplicationModuleListener
    void on(ContentUpserted event) {
        announce(event.snapshot().ref(), event.snapshot().subjectId());
    }

    @ApplicationModuleListener
    void on(ContentVisibilityChanged event) {
        announce(event.ref());
    }

    @ApplicationModuleListener
    void on(ContentDeleted event) {
        announce(event.ref());
    }

    void announce(ContentRef ref) {
        if (!ContentIndex.indexed(ref.type())) return;
        announce(ref, index.subjectOf(ref));
    }

    private void announce(ContentRef ref, String subjectId) {
        if (!ContentIndex.indexed(ref.type())) return;
        Event<Object> event = ContentProvider.forType(providers, ref.type()).find(ref.id())
                .map(i -> new Event<Object>(new ContentCard(ref.id(), ref.type(), i.title(), i.authorId(), i.visible(),
                        subjectId), Event.RECORD_UPDATED))
                .orElseGet(() -> new Event<>(null, Event.RECORD_DELETED));
        microhooks.publish(ref.id(), event, "contents");
    }
}
