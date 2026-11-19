package com.soores.resources.internal;

import com.soores.shared.content.ContentRef;
import com.soores.shared.content.ContentSnapshot;
import com.soores.shared.content.ContentType;
import com.soores.shared.content.ContentUpserted;
import com.soores.shared.content.ContentVisibilityChanged;
import java.util.List;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

// What resources tells the other modules (release_2.md): ContentUpserted when a resource is created or edited, and
// ContentVisibilityChanged (with the new snapshot) when a moderator removes or restores it. Published inside the
// caller's transaction, so Modulith stores them in event_publication with the change itself.
@Component
class ResourceEvents {

    private final ApplicationEventPublisher events;

    ResourceEvents(ApplicationEventPublisher events) {
        this.events = events;
    }

    void upserted(Resource r) {
        events.publishEvent(new ContentUpserted(snapshot(r)));
    }

    void visibilityChanged(Resource r) {
        events.publishEvent(new ContentUpserted(snapshot(r)));
        events.publishEvent(new ContentVisibilityChanged(new ContentRef(ContentType.RESOURCE, r.getId()), r.isVisible()));
    }

    // One value per list for a resource.
    static ContentSnapshot snapshot(Resource r) {
        return new ContentSnapshot(new ContentRef(ContentType.RESOURCE, r.getId()), r.getTitle(), r.getDescription(),
                r.getNormalizedUrl(), r.getThumbnailUrl(), r.getSubjectId(), r.getEntryLevel(), r.getExitLevel(),
                r.getMaterialPurpose(), one(r.getLanguage() == null ? null : r.getLanguage().getCode()),
                one(r.getResourceType().getName()), one(r.getHost().getName()),
                one(r.getProvider() == null ? null : r.getProvider().getName()), r.getEstimatedDuration(), null,
                r.getContributorId(), r.isVisible(), r.getCreatedAt(), r.getUpdatedAt());
    }

    private static List<String> one(String value) {
        return value == null ? List.of() : List.of(value);
    }
}
