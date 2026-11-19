package com.soores.iam.internal;

import com.soores.iam.UserDirectory;
import com.soores.iam.UserDirectory.UserSummary;
import com.soores.shared.AttemptLimiter;
import com.soores.shared.CurrentUser;
import com.soores.shared.RateLimits;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/users")
public class UserController {

    private final UserService service;
    private final UserDirectory directory;
    private final SessionStarter sessions;
    private final AttemptLimiter limiter;
    private final RateLimits limits;

    public UserController(UserService service, UserDirectory directory, SessionStarter sessions, AttemptLimiter limiter,
                          RateLimits limits) {
        this.service = service;
        this.directory = directory;
        this.sessions = sessions;
        this.limiter = limiter;
        this.limits = limits;
    }

    // Sign up, and sign in as the new account (one request, no second password prompt).
    // Rate-limited per client against mass sign-ups (NFR-SEC-13).
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(operationId = "signUp", summary = "Create an account and sign in as it")
    public UserResponse signUp(@Valid @RequestBody SignUpRequest body,
                               HttpServletRequest request, HttpServletResponse response) {
        limiter.take("sign-up client " + request.getRemoteAddr(), limits.signUpsPerClient());
        User user = service.signUp(body);
        sessions.start(service.authenticated(user), request, response);
        return UserResponse.from(user);
    }

    @GetMapping("/me")
    @Operation(operationId = "getCurrentUser")
    public UserResponse me() {
        return UserResponse.from(service.get(CurrentUser.id()));
    }

    // Edit one's own profile (FR-ACP-01, NFR-SEC-02: only one's own). 409 when the username is taken.
    @PatchMapping("/me")
    @Operation(operationId = "updateCurrentUser")
    public UserResponse updateMe(@Valid @RequestBody UpdateProfileRequest body) {
        return UserResponse.from(service.updateProfile(CurrentUser.id(), body));
    }

    // Public profile (FR-CNT-02): what a resource page shows about its contributor. No email, no role.
    @GetMapping("/{id}")
    @Operation(operationId = "getUserProfile")
    public UserSummary profile(@PathVariable String id) {
        return directory.find(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }
}
