package com.soores.iam;

import java.time.Instant;

public record UserUnbanned(String userId, String reason, Instant at) {
}
