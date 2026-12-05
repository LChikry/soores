package com.soores;

import static org.assertj.core.api.Assertions.assertThat;

import com.github.dockerjava.api.DockerClient;
import com.soores.resources.internal.metadata.MetadataFetchers;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import jakarta.persistence.PersistenceContext;
import java.net.http.HttpResponse;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.Callable;
import org.awaitility.Awaitility;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.orm.jpa.EntityManagerHolder;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.session.Session;
import org.springframework.session.SessionRepository;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.testcontainers.DockerClientFactory;
import org.testcontainers.containers.GenericContainer;

// The read replica (shared ReadReplica, README "Database replica") on a real primary and hot standby (TestReplica):
// which work the standby serves, read-your-writes for signed-in users, the lag guard, a standby that stops answering,
// and the stack's db-entrypoint.sh (cloning, refusing a second primary). `SELECT pg_is_in_recovery()` tells the two
// apart: true on the standby.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "soores.datasource.replica.max-lag=1s")
@Import(TestReplica.class)
class ReadReplicaTests {

    @MockitoBean
    MetadataFetchers fetchers;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    SessionRepository<? extends Session> sessions;

    @Autowired
    PlatformTransactionManager transactions;

    @Autowired
    EntityManagerFactory entityManagerFactory;

    @PersistenceContext
    EntityManager entityManager;

    @LocalServerPort
    int port;

    @DynamicPropertySource
    static void databases(DynamicPropertyRegistry registry) {
        TestReplica.properties(registry);
    }

    // The lag guard checks the standby every 2 s; visitors' reads start on the primary until it has.
    @BeforeEach
    void standbyInUse() {
        await(() -> onStandby("GET", false, true));
    }

    @Test
    void visitorsReadTheStandbyEverythingElseThePrimary() throws Exception {
        assertThat(onStandby("GET", false, true)).as("a visitor's read-only GET").isTrue();
        assertThat(onStandby("HEAD", false, true)).as("HEAD too").isTrue();
        assertThat(onStandby("GET", true, true)).as("a signed-in user reads their own writes").isFalse();
        assertThat(onStandby("POST", false, true)).as("a request that writes").isFalse();
        assertThat(onStandby("GET", false, false)).as("a read-write transaction").isFalse();
        assertThat(onStandby(null, false, true)).as("outside a request: listeners, sinks, jobs").isFalse();

        // Flyway migrated the primary, and its history reached the standby through replication.
        assertThat(count(TestReplica.REPLICA, "SELECT count(*) FROM flyway_schema_history"))
                .isPositive()
                .isEqualTo(count(TestReplica.PRIMARY, "SELECT count(*) FROM flyway_schema_history"));
    }

    // Open-session-in-view keeps one EntityManager for the whole request. Its connection is released after each
    // transaction (ReadReplicaConfig), so a write after a read on the standby goes to the primary. Kept, the write
    // would go to the standby, which refuses it.
    @Test
    void aRequestWritesOnThePrimaryAfterReadingTheStandby() {
        bindRequest("GET", false);
        TransactionSynchronizationManager.bindResource(entityManagerFactory,
                new EntityManagerHolder(entityManagerFactory.createEntityManager()));
        try {
            assertThat(inTransaction(true, () -> nativeQuery("SELECT pg_is_in_recovery()"))).isEqualTo(true);
            // txid_current() needs a transaction id: a standby can't give one.
            assertThat(inTransaction(false, () -> nativeQuery("SELECT txid_current() > 0 AND NOT pg_is_in_recovery()")))
                    .isEqualTo(true);
        } finally {
            ((EntityManagerHolder) TransactionSynchronizationManager.unbindResource(entityManagerFactory))
                    .getEntityManager().close();
            unbindRequest();
        }
    }

    // End to end through HTTP: the contributor sees their resource at once (primary), a visitor as soon as it has
    // replicated (standby), and the standby really serves the visitors' requests.
    @Test
    void signedInUsersReadTheirOwnWritesVisitorsReadTheStandby() throws Exception {
        TestUsers.Account author = TestUsers.signedIn(port, jdbc, sessions);
        String id = TestContent.publishResource(author, fetchers, "Replicated", "article");
        assertThat(author.browser().get("/api/v1/resources/" + id).statusCode()).isEqualTo(200);
        TestUsers.eventually(() -> new TestBrowser(port).get("/api/v1/resources/" + id).statusCode() == 200);

        long before = commits(TestReplica.REPLICA);
        TestBrowser visitor = new TestBrowser(port);
        for (int i = 0; i < 20; i++) {
            assertThat(visitor.get("/api/v1/resources/" + id).statusCode()).isEqualTo(200);
        }
        await(() -> commits(TestReplica.REPLICA) - before >= 20); // statistics are flushed within a second

        // A moderator's POST writes the entry and reads it back in a second, read-only transaction: on the primary.
        TestUsers.Account moderator = TestUsers.signedIn(port, jdbc, sessions, "MODERATOR");
        HttpResponse<String> blocked = moderator.browser().post("/api/v1/moderation/blocklist",
                "{\"kind\":\"HOST\",\"value\":\"replica-test.example\",\"reason\":\"test\"}");
        assertThat(blocked.statusCode()).isEqualTo(201);
        assertThat(TestBrowser.json(blocked).get("value").asString()).isEqualTo("replica-test.example");
    }

    @Test
    void aLaggingStandbySendsVisitorsToThePrimary() throws Exception {
        jdbc.execute("CREATE TABLE IF NOT EXISTS replica_probe (n int)");
        await(() -> count(TestReplica.REPLICA, "SELECT count(*) FROM pg_tables WHERE tablename = 'replica_probe'") == 1);
        execute(TestReplica.REPLICA, "SELECT pg_wal_replay_pause()");
        try {
            jdbc.update("INSERT INTO replica_probe VALUES (1)");
            // More than max-lag (1 s) behind: the guard sends visitors' reads to the primary, which has the row.
            await(() -> !onStandby("GET", false, true));
            assertThat(inRequest("GET", false, () -> inTransaction(true,
                    () -> jdbc.queryForObject("SELECT count(*) FROM replica_probe", Long.class)))).isEqualTo(1L);
        } finally {
            execute(TestReplica.REPLICA, "SELECT pg_wal_replay_resume()");
        }
        await(() -> onStandby("GET", false, true));
    }

    // A standby that stops answering (paused: connections hang, the worst case) costs at most the requests already
    // waiting on it; then visitors read the primary, and go back to the standby once it answers again.
    @Test
    void aStandbyThatStopsAnsweringSendsVisitorsToThePrimary() throws Exception {
        DockerClient docker = DockerClientFactory.instance().client();
        String standby = TestReplica.REPLICA.getContainerId();
        docker.pauseContainerCmd(standby).exec();
        try {
            await(() -> !onStandby("GET", false, true));
            assertThat(new TestBrowser(port).get("/api/v1/subjects").statusCode()).isEqualTo(200);
        } finally {
            docker.unpauseContainerCmd(standby).exec();
        }
        await(() -> onStandby("GET", false, true));
    }

    // db-entrypoint.sh: a node that was a primary refuses to start while its peer is a primary (after a promote), so
    // the data is never split between two primaries.
    @Test
    void anOldPrimaryRefusesToStartNextToANewOne() throws Exception {
        DockerClient docker = DockerClientFactory.instance().client();
        try (GenericContainer<?> old = TestReplica.node("old-primary", "fence-peer", "old_primary", "primary");
             GenericContainer<?> promoted = TestReplica.node("fence-peer", "nobody", "fence_peer", "primary")) {
            old.start(); // no peer yet: a fresh primary
            docker.stopContainerCmd(old.getContainerId()).exec();
            promoted.start(); // the peer is now a primary
            docker.startContainerCmd(old.getContainerId()).exec();
            await(() -> !docker.inspectContainerCmd(old.getContainerId()).exec().getState().getRunning());
            assertThat(docker.inspectContainerCmd(old.getContainerId()).exec().getState().getExitCodeLong())
                    .isEqualTo(1L);
            assertThat(old.getLogs()).contains("FENCED");
        }
    }

    // Whether a transaction (read-only or not), in a request with this method (null: no request), by a visitor or a
    // signed-in user, runs on the standby.
    private boolean onStandby(String method, boolean signedIn, boolean readOnly) {
        Callable<Boolean> probe = () -> inTransaction(readOnly,
                () -> jdbc.queryForObject("SELECT pg_is_in_recovery()", Boolean.class));
        try {
            return method == null ? probe.call() : inRequest(method, signedIn, probe);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private <T> T inRequest(String method, boolean signedIn, Callable<T> work) throws Exception {
        bindRequest(method, signedIn);
        try {
            return work.call();
        } finally {
            unbindRequest();
        }
    }

    private void bindRequest(String method, boolean signedIn) {
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(new MockHttpServletRequest(method, "/")));
        if (signedIn) {
            SecurityContextHolder.getContext().setAuthentication(
                    UsernamePasswordAuthenticationToken.authenticated("someone", null, List.of()));
        }
    }

    private void unbindRequest() {
        RequestContextHolder.resetRequestAttributes();
        SecurityContextHolder.clearContext();
    }

    private <T> T inTransaction(boolean readOnly, Callable<T> work) {
        TransactionTemplate transaction = new TransactionTemplate(transactions);
        transaction.setReadOnly(readOnly);
        return transaction.execute(status -> {
            try {
                return work.call();
            } catch (Exception e) {
                throw new IllegalStateException(e);
            }
        });
    }

    private Object nativeQuery(String sql) {
        return entityManager.createNativeQuery(sql).getSingleResult();
    }

    // Transactions committed in the content database of one node, as its statistics show them.
    private static long commits(GenericContainer<?> node) throws SQLException {
        return count(node, "SELECT xact_commit FROM pg_stat_database WHERE datname = current_database()");
    }

    private static long count(GenericContainer<?> node, String sql) throws SQLException {
        try (Connection connection = TestReplica.connect(node);
             Statement statement = connection.createStatement();
             ResultSet result = statement.executeQuery(sql)) {
            result.next();
            return result.getLong(1);
        }
    }

    private static void execute(GenericContainer<?> node, String sql) throws SQLException {
        try (Connection connection = TestReplica.connect(node); Statement statement = connection.createStatement()) {
            statement.execute(sql);
        }
    }

    // Failed attempts are retried: while the standby is paused, a read already waiting on it fails once.
    private static void await(Callable<Boolean> condition) {
        Awaitility.await().atMost(Duration.ofSeconds(30)).pollInterval(Duration.ofMillis(200)).ignoreExceptions()
                .until(condition);
    }
}
