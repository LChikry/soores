package com.soores.community.internal;

import com.soores.shared.content.ContentInfo;
import com.soores.shared.content.ContentProvider;
import com.soores.shared.content.ContentRef;
import com.soores.shared.content.ContentType;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

// Comments' side of the ContentProvider SPI: moderation reports, removes and restores comments through it.
// A comment deleted by its author no longer exists for moderation.
@Component
class CommentContentProvider implements ContentProvider {
    private static final int TITLE_LENGTH = 80;

    private final CommentRepository comments;
    private final ScoreService scores;

    CommentContentProvider(CommentRepository comments, ScoreService scores) {
        this.comments = comments;
        this.scores = scores;
    }

    @Override
    public boolean supports(ContentType type) {
        return type == ContentType.COMMENT;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<ContentInfo> find(String id) {
        return comments.findById(id).filter(c -> c.getStatus() != CommentStatus.DELETED)
                .map(c -> new ContentInfo(new ContentRef(ContentType.COMMENT, c.getId()), excerpt(c.getBody()),
                        c.getAuthorId(), c.isVisible(), new ContentRef(c.getTargetType(), c.getTargetId())));
    }

    @Override
    @Transactional
    public void remove(String id, String reason) {
        Comment c = get(id);
        if (c.remove(reason)) changed(c);
    }

    @Override
    @Transactional
    public void restore(String id) {
        Comment c = get(id);
        if (c.restore()) changed(c);
    }

    @Override
    @Transactional
    public void removeAllBy(String userId) {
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

    private static String excerpt(String body) {
        return body.length() <= TITLE_LENGTH ? body : body.substring(0, TITLE_LENGTH - 1) + "…";
    }
}
