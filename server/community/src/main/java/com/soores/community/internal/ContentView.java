package com.soores.community.internal;

import com.soores.shared.content.ContentInfo;
import com.soores.shared.content.ContentRef;
import com.soores.shared.content.ContentType;
import io.microhooks.sink.Sink;
import jakarta.persistence.*;

// Community's copy of a resource, guide or path (Microhooks materialized view of content-contents): enough to accept
// a vote or a comment on it, and to refuse one on your own content. Read-only here: content owns it.
@Entity
@Table(name = "content_views")
@Sink(stream = "content-contents")
class ContentView {
    @Id
    @Column(name = "content_id")
    private String id;

    @Enumerated(EnumType.STRING)
    private ContentType type;
    private String title;
    private String authorId;
    private boolean visible;

    protected ContentView() {}

    ContentType getType() { return type; }
    boolean isVisible() { return visible; }

    ContentInfo info() {
        return new ContentInfo(new ContentRef(type, id), title, authorId, visible);
    }
}
