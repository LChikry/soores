package com.soores.iam.internal;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

// What the browser sends for POST /api/v1/users. The web app validates the same rules first, with zod schemas
// generated from these annotations: hence ^...$ (a JavaScript pattern matches anywhere in the text unless anchored)
// and min = 1 beside @NotBlank (OpenAPI only sees the @Size, and @Size alone says min 0).
public record SignUpRequest(
        @NotBlank @Pattern(regexp = "^[A-Za-z0-9_.-]{3,30}$",
                message = "must be 3 to 30 letters, digits, dots, dashes or underscores") String username,
        @NotBlank @Size(min = 1, max = 100) String firstName,
        @Size(max = 100) String middleName,      // optional
        @Size(max = 100) String lastName,        // optional
        @NotBlank @Email @Size(min = 1, max = 255) String email,
        @NotBlank @Size(min = 8, max = 72) String password) {
}
