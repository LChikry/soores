package com.soores.curation.internal;

import com.soores.shared.content.ContentDeleted;
import com.soores.shared.content.ContentRef;
import com.soores.shared.content.ContentSnapshot;
import com.soores.shared.content.ContentType;
import com.soores.shared.content.ContentUpserted;
import com.soores.shared.content.ContentVisibilityChanged;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

// What curation tells the other modules (release_2.md): ContentUpserted with the aggregates on publish and on every
// edit of a published guide or path, ContentVisibilityChanged on remove/restore, ContentDeleted on delete.
// It also keeps guides and paths in step with what they show: a resource removed or restored elsewhere changes their
// aggregates (and hides a guide whose main resource is gone), a guide that changes changes the paths that include it.
@Component
class CurationEvents {
    private static final Set<CurationStatus> LISTED = Set.of(CurationStatus.PUBLISHED, CurationStatus.REMOVED);

    private final ApplicationEventPublisher events;
    private final CurationViews views;
    private final GuideRepository guides;
    private final PathRepository paths;

    CurationEvents(ApplicationEventPublisher events, CurationViews views, GuideRepository guides, PathRepository paths) {
        this.events = events;
        this.views = views;
        this.guides = guides;
        this.paths = paths;
    }

    void upserted(Guide g) {
        ContentSnapshot snapshot = views.snapshot(g);
        events.publishEvent(new ContentUpserted(snapshot));
        refreshPathsUsing(List.of(g.getId()));
    }

    void upserted(Path p) {
        events.publishEvent(new ContentUpserted(views.snapshot(p)));
    }

    void visibilityChanged(Guide g) {
        ContentSnapshot snapshot = views.snapshot(g);
        events.publishEvent(new ContentUpserted(snapshot));
        events.publishEvent(new ContentVisibilityChanged(snapshot.ref(), snapshot.visible()));
        refreshPathsUsing(List.of(g.getId()));
    }

    void visibilityChanged(Path p) {
        ContentSnapshot snapshot = views.snapshot(p);
        events.publishEvent(new ContentUpserted(snapshot));
        events.publishEvent(new ContentVisibilityChanged(snapshot.ref(), snapshot.visible()));
    }

    void deleted(Guide g) {
        events.publishEvent(new ContentDeleted(new ContentRef(ContentType.GUIDE, g.getId())));
        refreshPathsUsing(List.of(g.getId()));
    }

    void deleted(Path p) {
        events.publishEvent(new ContentDeleted(new ContentRef(ContentType.PATH, p.getId())));
    }

    // A resource was removed or restored by a moderator: re-publish what shows it. A guide whose main resource went
    // away becomes invisible in search (and reappears once the resource is restored or the author swaps it).
    @ApplicationModuleListener
    void on(ContentVisibilityChanged event) {
        if (event.ref().type() != ContentType.RESOURCE) return;
        String resourceId = event.ref().id();
        List<Guide> affected = guides.usingResource(resourceId, LISTED);
        for (Guide g : affected) {
            g.touch();
            ContentSnapshot snapshot = views.snapshot(g);
            events.publishEvent(new ContentUpserted(snapshot));
            events.publishEvent(new ContentVisibilityChanged(snapshot.ref(), snapshot.visible()));
        }
        for (Path p : paths.usingItems(ItemType.RESOURCE, List.of(resourceId), LISTED)) {
            p.touch();
            events.publishEvent(new ContentUpserted(views.snapshot(p)));
        }
        refreshPathsUsing(affected.stream().map(Guide::getId).toList());
    }

    @Transactional
    void refreshPathsUsing(Collection<String> guideIds) {
        if (guideIds.isEmpty()) return;
        for (Path p : paths.usingItems(ItemType.GUIDE, guideIds, LISTED)) {
            p.touch();
            events.publishEvent(new ContentUpserted(views.snapshot(p)));
        }
    }
}
