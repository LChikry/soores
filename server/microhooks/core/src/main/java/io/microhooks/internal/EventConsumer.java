package io.microhooks.internal;

import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import io.microhooks.common.Event;
import io.microhooks.internal.util.EventSerdes;

import io.microhooks.internal.util.Monitor;

public abstract class EventConsumer {

    private SinkRepository sinkRepository;

    private ObjectMapper objectMapper = EventSerdes.mapper();

    public void launch(SinkRepository sinkRepository) {
        this.sinkRepository = sinkRepository;
        subscribe(Context.getAllStreams());
    }

    protected void processEvent(String sourceId, Event<JsonNode> event, String stream) {
        String label = event.getLabel();        

        if (label != null) {
            // SOORES patch 8: a stream may have custom sinks only (no entity sink), and a custom sink may also ask for
            // the record labels (@ProcessEvent(label = "_R_C_")) to react to a record, after the entity sinks copied it.
            List<Class<?>> found = Context.getSinks(stream);
            List<Class<?>> sinkEntityClassList = found != null ? found : List.of();
            if (label.equals(Event.RECORD_CREATED)) {
                handleRecordCreatedEvent(sourceId, event, sinkEntityClassList);
                handleCustomEvent(sourceId, event, stream);
                return;
            }

            if (label.equals(Event.RECORD_UPDATED)) {
                handleRecordUpdatedEvent(sourceId, event, sinkEntityClassList);
                handleCustomEvent(sourceId, event, stream);
                return;
            }

            if (label.equals(Event.RECORD_DELETED)) {
                handleRecordDeletedEvent(sourceId, sinkEntityClassList);
                handleCustomEvent(sourceId, event, stream);
                return;
            } else {
                handleCustomEvent(sourceId, event, stream);
            }
        } else {
            handleCustomEvent(sourceId, event, stream);
        }

    }

    private void handleRecordCreatedEvent(String sourceId, Event<JsonNode> event, List<Class<?>> sinkEntityClassList) {
        long startTime = System.nanoTime();
        for (Class<?> sinkEntityClass : sinkEntityClassList) {
            try {
                Object sinkEntity = objectMapper.convertValue(event.getPayload(), sinkEntityClass);
                sinkRepository.create(sinkEntity, sourceId);
            } catch (Exception e) {
                e.printStackTrace();
            }
        }
        long endTime = System.nanoTime();
        Monitor.hrcTotalTime += endTime - startTime;
        if (Monitor.sourceCount % 1000 == 0) {
            System.out.println("hrc-avg: " + (float)Monitor.hrcTotalTime / Monitor.sourceCount);
        }
    }

    private void handleRecordUpdatedEvent(String sourceId, Event<JsonNode> event, List<Class<?>> sinkEntityClassList) {        
        Iterator<Class<?>> sinkEntityClassIterator = sinkEntityClassList.iterator();
        while (sinkEntityClassIterator.hasNext()) {
            Class<?> sinkEntityClass = sinkEntityClassIterator.next();
            try {
                if (!sinkRepository.update(sinkEntityClass, event.getPayload(), sourceId)) {
                    // We missed the creation of this record at the source because this stream
                    // has been added later. Let's catch up and create it
                    handleRecordCreatedEvent(sourceId, event, Arrays.asList(sinkEntityClass));
                }
            } catch (Exception e) {
                e.printStackTrace();
            }
        }
    }

    private void handleRecordDeletedEvent(String sourceId, List<Class<?>> sinkEntityClassList) {        
        Iterator<Class<?>> sinkEntityClassIterator = sinkEntityClassList.iterator();
        while (sinkEntityClassIterator.hasNext()) {
            Class<?> sinkEntityClass = sinkEntityClassIterator.next();
            try {
                sinkRepository.delete(sinkEntityClass, sourceId);
            } catch (Exception e) {
                e.printStackTrace();
            }
        }
    }

    private void handleCustomEvent(String sourceId, Event<JsonNode> event, String stream) {
        List<Object> customSinks = Context.getCustomSinks(stream);
        if (customSinks == null) {
            return;
        }
        for (Object customSink : customSinks) {
            Map<Method, String> map = Context.getProcessEventMethodsToInvoke(stream, customSink);
            map.entrySet().forEach(entry -> {
                Method method = entry.getKey();
                String label = entry.getValue();
                if (label.equals("*") || label.equals(event.getLabel())) {
                    try {
                        method.invoke(customSink, sourceId, event);
                    } catch (Exception ex) {
                        ex.printStackTrace();
                    }
                }
            });
        }
    }

    protected abstract void subscribe(Set<String> streams);

}
