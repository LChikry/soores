package io.microhooks.internal.util;

import com.fasterxml.jackson.databind.JsonNode;

import io.microhooks.internal.Sinkable;
import jakarta.persistence.EntityManager;

public class SinkHelper {

    public void create(Object sinkEntity, String sourceId, EntityManager em) {
        ((Sinkable) sinkEntity).setMicrohooksSourceId(sourceId);
        em.persist(sinkEntity);
    }

    // false when this sink never saw the record: the caller then creates it (the stream was added later).
    public boolean update(Class<?> sinkEntityClass, JsonNode payload, String sourceId, EntityManager em) throws Exception {
        Object sinkEntity = findBySourceId(sinkEntityClass.getName(), sourceId, em);
        if (sinkEntity == null) {
            return false;
        }
        // Same mapping as on create, so every field type (Instant, list, enum) is copied, not only primitives.
        EventSerdes.mapper().readerForUpdating(sinkEntity).readValue(payload);
        return true;
    }

    public void delete(Class<?> sinkEntityClass, String sourceId, EntityManager em) {
        Object sinkEntity = findBySourceId(sinkEntityClass.getName(), sourceId, em);
        if (sinkEntity == null) {
            return;
        }
        
        em.remove(sinkEntity);
    }

    private Object findBySourceId(String entityName, String sourceId, EntityManager em) {
        return em.createQuery("SELECT o FROM " + entityName + " o WHERE o.microhooksSourceId = :sourceId")
                .setParameter("sourceId", sourceId).getResultStream().findFirst().orElse(null);
    }

}
