package com.soores.shared;

// NFR-SEC-01. Every new account is a USER. Administrators promote users to MODERATOR; ADMINISTRATOR is granted only
// through configuration (soores.bootstrap-admins). Public: UserAdmin takes it.
public enum Role {
    USER, MODERATOR, ADMINISTRATOR
}
