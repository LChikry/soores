package com.soores.shared;

import java.time.Duration;

// Thrown when a rate limit is reached; ErrorHandler answers 429 with a Retry-After header.
public class TooManyRequestsException extends RuntimeException {
    private final Duration retryAfter;

    public TooManyRequestsException(Duration retryAfter) {
        super("Too many attempts");
        this.retryAfter = retryAfter;
    }

    public Duration retryAfter() {
        return retryAfter;
    }
}
