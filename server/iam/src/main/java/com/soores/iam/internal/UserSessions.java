package com.soores.iam.internal;

import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.stereotype.Component;

// Ends a user's sessions (in Redis, shared by every service), so a ban or a role change takes effect at once.
// The session's principal name is the user id (see UserService.loadUserByUsername).
@Component
public class UserSessions {

    private final FindByIndexNameSessionRepository<?> sessions;

    UserSessions(FindByIndexNameSessionRepository<?> sessions) {
        this.sessions = sessions;
    }

    public void endAll(String userId) {
        sessions.findByPrincipalName(userId).keySet().forEach(sessions::deleteById);
    }
}
