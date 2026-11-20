package com.soores.community.internal;

import com.soores.shared.Ulid;
import com.soores.shared.content.ContentType;
import io.microhooks.source.Source;
import jakarta.persistence.*;
import java.time.Instant;

// A plain-text comment on a resource, guide or path, or a reply to one (one level deep). Independent from votes.
// Microhooks announces every insert and update on the community-comments stream as a CommentCard: content keeps a
// copy for reports and the moderation queue.
@Entity
@Table(name = "comments")
@Source(mappings = "comments:com.soores.community.internal.CommentCard")
class Comment {
    @Id
    @Column(name = "comment_id")
    private String id;

    @Enumerated(EnumType.STRING)
    private ContentType targetType;
    private String targetId;
    private String parentId;
    private String authorId;
    private String body;

    @Enumerated(EnumType.STRING)
    private CommentStatus status;
    private String removedReason;

    private Instant createdAt;
    private Instant updatedAt;

    protected Comment() {}

    Comment(ContentType targetType, String targetId, String parentId, String authorId, String body) {
        this.id = Ulid.next();
        this.targetType = targetType;
        this.targetId = targetId;
        this.parentId = parentId;
        this.authorId = authorId;
        this.body = body;
        this.status = CommentStatus.VISIBLE;
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    String getId() { return id; }
    ContentType getTargetType() { return targetType; }
    String getTargetId() { return targetId; }
    String getParentId() { return parentId; }
    String getAuthorId() { return authorId; }
    String getBody() { return body; }
    CommentStatus getStatus() { return status; }
    boolean isVisible() { return status == CommentStatus.VISIBLE; }
    String getRemovedReason() { return removedReason; }
    Instant getCreatedAt() { return createdAt; }
    Instant getUpdatedAt() { return updatedAt; }

    void edit(String body) {
        this.body = body;
        this.updatedAt = Instant.now();
    }

    void delete() {
        this.status = CommentStatus.DELETED;
        this.updatedAt = Instant.now();
    }

    // Moderation: a deleted comment stays deleted; only a visible one can be removed, only a removed one restored.
    boolean remove(String reason) {
        if (status != CommentStatus.VISIBLE) return false;
        status = CommentStatus.REMOVED;
        removedReason = reason;
        updatedAt = Instant.now();
        return true;
    }

    boolean restore() {
        if (status != CommentStatus.REMOVED) return false;
        status = CommentStatus.VISIBLE;
        removedReason = null;
        updatedAt = Instant.now();
        return true;
    }
}
