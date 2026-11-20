package com.soores.comments.internal;

import com.soores.shared.content.ContentType;
import io.microhooks.sink.Sink;
import jakarta.persistence.*;

// Content's copy of a comment (Microhooks materialized view of community-comments): what reports and the moderation
// queue need. Read-only here: community owns comments.
@Entity
@Table(name = "comment_views")
@Sink(stream = "community-comments")
class CommentView {
    @Id
    @Column(name = "comment_id")
    private String id;

    @Enumerated(EnumType.STRING)
    private ContentType targetType;
    private String targetId;
    private String authorId;
    private String body;
    private String status; // VISIBLE, REMOVED by a moderator, or DELETED by its author

    protected CommentView() {}

    String getId() { return id; }
    ContentType getTargetType() { return targetType; }
    String getTargetId() { return targetId; }
    String getAuthorId() { return authorId; }
    String getBody() { return body; }
    boolean isDeleted() { return "DELETED".equals(status); }
    boolean isVisible() { return "VISIBLE".equals(status); }
}
