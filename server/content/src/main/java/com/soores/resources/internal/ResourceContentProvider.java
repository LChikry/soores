package com.soores.resources.internal;

import com.soores.shared.content.ContentInfo;
import com.soores.shared.content.ContentProvider;
import com.soores.shared.content.ContentRef;
import com.soores.shared.content.ContentSnapshot;
import com.soores.shared.content.ContentType;
import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

// Resources' side of the ContentProvider SPI: community checks a vote's target with it, moderation removes and
// restores through it, and catalog rebuilds the index from snapshots().
@Component
class ResourceContentProvider implements ContentProvider {

    private final ResourceRepository resources;
    private final ResourceEvents events;

    ResourceContentProvider(ResourceRepository resources, ResourceEvents events) {
        this.resources = resources;
        this.events = events;
    }

    @Override
    public boolean supports(ContentType type) {
        return type == ContentType.RESOURCE;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<ContentInfo> find(String id) {
        return resources.findById(id).map(r -> new ContentInfo(new ContentRef(ContentType.RESOURCE, r.getId()),
                r.getTitle(), r.getContributorId(), r.isVisible()));
    }

    @Override
    @Transactional
    public void remove(String id, String reason) {
        Resource r = get(id);
        if (r.remove(reason)) events.visibilityChanged(r);
    }

    @Override
    @Transactional
    public void restore(String id) {
        Resource r = get(id);
        if (r.restore()) events.visibilityChanged(r);
    }

    @Override
    @Transactional
    public void removeAllBy(String userId) {
        for (Resource r : resources.findByContributorIdAndStatus(userId, ResourceStatus.VISIBLE)) {
            if (r.remove("The contributor was banned")) events.visibilityChanged(r);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<ContentSnapshot> snapshots() {
        return resources.findAll().stream().map(ResourceEvents::snapshot).toList();
    }

    private Resource get(String id) {
        return resources.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource not found"));
    }
}
