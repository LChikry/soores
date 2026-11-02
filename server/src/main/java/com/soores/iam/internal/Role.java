package com.soores.iam.internal;

// NFR-SEC-01. Every new account is a USER; moderator and administrator endpoints come after Release 1.
public enum Role {
    USER, MODERATOR, ADMINISTRATOR
}
