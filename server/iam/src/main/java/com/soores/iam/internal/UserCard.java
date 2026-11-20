package com.soores.iam.internal;

import com.soores.shared.Role;
import io.microhooks.source.Projection;
import java.time.Instant;
import java.util.List;

// What iam shares about a user on the iam-users stream: need-to-know, so never the email or the password hash. The role
// and status let moderation (content) enforce its ban rules; bio and links feed the public profile page.
@Projection
record UserCard(String id, String username, String firstName, String lastName, String avatarUrl, String bio,
                List<String> links, Role role, UserStatus status, Instant createdAt) {
}
