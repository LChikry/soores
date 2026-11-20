package io.microhooks.brokers.kafka;

import java.util.Properties;
import java.util.Set;
import java.time.Duration;

import org.apache.kafka.clients.consumer.KafkaConsumer;

import com.fasterxml.jackson.databind.JsonNode;

import org.apache.kafka.clients.consumer.ConsumerRecords;
import org.apache.kafka.clients.consumer.Consumer;
import org.apache.kafka.common.errors.WakeupException;

import io.microhooks.common.Event;
import io.microhooks.internal.EventConsumer;
import io.microhooks.internal.Context;
import io.microhooks.internal.util.Config;
import io.microhooks.internal.util.Monitor;

public class KafkaEventConsumer extends EventConsumer {

    private Consumer<String, Event<JsonNode>> consumer;

    public KafkaEventConsumer(String brokers) {
        Properties props = new Properties();
        props.setProperty("bootstrap.servers", Config.getBrokerCluster());
        props.setProperty("group.id", Config.getServiceName());
        props.setProperty("key.deserializer", "org.apache.kafka.common.serialization.StringDeserializer");
        props.setProperty("value.deserializer", "io.microhooks.brokers.kafka.EventDeserializer");
        // A sink that joins after its source already published must still see the whole stream to build its view.
        props.setProperty("auto.offset.reset", "earliest");

        consumer = new KafkaConsumer<>(props);
    }

    protected void subscribe(Set<String> streams) {
        // Leave the group when the service stops, so its other copies take over the partitions at once (instead of
        // after the broker's session timeout): a rolling update doesn't hold events back.
        Thread loop = Thread.currentThread();
        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            consumer.wakeup();
            try {
                loop.join(5000);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }));
        consumer.subscribe(streams);
        try {
            consume();
        } catch (WakeupException stopping) {
            // the service is stopping
        } finally {
            consumer.close();
        }
    }

    private void consume() {
        while (true) {
            ConsumerRecords<String, Event<JsonNode>> records = consumer.poll(Duration.ofSeconds(60));
            records.forEach(record -> {
                long startTime = System.nanoTime();

                processEvent(record.key(), record.value(), record.topic());
                
                long endTime = System.nanoTime();
                long duration = endTime - startTime;
                String label = record.value().getLabel();
                if (label.equals(Event.RECORD_CREATED)) {
                    Monitor.sourceCount++;
                    Monitor.sourceTotalTime += duration;
                    if (Monitor.sourceCount % 1000 == 0) {
                        System.out.println("Create count: " + Monitor.sourceCount);
                        System.out.println("Create avg: " + (float)Monitor.sourceTotalTime / Monitor.sourceCount);
                    }
                } else if (!label.equals(Event.RECORD_UPDATED) && !label.equals(Event.RECORD_DELETED)) {
                    Monitor.customCount++;
                    Monitor.customTotalTime += duration;
                    if (Monitor.customCount % 1000 == 0) {
                        System.out.println("Custom count: " + Monitor.customCount);
                        System.out.println("Custom avg: " + (float)Monitor.customTotalTime / Monitor.customCount);
                    }
                }
            });
        }
    }

}
