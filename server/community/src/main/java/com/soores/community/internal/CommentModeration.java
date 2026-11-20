package com.soores.community.internal;

import com.soores.shared.content.ContentRef;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

// What a moderator may do to comments: remove, restore, and remove everything a banned user wrote. Moderators work in
// the content service; their decisions arrive as commands (ModerationCommands). All idempotent. A comment deleted by
// its author no longer exists for moderation.
@Component
class CommentModeration {

    private final CommentRepository comments;
    private final ScoreService scores;

    CommentModeration(CommentRepository comments, ScoreService scores) {
        this.comments = comments;
        this.scores = scores;
    }

    @Transactional
    void remove(String id, String reason) {
        Comment c = get(id);
        if (c.remove(reason)) changed(c);
    }

    @Transactional
    void restore(String id) {
        Comment c = get(id);
        if (c.restore()) changed(c);
    }

    @Transactional
    void removeAllBy(String userId) {
        for (Comment c : comments.findByAuthorIdAndStatus(userId, CommentStatus.VISIBLE)) {
            if (c.remove("The author was banned")) changed(c);
        }
    }

    // Written before counting: the count is a SQL query, which doesn't see unflushed entity changes.
    private void changed(Comment c) {
        comments.saveAndFlush(c);
        scores.commentsChanged(new ContentRef(c.getTargetType(), c.getTargetId()));
    }

    private Comment get(String id) {
        return comments.findById(id).filter(c -> c.getStatus() != CommentStatus.DELETED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Comment not found"));
    }
}
