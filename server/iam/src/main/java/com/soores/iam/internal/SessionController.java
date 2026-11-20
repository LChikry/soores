package com.soores.iam.internal;

import io.swagger.v3.oas.annotations.Operation;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import com.soores.shared.ApiException;
import com.soores.shared.AttemptLimiter;
import com.soores.shared.RateLimits;
import java.util.Map;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/sessions")
public class SessionController {
    record SignInRequest(@NotBlank @Size(min = 1, max = 255) String email, @NotBlank @Size(min = 1, max = 255) String password) {}

    private final AuthenticationManager authenticationManager;
    private final UserService users;
    private final SessionStarter sessions;
    private final AttemptLimiter limiter;
    private final RateLimits limits;

    public SessionController(AuthenticationManager authenticationManager, UserService users, SessionStarter sessions,
                             AttemptLimiter limiter, RateLimits limits) {
        this.authenticationManager = authenticationManager;
        this.users = users;
        this.sessions = sessions;
        this.limiter = limiter;
        this.limits = limits;
    }

    // Sign in. A wrong email or password throws here, and ErrorHandler answers 401.
    // Brute force (NFR-SEC-08): an account takes a few wrong passwords per window, whatever address they come from,
    // and one client (IP address) a few dozen sign-ins. Over either limit: 429, and the password isn't even checked.
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(operationId = "signIn")
    public UserResponse signIn(@Valid @RequestBody SignInRequest body,
                               HttpServletRequest request, HttpServletResponse response) {
        String emailKey = "sign-in email " + UserService.normalizeEmail(body.email());
        limiter.take("sign-in client " + request.getRemoteAddr(), limits.signInsPerClient());
        // Counted before the password is checked, so parallel attempts can't all slip past the limit while the
        // first ones are still being checked. A right password gives the attempt back: only failures add up.
        // Unknown emails count too, so the answer gives no hint whether an account exists.
        limiter.take(emailKey, limits.failedSignInsPerEmail());

        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(body.email(), body.password()));
        } catch (LockedException e) {
            // Only thrown once the password was right (see SecurityConfig): the owner learns why, nobody else.
            limiter.giveBack(emailKey, limits.failedSignInsPerEmail());
            String reason = users.banReasonByEmail(body.email());
            throw new ApiException(HttpStatus.FORBIDDEN, "banned", "This account is banned", Map.of("reason", reason));
        }
        limiter.giveBack(emailKey, limits.failedSignInsPerEmail());
        sessions.start(authentication, request, response);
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
