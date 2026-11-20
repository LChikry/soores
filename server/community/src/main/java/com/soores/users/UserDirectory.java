package com.soores.users;

import com.soores.shared.UserSummary;
import com.soores.users.internal.UserView;
import com.soores.users.internal.UserViewRepository;
import java.util.Collection;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// What community knows about users, read from its copy of the iam-users stream (no call to iam).
@Service
public class UserDirectory {

    private final UserViewRepository users;

    public UserDirectory(UserViewRepository users) {
        this.users = users;
    }

    // One query for a whole page of comments. Ids of deleted accounts are simply missing from the map.
    @Transactional(readOnly = true)
    public Map<String, UserSummary> findAll(Collection<String> ids) {
        return users.findAllById(ids).stream()
                .map(u -> UserSummary.of(u.getId(), u.getUsername(), u.getFirstName(), u.getLastName(),
                        u.getAvatarUrl(), u.getCreatedAt()))
                .collect(Collectors.toMap(UserSummary::id, Function.identity()));
    }

    // A banned account may not vote or comment, even if a session slipped through.
    @Transactional(readOnly = true)
    public boolean isBanned(String id) {
        return users.findById(id).map(UserView::isBanned).orElse(false);
    }
}
