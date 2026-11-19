package com.soores.iam;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.iam.internal.User;
import com.soores.iam.internal.UserRepository;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// The only iam class other modules may read: what anyone may see about a user. Never the email or the role.
@Service
public class UserDirectory {
    public record UserSummary(@Schema(requiredMode = REQUIRED) String id, @Schema(requiredMode = REQUIRED) String username,
                              @Schema(requiredMode = REQUIRED) String displayName, String avatarUrl,
                              @Schema(requiredMode = REQUIRED) Instant joinedAt) {}

    // The public profile page's own fields (FR-CNT-02); catalog adds the contribution counts.
    public record PublicProfile(UserSummary summary, String bio, List<String> links) {}

    private final UserRepository users;

    public UserDirectory(UserRepository users) {
        this.users = users;
    }

    @Transactional(readOnly = true)
    public Optional<UserSummary> find(String id) {
        return users.findById(id).map(UserDirectory::summary);
    }

    // One query for a whole page of cards. Ids of deleted accounts are simply missing from the map.
    @Transactional(readOnly = true)
    public Map<String, UserSummary> findAll(Collection<String> ids) {
        return users.findAllById(ids).stream()
                .map(UserDirectory::summary)
                .collect(Collectors.toMap(UserSummary::id, Function.identity()));
    }

    @Transactional(readOnly = true)
    public Optional<PublicProfile> findProfile(String username) {
        return users.findByUsernameIgnoreCase(username.trim())
                .map(u -> new PublicProfile(summary(u), u.getBio(), u.getLinks()));
    }

    // A banned account may not vote, comment or report, even if a session slipped through.
    @Transactional(readOnly = true)
    public boolean isBanned(String id) {
        return users.findById(id).map(User::isBanned).orElse(false);
    }

    // "Amina Kabbaj" -> "Amina K.": a full last name on every card is more than people need to share.
    private static UserSummary summary(User u) {
        String displayName = u.getLastName() == null
                ? u.getFirstName()
                : u.getFirstName() + " " + u.getLastName().charAt(0) + ".";
        return new UserSummary(u.getId(), u.getUsername(), displayName, u.getAvatarUrl(), u.getCreatedAt());
    }
}
