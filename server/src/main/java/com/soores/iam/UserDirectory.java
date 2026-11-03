package com.soores.iam;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.iam.internal.User;
import com.soores.iam.internal.UserRepository;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// The only iam class other modules may call: what anyone may see about a user. Never the email or the role.
@Service
public class UserDirectory {
    public record UserSummary(@Schema(requiredMode = REQUIRED) String id, @Schema(requiredMode = REQUIRED) String username,
                              @Schema(requiredMode = REQUIRED) String displayName, String avatarUrl,
                              @Schema(requiredMode = REQUIRED) Instant joinedAt) {}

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

    // "Amina Kabbaj" -> "Amina K.": a full last name on every card is more than people need to share.
    private static UserSummary summary(User u) {
        String displayName = u.getLastName() == null
                ? u.getFirstName()
                : u.getFirstName() + " " + u.getLastName().charAt(0) + ".";
        return new UserSummary(u.getId(), u.getUsername(), displayName, null, u.getCreatedAt());
    }
}
