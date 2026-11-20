package com.soores.comments.internal;

import com.soores.shared.content.ContentInfo;
import com.soores.shared.content.ContentProvider;
import com.soores.shared.content.ContentRef;
import com.soores.shared.content.ContentType;
import io.microhooks.common.Event;
import io.microhooks.source.EventProducer;
import java.util.Map;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

// Comments' side of the ContentProvider SPI, inside content: moderation reports, shows and acts on comments through it
// like on any other content. Reads come from content's copy of community-comments; a moderator's remove and restore
// go to community as commands on the content-moderation stream (Microhooks custom events), and the copy follows.
// A comment deleted by its author no longer exists for moderation.
@Component
class CommentViews implements ContentProvider {
    private static final int TITLE_LENGTH = 80;

    private final CommentViewRepository comments;
    private final EventProducer microhooks;

    CommentViews(CommentViewRepository comments, EventProducer microhooks) {
        this.comments = comments;
        this.microhooks = microhooks;
    }

    @Override
    public boolean supports(ContentType type) {
        return type == ContentType.COMMENT;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<ContentInfo> find(String id) {
        return comments.findById(id).filter(c -> !c.isDeleted())
                .map(c -> new ContentInfo(new ContentRef(ContentType.COMMENT, c.getId()), excerpt(c.getBody()),
                        c.getAuthorId(), c.isVisible(), new ContentRef(c.getTargetType(), c.getTargetId())));
    }

    @Override
    public void remove(String id, String reason) {
        command(require(id), "REMOVE", Map.of("reason", reason));
    }

    @Override
    public void restore(String id) {
        command(require(id), "RESTORE", Map.of());
    }

    @Override
    public void removeAllBy(String userId) {
        command(userId, "REMOVE_ALL_BY", Map.of());
    }

    private void command(String id, String label, Object payload) {
        microhooks.publish(id, new Event<>(payload, label), "moderation");
    }

    private String require(String id) {
        return find(id).map(info -> id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Comment not found"));
    }

    private static String excerpt(String body) {
        return body.length() <= TITLE_LENGTH ? body : body.substring(0, TITLE_LENGTH - 1) + "…";
    }
}
