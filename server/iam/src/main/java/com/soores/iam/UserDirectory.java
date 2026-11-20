package com.soores.iam;

import com.soores.iam.internal.UserRepository;
import com.soores.shared.UserSummary;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// What iam shows about a user (GET /users/{id}). The other services build the same summary from their copy of the
// iam-users stream (User's @Source), so they never call iam.
@Service
public class UserDirectory {

    private final UserRepository users;

    public UserDirectory(UserRepository users) {
        this.users = users;
    }

    @Transactional(readOnly = true)
    public Optional<UserSummary> find(String id) {
        return users.findById(id).map(u -> UserSummary.of(u.getId(), u.getUsername(), u.getFirstName(),
                u.getLastName(), u.getAvatarUrl(), u.getCreatedAt()));
    }
}
