package com.soores.curation.internal;

import com.soores.resources.ResourceLookup.ResourceSummary;
import com.soores.shared.content.ContentInfo;
import com.soores.shared.content.ContentProvider;
import com.soores.shared.content.ContentRef;
import com.soores.shared.content.ContentSnapshot;
import com.soores.shared.content.ContentType;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

// Guides' side of the ContentProvider SPI (votes, comments, reports, moderation, index rebuild).
@Component
class GuideContentProvider implements ContentProvider {

    private final GuideRepository guides;
    private final GuideService service;
    private final CurationViews views;
    private final CurationEvents events;

    GuideContentProvider(GuideRepository guides, GuideService service, CurationViews views, CurationEvents events) {
        this.guides = guides;
        this.service = service;
        this.views = views;
        this.events = events;
    }

    @Override
    public boolean supports(ContentType type) {
        return type == ContentType.GUIDE;
    }

    // Drafts don't exist for anyone else; a removed guide does (so moderators can restore it).
    @Override
    @Transactional(readOnly = true)
    public Optional<ContentInfo> find(String id) {
        return guides.findById(id)
                .filter(g -> g.getStatus() == CurationStatus.PUBLISHED || g.getStatus() == CurationStatus.REMOVED)
                .map(g -> {
                    Map<String, ResourceSummary> found = views.resources(CurationViews.resourceIds(g));
                    return new ContentInfo(new ContentRef(ContentType.GUIDE, g.getId()), g.getTitle(), g.getAuthorId(),
                            CurationViews.visible(g, found));
                });
    }

    @Override
    @Transactional
    public void remove(String id, String reason) {
        Guide g = service.find(id);
        if (g.remove(reason)) events.visibilityChanged(guides.saveAndFlush(g));
    }

    @Override
    @Transactional
    public void restore(String id) {
        Guide g = service.find(id);
        if (g.restore()) events.visibilityChanged(guides.saveAndFlush(g));
    }

    @Override
    @Transactional
    public void removeAllBy(String userId) {
        guides.findByAuthorIdAndStatusOrderByUpdatedAtDesc(userId, CurationStatus.PUBLISHED).forEach(g -> {
            if (g.remove("The author was banned")) events.visibilityChanged(guides.saveAndFlush(g));
        });
    }

    @Override
    @Transactional(readOnly = true)
    public List<ContentSnapshot> snapshots() {
        return guides.findByStatusIn(Set.of(CurationStatus.PUBLISHED, CurationStatus.REMOVED)).stream()
                .map(views::snapshot).toList();
    }
}
