package com.soores.users;

import com.soores.users.internal.UserView;
import com.soores.users.internal.UserViewRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// The name a notification shows for a user, read from notify's copy of iam-users (no call to iam).
@Service
public class UserNames {

    private final UserViewRepository users;

    UserNames(UserViewRepository users) {
        this.users = users;
    }

    // The first name, or the username, or "Someone" for an account we haven't heard of (yet, or any more).
    @Transactional(readOnly = true)
    public String of(String userId) {
        return users.findById(userId)
                .map(u -> u.getFirstName() != null && !u.getFirstName().isBlank() ? u.getFirstName() : u.getUsername())
                .orElse("Someone");
    }
}
