package com.soores.notifications.internal;

import static com.soores.notifications.internal.ContentEvents.text;

import com.fasterxml.jackson.databind.JsonNode;
import io.microhooks.common.Event;
import io.microhooks.sink.CustomSink;
import io.microhooks.sink.ProcessEvent;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

// FR-MOD-04: moderators' decisions reach the person affected, with the reason. They come from content-moderation, the
// same commands iam and community apply (BAN/UNBAN by user id, REMOVE/RESTORE by comment id), plus
// CONTENT_REMOVED/CONTENT_RESTORED, which content announces for resources, guides and paths.
@Component
@CustomSink
public class ModerationEvents {

    private final Views views;
    private final Notifier notifier;

    @Autowired // Microhooks adds a second, private constructor at build time: this is the one Spring must call
    ModerationEvents(Views views, Notifier notifier) {
        this.views = views;
        this.notifier = notifier;
    }

    @ProcessEvent(stream = "content-moderation", label = "BAN")
    public void ban(String userId, Event<JsonNode> event) {
        if (views.isNew(event)) notifier.notify(List.of(userId), Notice.banned(reason(event)));
    }

    @ProcessEvent(stream = "content-moderation", label = "UNBAN")
    public void unban(String userId, Event<JsonNode> event) {
        if (views.isNew(event)) notifier.notify(List.of(userId), Notice.unbanned());
    }

    @ProcessEvent(stream = "content-moderation", label = "REMOVE")
    public void removeComment(String commentId, Event<JsonNode> event) {
        if (!views.isNew(event)) return;
        views.comment(commentId).filter(c -> c.authorId() != null).ifPresent(c -> notifier.notify(List.of(c.authorId()),
                Notice.commentRemoved(c.targetType(), c.targetId(), commentId, reason(event))));
    }

    @ProcessEvent(stream = "content-moderation", label = "RESTORE")
    public void restoreComment(String commentId, Event<JsonNode> event) {
        if (!views.isNew(event)) return;
        views.comment(commentId).filter(c -> c.authorId() != null).ifPresent(c -> notifier.notify(List.of(c.authorId()),
                Notice.commentRestored(c.targetType(), c.targetId(), commentId)));
    }

    @ProcessEvent(stream = "content-moderation", label = "CONTENT_REMOVED")
    public void removeContent(String id, Event<JsonNode> event) {
        JsonNode p = event.getPayload();
        String authorId = text(p, "authorId");
        if (authorId != null && views.isNew(event)) {
            notifier.notify(List.of(authorId), Notice.contentRemoved(p.path("type").asText(), id,
                    p.path("title").asText(), reason(event)));
        }
    }

    @ProcessEvent(stream = "content-moderation", label = "CONTENT_RESTORED")
    public void restoreContent(String id, Event<JsonNode> event) {
        JsonNode p = event.getPayload();
        String authorId = text(p, "authorId");
        if (authorId != null && views.isNew(event)) {
            notifier.notify(List.of(authorId), Notice.contentRestored(p.path("type").asText(), id,
                    p.path("title").asText()));
        }
    }

    private static String reason(Event<JsonNode> event) {
        return event.getPayload().path("reason").asText();
    }
}
