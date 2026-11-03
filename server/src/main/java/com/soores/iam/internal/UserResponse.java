package com.soores.iam.internal;

import java.time.Instant;

// What the browser gets back about a user. The password hash is left out on purpose.
public record UserResponse(String id, String username, String firstName, String middleName, String lastName,
                           String email, Role role, Instant createdAt) {

    static UserResponse from(User u) {
        return new UserResponse(u.getId(), u.getUsername(), u.getFirstName(), u.getMiddleName(), u.getLastName(),
                u.getEmail(), u.getRole(), u.getCreatedAt());
    }
}
