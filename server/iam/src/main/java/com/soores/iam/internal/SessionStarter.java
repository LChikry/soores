package com.soores.iam.internal;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.stereotype.Component;

// Signs the browser in: stores who it is in its session (PostgreSQL, through Spring Session). Sign-in and sign-up.
@Component
class SessionStarter {

    private final SecurityContextRepository contexts = new HttpSessionSecurityContextRepository();

    void start(Authentication authentication, HttpServletRequest request, HttpServletResponse response) {
        // Session fixation: an id that existed before sign-in must not stay valid after it.
        if (request.getSession(false) != null) {
            request.changeSessionId();
        }
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        contexts.saveContext(context, request, response);
    }
}
