package com.soores;

import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.time.Duration;
import java.util.Map;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.Network;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.utility.MountableFile;

// A database primary and its hot standby, for the read replica's tests: @Import(TestReplica.class), and
// TestReplica.properties(registry) in a @DynamicPropertySource. Both nodes start with the Swarm stack's own
// server/deploy/db-entrypoint.sh and pg_hba.conf, so the tests prove those too. Redis and Kafka as in TestInfrastructure.
@TestConfiguration(proxyBeanMethods = false)
class TestReplica {

    static final String USER = "content";
    static final String PASSWORD = "test-password";
    private static final Path DEPLOY = Path.of("..", "deploy").toAbsolutePath().normalize(); // from server/<service>

    static final Network NETWORK = Network.newNetwork();
    static final GenericContainer<?> PRIMARY = node("primary-db", "replica-db", "primary_db", "primary");
    static final GenericContainer<?> REPLICA = node("replica-db", "primary-db", "replica_db", "standby");

    // One node of a pair, as stack.yml runs it. PEER: the other node's name on the network.
    static GenericContainer<?> node(String name, String peer, String node, String role) {
        return new GenericContainer<>("postgres:18")
                .withNetwork(NETWORK)
                .withNetworkAliases(name)
                .withEnv(Map.of("POSTGRES_DB", USER, "POSTGRES_USER", USER, "POSTGRES_PASSWORD", PASSWORD,
                        "REPLICATION_PASSWORD", "replication-password", "PEER", peer, "NODE", node, "ROLE", role))
                .withCopyFileToContainer(MountableFile.forHostPath(DEPLOY.resolve("db-entrypoint.sh")),
                        "/etc/soores/db-entrypoint.sh")
                .withCopyFileToContainer(MountableFile.forHostPath(DEPLOY.resolve("pg_hba.conf")),
                        "/etc/soores/pg_hba.conf")
                .withCreateContainerCmdModifier(cmd -> cmd.withEntrypoint("bash", "/etc/soores/db-entrypoint.sh"))
                .withCommand("postgres", "-c", "fsync=off")
                .withExposedPorts(5432)
                // Over TCP: while a new primary initializes, its temporary server only listens on a local socket.
                .waitingFor(Wait.forSuccessfulCommand("pg_isready -q -h 127.0.0.1 -U " + USER + " -d " + USER)
                        .withStartupTimeout(Duration.ofMinutes(2)));
    }

    // The primary starts first (its peer doesn't exist yet: a fresh install); the standby then clones it.
    static synchronized void start() {
        if (!PRIMARY.isRunning()) PRIMARY.start();
        if (!REPLICA.isRunning()) REPLICA.start();
    }

    static String jdbcUrl(GenericContainer<?> node) {
        return "jdbc:postgresql://%s:%d/%s".formatted(node.getHost(), node.getMappedPort(5432), USER);
    }

    // As stack.yml: writes find the primary; visitors' reads try the standby first, then the primary. Short timeouts,
    // so a paused standby is given up on quickly.
    static void properties(DynamicPropertyRegistry registry) {
        start();
        String hosts = "%s:%d,%s:%d".formatted(PRIMARY.getHost(), PRIMARY.getMappedPort(5432), REPLICA.getHost(),
                REPLICA.getMappedPort(5432));
        String replicaFirst = "%s:%d,%s:%d".formatted(REPLICA.getHost(), REPLICA.getMappedPort(5432),
                PRIMARY.getHost(), PRIMARY.getMappedPort(5432));
        registry.add("spring.datasource.url",
                () -> "jdbc:postgresql://" + hosts + "/" + USER + "?targetServerType=primary&connectTimeout=2");
        registry.add("spring.datasource.username", () -> USER);
        registry.add("spring.datasource.password", () -> PASSWORD);
        registry.add("soores.datasource.replica.url", () -> "jdbc:postgresql://" + replicaFirst + "/" + USER
                + "?targetServerType=preferSecondary&connectTimeout=2&loginTimeout=3&socketTimeout=3");
    }

    // A connection straight to one node, past the application's routing.
    static Connection connect(GenericContainer<?> node) throws SQLException {
        return DriverManager.getConnection(jdbcUrl(node), USER, PASSWORD);
    }

    @Bean
    @ServiceConnection(name = "redis")
    GenericContainer<?> redis() {
        return new GenericContainer<>("redis:8").withExposedPorts(6379);
    }

    @Bean
    static BeanFactoryPostProcessor microhooksBroker() {
        return TestInfrastructure.microhooksBroker(); // the same Kafka for every context in this JVM
    }
}
