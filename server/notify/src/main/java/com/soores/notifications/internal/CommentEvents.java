package com.soores.notifications.internal;

import static com.soores.notifications.internal.ContentEvents.text;

import com.fasterxml.jackson.databind.JsonNode;
import com.soores.users.UserNames;
import io.microhooks.common.Event;
import io.microhooks.sink.CustomSink;
import io.microhooks.sink.ProcessEvent;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

// community-comments (CommentCard: id, targetType, targetId, authorId, body, status). A new comment tells the item's
// author, unless they wrote it. Every comment is remembered, for "your comment was removed" (ModerationEvents).
@Component
@CustomSink
public class CommentEvents {

    private final Views views;
    private final Notifier notifier;
    private final UserNames names;

    @Autowired // Microhooks adds a second, private constructor at build time: this is the one Spring must call
    CommentEvents(Views views, Notifier notifier, UserNames names) {
        this.views = views;
        this.notifier = notifier;
        this.names = names;
    }

    @ProcessEvent(stream = "community-comments", label = Event.RECORD_CREATED)
    public void created(String id, Event<JsonNode> event) {
        JsonNode card = event.getPayload();
        String authorId = text(card, "authorId");
        String targetId = text(card, "targetId");
        boolean first = views.rememberComment(id, authorId, card.path("targetType").asText(), targetId);
        if (!first || targetId == null || !"VISIBLE".equals(card.path("status").asText()) || !views.isNew(event)) {
            return;
        }
        views.content(targetId)
                .filter(item -> item.authorId() != null && !item.authorId().equals(authorId))
                .ifPresent(item -> notifier.notify(List.of(item.authorId()), Notice.comment(
                        authorId == null ? "Someone" : names.of(authorId), item.type(), targetId, item.title(),
                        text(card, "body"), id)));
    }

    // Edits and status changes: the copy only (a stream that started before this service still fills it).
    @ProcessEvent(stream = "community-comments", label = Event.RECORD_UPDATED)
    public void updated(String id, Event<JsonNode> event) {
        JsonNode card = event.getPayload();
        views.rememberComment(id, text(card, "authorId"), card.path("targetType").asText(), text(card, "targetId"));
    }

    @ProcessEvent(stream = "community-comments", label = Event.RECORD_DELETED)
    public void deleted(String id, Event<JsonNode> event) {
        views.deleteComment(id);
    }
}
