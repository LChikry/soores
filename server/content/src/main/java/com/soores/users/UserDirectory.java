package com.soores.users;

import com.soores.shared.Role;
import com.soores.shared.UserSummary;
import com.soores.users.internal.UserView;
import com.soores.users.internal.UserViewRepository;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// What content's modules know about users, read from content's copy of the iam-users stream (no call to iam).
// Never the email: iam doesn't share it.
@Service
public class UserDirectory {

    // The public profile page's own fields (FR-CNT-02); catalog adds the contribution counts.
    public record PublicProfile(UserSummary summary, String bio, List<String> links) {}

    private final UserViewRepository users;

    public UserDirectory(UserViewRepository users) {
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

    // A banned account may not report, even if a session slipped through.
    @Transactional(readOnly = true)
    public boolean isBanned(String id) {
        return users.findById(id).map(UserView::isBanned).orElse(false);
    }

    // For moderation's ban rules (nobody bans an administrator; only administrators ban moderators).
    @Transactional(readOnly = true)
    public Optional<Role> roleOf(String id) {
        return users.findById(id).map(u -> Role.valueOf(u.getRole()));
    }

    private static UserSummary summary(UserView u) {
        return UserSummary.of(u.getId(), u.getUsername(), u.getFirstName(), u.getLastName(), u.getAvatarUrl(),
                u.getCreatedAt());
    }
}
