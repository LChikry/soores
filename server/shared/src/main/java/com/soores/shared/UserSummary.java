package com.soores.shared;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

// What anyone may see about a user, on every card and page: never the email or the role. iam builds it from its users
// table; content and community from their copy of the iam-users stream.
public record UserSummary(@Schema(requiredMode = REQUIRED) String id, @Schema(requiredMode = REQUIRED) String username,
                          @Schema(requiredMode = REQUIRED) String displayName, String avatarUrl,
                          @Schema(requiredMode = REQUIRED) Instant joinedAt) {

    // "Amina Kabbaj" -> "Amina K.": a full last name on every card is more than people need to share.
    public static UserSummary of(String id, String username, String firstName, String lastName, String avatarUrl,
                                 Instant joinedAt) {
        String displayName = lastName == null ? firstName : firstName + " " + lastName.charAt(0) + ".";
        return new UserSummary(id, username, displayName, avatarUrl, joinedAt);
    }
}
