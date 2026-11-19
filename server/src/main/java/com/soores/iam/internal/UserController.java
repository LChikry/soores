package com.soores.iam.internal;

import com.soores.iam.UserDirectory;
import com.soores.iam.UserDirectory.UserSummary;
import com.soores.shared.AttemptLimiter;
import com.soores.shared.CurrentUser;
import com.soores.shared.RateLimits;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import java.util.Optional;
import org.springframework.http.ResponseEntity;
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

    // Who is looking: 200 with the user, or 204 for a visitor (no session, or one that ended). Not 401: the web app asks
    // on every page load, and browsers log each 401 as a console error, which costs public pages their Lighthouse
    // "Best practices" score. Every other endpoint still answers 401 without a session.
    @GetMapping("/me")
    @Operation(operationId = "getCurrentUser", responses = {
            @ApiResponse(responseCode = "200", description = "The signed-in user",
                    content = @Content(schema = @Schema(implementation = UserResponse.class))),
            @ApiResponse(responseCode = "204", description = "No one is signed in", content = @Content)})
    public ResponseEntity<UserResponse> me() {
        String id = CurrentUser.idOrNull();
        Optional<User> user = id == null ? Optional.empty() : service.find(id);
        return user.map(u -> ResponseEntity.ok(UserResponse.from(u))).orElseGet(() -> ResponseEntity.noContent().build());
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
