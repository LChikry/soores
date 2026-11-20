package com.soores;

import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.kafka.KafkaContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;

// Real PostgreSQL, Redis (sessions) and Kafka (Microhooks) in Docker for @SpringBootTest classes:
// @Import(TestInfrastructure.class). As beans, the database and Redis live and stop with the Spring context: test
// classes with the same configuration share one context (and one database), and the database stops only after the
// connection pool has closed.
@TestConfiguration(proxyBeanMethods = false)
class TestInfrastructure {

    // Microhooks reads its broker address itself, once per JVM, so its Kafka lives as long as the JVM.
    private static final KafkaContainer KAFKA = new KafkaContainer("apache/kafka-native:4.1.1");

    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres() {
        return new PostgreSQLContainer("postgres:18");
    }

    @Bean
    @ServiceConnection(name = "redis")
    GenericContainer<?> redis() {
        return new GenericContainer<>("redis:8").withExposedPorts(6379);
    }

    // Runs before any bean exists, so Microhooks' first use already sees this Kafka.
    @Bean
    static BeanFactoryPostProcessor microhooksBroker() {
        return beanFactory -> {
            if (!KAFKA.isRunning()) KAFKA.start();
            System.setProperty("microhooks.broker.cluster", KAFKA.getBootstrapServers());
        };
    }
}
