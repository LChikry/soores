package com.soores.shared;

import com.zaxxer.hikari.HikariDataSource;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Duration;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.datasource.AbstractDataSource;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

// A service's database as two connection pools: the primary, and a hot standby that streams from it
// (stack.yml: content-db-replica). Only a visitor's read goes to the standby; see visitorRead() for the rule and why.
// A lag guard sends those reads to the primary too while the standby is unreachable or too far behind.
final class ReadReplica implements AutoCloseable {

    private static final Logger log = LoggerFactory.getLogger(ReadReplica.class);

    // Whether the pool reached the standby, and how far it is behind, in seconds: 0 once it has replayed everything it
    // received. NULL: unknown yet.
    private static final String LAG = """
            SELECT pg_is_in_recovery(), CASE
                WHEN NOT pg_is_in_recovery() THEN 0 -- the pool reached a primary: the standby is down, or was promoted
                WHEN pg_last_wal_receive_lsn() = pg_last_wal_replay_lsn() THEN 0
                ELSE extract(epoch FROM now() - pg_last_xact_replay_timestamp())
            END""";

    private final HikariDataSource primary;
    private final HikariDataSource replica;
    private final double maxLagSeconds;
    private long lastRebalance = System.nanoTime();
    private final ScheduledExecutorService guard =
            Executors.newSingleThreadScheduledExecutor(Thread.ofPlatform().daemon().name("replica-lag-guard").factory());
    private volatile boolean fresh; // false until the first check: reads start on the primary
    private static final String NOT_CHECKED = "not checked yet";
    private volatile String state = NOT_CHECKED;

    ReadReplica(HikariDataSource primary, HikariDataSource replica, Duration maxLag) {
        this.primary = primary;
        this.replica = replica;
        this.maxLagSeconds = maxLag.toMillis() / 1000.0;
        guard.scheduleWithFixedDelay(this::check, 0, 2, TimeUnit.SECONDS);
    }

    // The DataSource the application uses. Behind LazyConnectionDataSourceProxy, it's asked for a connection when a
    // transaction runs its first statement, so the transaction's read-only flag is already known.
    DataSource router() {
        return new AbstractDataSource() {
            @Override
            public Connection getConnection() throws SQLException {
                if (visitorRead() && fresh) {
                    try {
                        return replica.getConnection();
                    } catch (SQLException e) {
                        stale("unreachable (" + e.getMessage() + ")");
                    }
                }
                return primary.getConnection();
            }

            @Override
            public Connection getConnection(String username, String password) throws SQLException {
                return primary.getConnection(username, password);
            }
        };
    }

    // The standby may be a few milliseconds behind the primary. Only a visitor can't tell: they never wrote what they
    // read. So the standby serves a read-only transaction, in a GET or HEAD request, from someone who isn't signed in.
    // Everything else reads the primary:
    // - a signed-in user, who must see what they just did (a new draft, a moderator's edit, a guide's version);
    // - a request that writes (POST /moderation/blocklist reads its own new row back);
    // - work outside a request: Microhooks sinks, Modulith listeners (the index reads the row an event just
    //   committed), scheduled jobs, Flyway, startup.
    static boolean visitorRead() {
        if (!TransactionSynchronizationManager.isCurrentTransactionReadOnly()) {
            return false;
        }
        if (!(RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes request)) {
            return false;
        }
        String method = request.getRequest().getMethod();
        if (!HttpMethod.GET.matches(method) && !HttpMethod.HEAD.matches(method)) {
            return false;
        }
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth == null || auth instanceof AnonymousAuthenticationToken || !auth.isAuthenticated();
    }

    boolean fresh() {
        return fresh;
    }

    String state() {
        return state;
    }

    void check() {
        try (Connection connection = replica.getConnection();
             Statement statement = connection.createStatement();
             ResultSet lag = statement.executeQuery(LAG)) {
            lag.next();
            if (!lag.getBoolean(1)) {
                rebalance();
            }
            double seconds = lag.getDouble(2);
            if (lag.wasNull()) {
                stale("lag unknown (nothing replayed yet)");
            } else if (seconds > maxLagSeconds) {
                stale("%.1f s behind".formatted(seconds));
            } else {
                synchronized (this) {
                    if (!fresh) {
                        log.info("Visitors' reads go to the database replica");
                    }
                    fresh = true;
                    state = "up to date";
                }
            }
        } catch (SQLException | RuntimeException e) {
            stale("unreachable (" + e.getMessage() + ")");
        }
    }

    // The pool's URL lists the primary after the standby, so while the standby was down the pool connected to the
    // primary, and those connections would stay for their whole lifetime (5 min). Replaced at most every 30 s, new ones
    // try the standby first: visitors' reads come back to it soon after it does. (After a promote, the only node left is
    // the primary, and the replacements land there again.)
    private void rebalance() {
        if (System.nanoTime() - lastRebalance > Duration.ofSeconds(30).toNanos() && replica.getHikariPoolMXBean() != null) {
            replica.getHikariPoolMXBean().softEvictConnections();
            lastRebalance = System.nanoTime();
        }
    }

    private synchronized void stale(String why) {
        if (fresh || state.equals(NOT_CHECKED)) { // once per switch, not every 2 s while it lasts
            log.warn("Visitors' reads go to the primary: the database replica is {}", why);
        }
        fresh = false;
        state = why;
    }

    @Override
    public void close() {
        guard.shutdownNow();
        replica.close();
        primary.close();
    }
}
