package com.soores.iam;

import java.time.Instant;

// A moderator banned an account: its sessions are gone and it can't sign in.
public record UserBanned(String userId, String reason, Instant at) {
}
