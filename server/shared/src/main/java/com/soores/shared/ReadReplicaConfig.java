package com.soores.shared;

import com.zaxxer.hikari.HikariDataSource;
import java.time.Duration;
import javax.sql.DataSource;
import org.hibernate.resource.jdbc.spi.PhysicalConnectionHandlingMode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.boot.hibernate.autoconfigure.HibernatePropertiesCustomizer;
import org.springframework.boot.jdbc.autoconfigure.DataSourceProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.datasource.LazyConnectionDataSourceProxy;

// Visitors' reads on a hot standby of the service's database, everything else on the primary (README: "Database
// replica"; NFR-PRF-01..03, NFR-SCL-05). Only when soores.datasource.replica.url is set (content, in the Swarm stack):
// the other services, `soores.sh dev` and the tests keep Spring Boot's single DataSource.
@Configuration(proxyBeanMethods = false)
@ConditionalOnExpression("!'${soores.datasource.replica.url:}'.isBlank()")
class ReadReplicaConfig {

    // Spring closes it (close()) when the application stops.
    @Bean
    ReadReplica readReplica(DataSourceProperties properties, @Value("${soores.datasource.replica.url}") String url,
                            @Value("${soores.datasource.replica.max-lag:10s}") Duration maxLag) {
        HikariDataSource primary = properties.initializeDataSourceBuilder().type(HikariDataSource.class).build();
        primary.setPoolName("primary");
        // The standby has the same roles and passwords as the primary: it's a copy of it.
        HikariDataSource replica = properties.initializeDataSourceBuilder().type(HikariDataSource.class).url(url).build();
        replica.setPoolName("replica");
        replica.setReadOnly(true);
        replica.setMaximumPoolSize(5);
        replica.setConnectionTimeout(1000);       // a missing standby costs a request one second, then the guard steps in
        replica.setInitializationFailTimeout(-1); // the service starts without the standby
        replica.setMaxLifetime(Duration.ofMinutes(5).toMillis()); // connections that fell back to the primary (the URL
                                                                  // lists it second) return to the standby soon
        return new ReadReplica(primary, replica, maxLag);
    }

    // Flyway, Hibernate and everything else get this one. It sends Flyway and startup work to the primary (no request).
    @Bean
    DataSource dataSource(ReadReplica readReplica) {
        return new LazyConnectionDataSourceProxy(readReplica.router());
    }

    // By default Spring keeps a request's first connection for the whole request (open-session-in-view). Then a request
    // that read on the standby and writes next would send the write to the standby, which refuses it. Released after
    // each transaction instead, each transaction picks its own database.
    @Bean
    HibernatePropertiesCustomizer releaseConnectionAfterTransaction() {
        return properties -> properties.put("hibernate.connection.handling_mode",
                PhysicalConnectionHandlingMode.DELAYED_ACQUISITION_AND_RELEASE_AFTER_TRANSACTION);
    }

    // /actuator/health/replica: where visitors' reads go and why. Always UP: a missing standby only moves reads to the
    // primary, so it must not make Swarm restart the service.
    @Bean
    HealthIndicator replicaHealthIndicator(ReadReplica readReplica) {
        return () -> Health.up()
                .withDetail("visitorReads", readReplica.fresh() ? "replica" : "primary")
                .withDetail("replica", readReplica.state())
                .build();
    }
}
