package com.soores.iam.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.shared.Role;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.List;

// What the browser gets back about the signed-in user. The password hash is left out on purpose.
public record UserResponse(@Schema(requiredMode = REQUIRED) String id, @Schema(requiredMode = REQUIRED) String username,
                           @Schema(requiredMode = REQUIRED) String firstName, String middleName, String lastName,
                           @Schema(requiredMode = REQUIRED) String email, @Schema(requiredMode = REQUIRED) Role role,
                           String bio, String avatarUrl, @Schema(requiredMode = REQUIRED) List<String> links,
                           @Schema(requiredMode = REQUIRED) UserStatus status,
                           @Schema(requiredMode = REQUIRED) Instant createdAt) {

    static UserResponse from(User u) {
        return new UserResponse(u.getId(), u.getUsername(), u.getFirstName(), u.getMiddleName(), u.getLastName(),
                u.getEmail(), u.getRole(), u.getBio(), u.getAvatarUrl(), u.getLinks(), u.getStatus(), u.getCreatedAt());
    }
}
