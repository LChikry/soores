package com.soores.community.internal;

import com.fasterxml.jackson.databind.JsonNode;
import io.microhooks.common.Event;
import io.microhooks.sink.CustomSink;
import io.microhooks.sink.ProcessEvent;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

// A moderator's decisions about comments, made in the content service, reach community on the content-moderation
// stream (Microhooks custom events, keyed by the comment id, or by the user id for REMOVE_ALL_BY).
@Component
@CustomSink
public class ModerationCommands {

    private final CommentModeration moderation;

    @Autowired // Microhooks adds a second, private constructor at build time: this is the one Spring must call
    ModerationCommands(CommentModeration moderation) {
        this.moderation = moderation;
    }

    @ProcessEvent(stream = "content-moderation", label = "REMOVE")
    public void remove(String commentId, Event<JsonNode> event) {
        moderation.remove(commentId, event.getPayload().path("reason").asText());
    }

    @ProcessEvent(stream = "content-moderation", label = "RESTORE")
    public void restore(String commentId, Event<JsonNode> event) {
        moderation.restore(commentId);
    }

    // A ban with "also remove all their content".
    @ProcessEvent(stream = "content-moderation", label = "REMOVE_ALL_BY")
    public void removeAllBy(String userId, Event<JsonNode> event) {
        moderation.removeAllBy(userId);
    }
}
