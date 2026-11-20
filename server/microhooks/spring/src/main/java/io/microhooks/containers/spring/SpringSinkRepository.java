package io.microhooks.containers.spring;

import org.springframework.stereotype.Component;

import com.fasterxml.jackson.databind.JsonNode;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.transaction.Transactional;

import io.microhooks.internal.SinkRepository;
import io.microhooks.internal.util.SinkHelper;

@Component
@Transactional
public class SpringSinkRepository implements SinkRepository {
    
    @PersistenceContext
    EntityManager em;

    private SinkHelper sinkHelper = new SinkHelper();

    public void create(Object sinkEntity, String sourceId) {
        sinkHelper.create(sinkEntity, sourceId, em);
    }

    public boolean update(Class<?> sinkEntityClass, JsonNode payload, String sourceId) {
        try {
            return sinkHelper.update(sinkEntityClass, payload, sourceId, em);
        } catch (Exception e) {
            return false;
        }
    }

    public void delete(Class<?> sinkEntityClass, String sourceId) {
        sinkHelper.delete(sinkEntityClass, sourceId, em);
    }

}
