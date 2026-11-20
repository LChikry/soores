package com.soores;

import static org.assertj.core.api.Assertions.assertThat;

import io.microhooks.brokers.kafka.EventSerializer;
import io.microhooks.common.Event;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.UUID;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.consumer.ConsumerRecords;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.clients.producer.KafkaProducer;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.apache.kafka.common.serialization.StringSerializer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

// Microhooks streams seen from a test, on the Kafka of TestInfrastructure: what this service announced, and events
// as another service would publish them (topic = "<service>-<stream>", key = the record's id).
final class TestStreams {

    private TestStreams() {}

    // The latest event this key got on the topic, as JSON: {"label": ..., "payload": ..., "timestamp": ...}.
    // Reads from the start until the topic goes quiet; wrap it in TestUsers.eventually to wait for a newer one.
    static JsonNode last(String topic, String key) {
        return last(topic, key, null);
    }

    // The same, among the events with this label only.
    static JsonNode last(String topic, String key, String label) {
        try (KafkaConsumer<String, String> consumer = new KafkaConsumer<>(Map.of(
                "bootstrap.servers", broker(), "group.id", "test-" + UUID.randomUUID(),
                "auto.offset.reset", "earliest", "key.deserializer", StringDeserializer.class.getName(),
                "value.deserializer", StringDeserializer.class.getName()))) {
            consumer.subscribe(List.of(topic));
            String found = null;
            for (long end = System.currentTimeMillis() + 10_000; System.currentTimeMillis() < end; ) {
                ConsumerRecords<String, String> records = consumer.poll(Duration.ofMillis(500));
                for (ConsumerRecord<String, String> record : records) {
                    if (key.equals(record.key()) && (label == null || record.value().contains("\"label\":\"" + label + "\""))) {
                        found = record.value();
                    }
                }
                if (found != null && records.isEmpty()) break;
            }
            assertThat(found).as("an event for %s on %s", key, topic).isNotNull();
            return JsonMapper.builder().build().readTree(found);
        }
    }

    static void publish(String topic, String key, String label, Object payload) throws Exception {
        Properties props = new Properties();
        props.put("bootstrap.servers", broker());
        props.put("key.serializer", StringSerializer.class.getName());
        props.put("value.serializer", EventSerializer.class.getName());
        try (KafkaProducer<String, Event<Object>> producer = new KafkaProducer<>(props)) {
            producer.send(new ProducerRecord<>(topic, key, new Event<>(payload, label))).get();
        }
    }

    private static String broker() {
        return System.getProperty("microhooks.broker.cluster");
    }
}
