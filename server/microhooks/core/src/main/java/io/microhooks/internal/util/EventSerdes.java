package io.microhooks.internal.util;

import java.io.IOException;

import com.fasterxml.jackson.annotation.JsonAutoDetect.Visibility;
import com.fasterxml.jackson.annotation.PropertyAccessor;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import io.microhooks.common.Event;

public class EventSerdes {
    // One mapper for the whole library. It knows java.time (Instant fields), reads and writes entity fields directly
    // (no public getters or setters needed), and lets a sink keep only the fields it declares (need-to-know on the
    // receiving side too). Thread-safe, as long as we don't call setConfig and setDateFormat
    private static final ObjectMapper MAPPER = new ObjectMapper().findAndRegisterModules()
            .setVisibility(PropertyAccessor.FIELD, Visibility.ANY)
            .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
    private final ObjectMapper mapper = MAPPER;
    private static EventSerdes singleton = null;

    private EventSerdes() {
        //Don't let anyone instantiate me!
    }

    public static ObjectMapper mapper() {
        return MAPPER;
    }

    public static EventSerdes getSingleton() {
        if (singleton == null) {
            singleton = new EventSerdes();
        }
        return singleton;
    }

    public byte[] serialize(Event<Object> event) throws IOException {
        return mapper.writeValueAsBytes(event);
    }

    public Event<JsonNode> deserialize(byte[] bytes) throws IOException {
        JsonNode root = mapper.readTree(bytes);        
        String label = root.at("/label").textValue();
        JsonNode payload = root.at("/payload");
        long timestamp = root.at("/timestamp").asLong();
        Event<JsonNode> event = new Event<JsonNode>();
        event.setPayload(payload);
        event.setLabel(label);
        event.setTimestamp(timestamp);
        return event;
    }
}
