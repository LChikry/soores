package com.soores.shared;

import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

// Who is making this request. Lets any module know the user without depending on iam.
public final class CurrentUser {

    private CurrentUser() {
    }

    public static String id() {
        String id = idOrNull();
        if (id == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in first");
        }
        return id;
    }

    // Public endpoints still read the session when there is one (myVote, the author's own drafts...): null for a visitor.
    public static String idOrNull() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || authentication instanceof AnonymousAuthenticationToken) {
            return null;
        }
        return authentication.getName(); // the user's id, see UserService.loadUserByUsername
    }

    // Moderators and administrators see removed content and may act on anyone's content.
    public static boolean isModerator() {
        return hasRole("ROLE_MODERATOR") || hasRole("ROLE_ADMINISTRATOR");
    }

    public static boolean isAdministrator() {
        return hasRole("ROLE_ADMINISTRATOR");
    }

    private static boolean hasRole(String authority) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> authority.equals(a.getAuthority()));
    }
}
