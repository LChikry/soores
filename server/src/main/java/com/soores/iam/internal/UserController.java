package com.soores.iam.internal;

import com.soores.shared.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/users")
public class UserController {

    private final UserService service;

    public UserController(UserService service) {
        this.service = service;
    }

    // Sign up. This only creates the account: the browser then signs in with POST /api/v1/sessions.
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(operationId = "signUp")
    public UserResponse signUp(@Valid @RequestBody SignUpRequest request) {
        return UserResponse.from(service.signUp(request));
    }

    @GetMapping("/me")
    @Operation(operationId = "getCurrentUser")
    public UserResponse me() {
        return UserResponse.from(service.get(CurrentUser.id()));
    }
}
