package com.soores.iam.internal;

import com.fasterxml.jackson.databind.JsonNode;
import com.soores.iam.UserAdmin;
import io.microhooks.common.Event;
import io.microhooks.sink.CustomSink;
import io.microhooks.sink.ProcessEvent;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

// Moderators work in the content service. Their bans and unbans reach iam on the content-moderation stream (Microhooks
// custom events, keyed by the user id); UserAdmin then blocks sign-in and ends the user's sessions.
@Component
@CustomSink
public class ModerationCommands {

    private final UserAdmin admin;

    @Autowired // Microhooks adds a second, private constructor at build time: this is the one Spring must call
    ModerationCommands(UserAdmin admin) {
        this.admin = admin;
    }

    @ProcessEvent(stream = "content-moderation", label = "BAN")
    public void ban(String userId, Event<JsonNode> event) {
        admin.ban(userId, event.getPayload().path("reason").asText());
    }

    @ProcessEvent(stream = "content-moderation", label = "UNBAN")
    public void unban(String userId, Event<JsonNode> event) {
        admin.unban(userId, event.getPayload().path("reason").asText());
    }
}
