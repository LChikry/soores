package com.soores.shared;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

// soores.rate-limit.* in application.yaml: operational settings, changeable without touching code (NFR-MNT-04).
// Per-user limits against automated abuse (NFR-SEC-13): votes, comments, reports, guide and path saves.
@ConfigurationProperties("soores.rate-limit")
public record RateLimits(Limit failedSignInsPerEmail, Limit signInsPerClient, Limit signUpsPerClient,
                         Limit votesPerUser, Limit commentsPerUser, Limit reportsPerUser, Limit curationSavesPerUser) {

    // At most `attempts` in any `window`; the allowance comes back gradually, not all at once.
    public record Limit(int attempts, Duration window) {}
}
