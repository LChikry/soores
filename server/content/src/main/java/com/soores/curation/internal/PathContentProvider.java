package com.soores.curation.internal;

import com.soores.shared.content.ContentInfo;
import com.soores.shared.content.ContentProvider;
import com.soores.shared.content.ContentRef;
import com.soores.shared.content.ContentSnapshot;
import com.soores.shared.content.ContentType;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

// Paths' side of the ContentProvider SPI.
@Component
class PathContentProvider implements ContentProvider {

    private final PathRepository paths;
    private final PathService service;
    private final CurationViews views;
    private final CurationEvents events;

    PathContentProvider(PathRepository paths, PathService service, CurationViews views, CurationEvents events) {
        this.paths = paths;
        this.service = service;
        this.views = views;
        this.events = events;
    }

    @Override
    public boolean supports(ContentType type) {
        return type == ContentType.PATH;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<ContentInfo> find(String id) {
        return paths.findById(id)
                .filter(p -> p.getStatus() == CurationStatus.PUBLISHED || p.getStatus() == CurationStatus.REMOVED)
                .map(p -> new ContentInfo(new ContentRef(ContentType.PATH, p.getId()), p.getTitle(), p.getAuthorId(),
                        p.getStatus() == CurationStatus.PUBLISHED));
    }

    @Override
    @Transactional
    public void remove(String id, String reason) {
        Path p = service.find(id);
        if (p.remove(reason)) events.visibilityChanged(paths.saveAndFlush(p));
    }

    @Override
    @Transactional
    public void restore(String id) {
        Path p = service.find(id);
        if (p.restore()) events.visibilityChanged(paths.saveAndFlush(p));
    }

    @Override
    @Transactional
    public void removeAllBy(String userId) {
        paths.findByAuthorIdAndStatusOrderByUpdatedAtDesc(userId, CurationStatus.PUBLISHED).forEach(p -> {
            if (p.remove("The author was banned")) events.visibilityChanged(paths.saveAndFlush(p));
        });
    }

    @Override
    @Transactional(readOnly = true)
    public List<ContentSnapshot> snapshots() {
        return paths.findByStatusIn(Set.of(CurationStatus.PUBLISHED, CurationStatus.REMOVED)).stream()
                .map(views::snapshot).toList();
    }
}
