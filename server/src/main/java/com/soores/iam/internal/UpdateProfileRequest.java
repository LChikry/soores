package com.soores.iam.internal;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

// PATCH /api/v1/users/me (FR-ACP-01). A field left out (null) stays as it is; "" clears lastName, bio and avatarUrl.
// Same rules as sign-up where the field is the same (see SignUpRequest on ^...$ and min = 1). Links and the avatar are
// https only: an http or javascript: link on a profile page is how phishing starts.
public record UpdateProfileRequest(
        @Size(min = 1, max = 100) String firstName,
        @Size(max = 100) String lastName,
        @Pattern(regexp = "^[A-Za-z0-9_.-]{3,30}$",
                message = "must be 3 to 30 letters, digits, dots, dashes or underscores") String username,
        @Size(max = 300) String bio,
        @Size(max = 2048) @Pattern(regexp = "^(https://\\S+)?$", message = "must be an https:// link") String avatarUrl,
        @Size(max = 5) List<@Size(min = 1, max = 2048) @Pattern(regexp = "^https://\\S+$",
                message = "must be an https:// link") String> links) {
}
