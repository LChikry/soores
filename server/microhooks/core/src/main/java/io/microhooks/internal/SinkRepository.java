package io.microhooks.internal;

import com.fasterxml.jackson.databind.JsonNode;

public interface SinkRepository {

    void create(Object sinkEntity, String sourceId);

    boolean update(Class<?> sinkEntity, JsonNode payload, String sourceId);

    void delete(Class<?> sinkEntity, String sourceId);
    
}
