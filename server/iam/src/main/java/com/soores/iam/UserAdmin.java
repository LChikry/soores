package com.soores.iam;

import com.soores.iam.internal.User;
import com.soores.iam.internal.UserRepository;
import com.soores.iam.internal.UserSessions;
import com.soores.shared.Role;
import java.time.Instant;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

// What staff may do to an account (FR-MOD-03, FR-ADM-01). Moderation calls ban/unban; iam's admin endpoints call
// setRole. It doesn't check who is asking: the caller does (URL rules, NFR-SEC-01). Ban and role change end the
// user's sessions, so they take effect at once.
@Service
public class UserAdmin {

    private final UserRepository users;
    private final UserSessions sessions;
    private final ApplicationEventPublisher events;

    public UserAdmin(UserRepository users, UserSessions sessions, ApplicationEventPublisher events) {
        this.users = users;
        this.sessions = sessions;
        this.events = events;
    }

    @Transactional
    public void ban(String userId, String reason) {
        User user = get(userId);
        Instant now = Instant.now();
        user.ban(reason, now);
        sessions.endAll(userId);
        events.publishEvent(new UserBanned(userId, reason, now));
    }

    @Transactional
    public void unban(String userId, String reason) {
        User user = get(userId);
        user.unban();
        events.publishEvent(new UserUnbanned(userId, reason, Instant.now()));
    }

    @Transactional
    public void setRole(String userId, Role role) {
        User user = get(userId);
        if (user.getRole() != role) {
            user.setRole(role);
            sessions.endAll(userId); // the old sessions carry the old role
        }
    }

    @Transactional(readOnly = true)
    public Role roleOf(String userId) {
        return get(userId).getRole();
    }

    private User get(String userId) {
        return users.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }
}
