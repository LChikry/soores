package com.soores.iam.internal;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

// soores.rate-limit.* in application.yaml: operational settings, changeable without touching code (NFR-MNT-04).
@ConfigurationProperties("soores.rate-limit")
record RateLimits(Limit failedSignInsPerEmail, Limit signInsPerClient, Limit signUpsPerClient) {

    // At most `attempts` in any `window`; the allowance comes back gradually, not all at once.
    record Limit(int attempts, Duration window) {}
}
