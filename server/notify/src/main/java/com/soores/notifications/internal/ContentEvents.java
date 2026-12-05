package com.soores.notifications.internal;

import com.fasterxml.jackson.databind.JsonNode;
import io.microhooks.common.Event;
import io.microhooks.sink.CustomSink;
import io.microhooks.sink.ProcessEvent;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

// content-contents: each resource, guide and path as its owner sees it now (ContentCard: id, type, title, authorId,
// visible, subjectId). The first time an item is seen visible, its subject's subscribers hear about it (not its
// author). Editing, hiding or restoring it later announces nothing.
@Component
@CustomSink
public class ContentEvents {

    private final Views views;
    private final Subscriptions subscriptions;
    private final Notifier notifier;

    @Autowired // Microhooks adds a second, private constructor at build time: this is the one Spring must call
    ContentEvents(Views views, Subscriptions subscriptions, Notifier notifier) {
        this.views = views;
        this.subscriptions = subscriptions;
        this.notifier = notifier;
    }

    @ProcessEvent(stream = "content-contents", label = Event.RECORD_UPDATED)
    public void updated(String id, Event<JsonNode> event) {
        changed(id, event);
    }

    @ProcessEvent(stream = "content-contents", label = Event.RECORD_CREATED)
    public void created(String id, Event<JsonNode> event) {
        changed(id, event);
    }

    @ProcessEvent(stream = "content-contents", label = Event.RECORD_DELETED)
    public void deleted(String id, Event<JsonNode> event) {
        views.deleteContent(id);
    }

    private void changed(String id, Event<JsonNode> event) {
        JsonNode card = event.getPayload();
        String type = card.path("type").asText();
        String title = card.path("title").asText();
        String authorId = text(card, "authorId");
        String subjectId = text(card, "subjectId");
        boolean announce = views.upsertContent(id, type, title, authorId, subjectId, card.path("visible").asBoolean());
        if (!announce || subjectId == null || !views.isNew(event)) return;
        List<String> subscribers = subscriptions.subscribersOf(subjectId).stream()
                .filter(user -> !user.equals(authorId)).toList();
        if (!subscribers.isEmpty()) {
            notifier.notify(subscribers, Notice.newContent(type, id, title));
        }
    }

    static String text(JsonNode node, String field) {
        JsonNode value = node.path(field);
        return value.isTextual() && !value.asText().isBlank() ? value.asText() : null;
    }
}
