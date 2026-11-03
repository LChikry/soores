package com.soores.iam.internal;

import io.swagger.v3.oas.annotations.Operation;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/sessions")
public class SessionController {
    record SignInRequest(@NotBlank @Size(max = 255) String email, @NotBlank @Size(max = 255) String password) {}

    private final AuthenticationManager authenticationManager;
    private final UserService users;
    private final SecurityContextRepository contexts = new HttpSessionSecurityContextRepository();

    public SessionController(AuthenticationManager authenticationManager, UserService users) {
        this.authenticationManager = authenticationManager;
        this.users = users;
    }

    // Sign in. A wrong email or password throws here, and ErrorHandler answers 401.
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(operationId = "signIn")
    public UserResponse signIn(@Valid @RequestBody SignInRequest body,
                               HttpServletRequest request, HttpServletResponse response) {
        Authentication authentication = authenticationManager.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(body.email(), body.password()));

        // Session fixation: an id that existed before sign-in must not stay valid after it.
        if (request.getSession(false) != null) {
            request.changeSessionId();
        }
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        contexts.saveContext(context, request, response); // stored in PostgreSQL by Spring Session

        return UserResponse.from(users.get(authentication.getName()));
    }

    // Sign out: deletes the session row, so the cookie stops working everywhere.
    @DeleteMapping("/current")
    @Operation(operationId = "signOut")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void signOut(Authentication authentication, HttpServletRequest request, HttpServletResponse response) {
        new SecurityContextLogoutHandler().logout(request, response, authentication);
    }
}
