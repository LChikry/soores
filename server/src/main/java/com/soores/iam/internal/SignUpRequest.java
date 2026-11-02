package com.soores.iam.internal;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

// What the browser sends for POST /api/v1/users.
public record SignUpRequest(
        @NotBlank @Pattern(regexp = "[A-Za-z0-9_.-]{3,30}",
                message = "must be 3 to 30 letters, digits, dots, dashes or underscores") String username,
        @NotBlank @Size(max = 100) String firstName,
        @Size(max = 100) String middleName,      // optional
        @Size(max = 100) String lastName,        // optional
        @NotBlank @Email @Size(max = 255) String email,
        @NotBlank @Size(min = 8, max = 72) String password) {
}
