package com.soores.iam.internal;

// A BANNED account can't sign in and has no sessions (FR-MOD-03).
public enum UserStatus {
    ACTIVE, BANNED
}
