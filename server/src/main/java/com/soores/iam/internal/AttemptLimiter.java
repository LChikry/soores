package com.soores.iam.internal;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.soores.shared.TooManyRequestsException;
import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import io.github.bucket4j.EstimationProbe;
import java.time.Duration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

// Token buckets (Bucket4j), one per key such as "sign-in email a@b.c". Kept in this server's memory: with several
// server copies, each counts on its own, which still caps guessing at a few attempts per copy.
@Component
@EnableConfigurationProperties(RateLimits.class)
class AttemptLimiter {

    // A bucket nobody touched for a day is full again anyway: forgetting it changes nothing.
    private final Cache<String, Bucket> buckets = Caffeine.newBuilder()
            .expireAfterAccess(Duration.ofDays(1))
            .maximumSize(1_000_000)
            .build();

    // Counts one attempt, or refuses it when the limit is reached.
    void take(String key, RateLimits.Limit limit) {
        ConsumptionProbe probe = bucket(key, limit).tryConsumeAndReturnRemaining(1);
        if (!probe.isConsumed()) {
            throw new TooManyRequestsException(Duration.ofNanos(probe.getNanosToWaitForRefill()));
        }
    }

    // Refuses when the limit is reached, without counting this attempt (failures are counted after the fact).
    void check(String key, RateLimits.Limit limit) {
        Bucket bucket = buckets.getIfPresent(key);
        if (bucket == null) return;
        EstimationProbe probe = bucket.estimateAbilityToConsume(1);
        if (!probe.canBeConsumed()) {
            throw new TooManyRequestsException(Duration.ofNanos(probe.getNanosToWaitForRefill()));
        }
    }

    void recordFailure(String key, RateLimits.Limit limit) {
        bucket(key, limit).tryConsume(1);
    }

    private Bucket bucket(String key, RateLimits.Limit limit) {
        return buckets.get(key, k -> Bucket.builder()
                .addLimit(Bandwidth.builder().capacity(limit.attempts()).refillGreedy(limit.attempts(), limit.window()).build())
                .build());
    }
}
