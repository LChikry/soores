package com.soores;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.postgresql.PostgreSQLContainer;

// A real PostgreSQL in Docker for @SpringBootTest classes: @Import(TestDatabase.class).
// As a bean, the container lives and stops with the Spring context: test classes with the same configuration share
// one context (and one database), and the database stops only after the connection pool has closed.
@TestConfiguration(proxyBeanMethods = false)
class TestDatabase {

    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres() {
        return new PostgreSQLContainer("postgres:18");
    }
}
