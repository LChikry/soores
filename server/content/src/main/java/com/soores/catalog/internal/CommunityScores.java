package com.soores.catalog.internal;

import com.fasterxml.jackson.databind.JsonNode;
import com.soores.shared.content.ContentRef;
import com.soores.shared.content.ContentType;
import io.microhooks.common.Event;
import io.microhooks.sink.CustomSink;
import io.microhooks.sink.ProcessEvent;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

// Votes and comments live in the community service. It announces an item's new counts on the community-scores stream
// (Microhooks custom events, keyed by the item's id, so one item's events arrive in order) and content_index takes
// them for search and ranking. Each event carries the full recomputed count, so the last one is always right.
@Component
@CustomSink
public class CommunityScores {

    private final ContentIndex index;

    @Autowired // Microhooks adds a second, private constructor at build time: this is the one Spring must call
    CommunityScores(ContentIndex index) {
        this.index = index;
    }

    @ProcessEvent(stream = "community-scores", label = "SCORE")
    public void score(String id, Event<JsonNode> event) {
        JsonNode s = event.getPayload();
        index.setScore(ref(id, s), s.get("upvotes").asInt(), s.get("downvotes").asInt(), s.get("score").asDouble());
    }

    @ProcessEvent(stream = "community-scores", label = "COMMENTS")
    public void comments(String id, Event<JsonNode> event) {
        index.setCommentCount(ref(id, event.getPayload()), event.getPayload().get("commentCount").asInt());
    }

    private static ContentRef ref(String id, JsonNode payload) {
        return new ContentRef(ContentType.valueOf(payload.at("/ref/type").asText()), id);
    }
}
