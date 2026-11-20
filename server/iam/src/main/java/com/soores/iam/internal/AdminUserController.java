package com.soores.iam.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.shared.Role;
import com.soores.iam.UserAdmin;
import com.soores.shared.CurrentUser;
import com.soores.shared.CursorPage;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

// Administrators manage accounts (FR-ADM-01): search users, promote to MODERATOR or demote back to USER.
// /api/v1/admin/** is administrators-only (SecurityConfig). ADMINISTRATOR itself comes only from configuration
// (soores.bootstrap-admins), so this endpoint can't grant it, and admins can't change their own or another admin's role.
@RestController
@RequestMapping("/api/v1/admin/users")
public class AdminUserController {
    public enum AssignableRole { USER, MODERATOR }

    record AdminUser(@Schema(requiredMode = REQUIRED) String id, @Schema(requiredMode = REQUIRED) String username,
                     @Schema(requiredMode = REQUIRED) String firstName, String lastName,
                     @Schema(requiredMode = REQUIRED) String email, @Schema(requiredMode = REQUIRED) Role role,
                     @Schema(requiredMode = REQUIRED) UserStatus status, String banReason,
                     @Schema(requiredMode = REQUIRED) Instant createdAt) {}
    record SetRoleRequest(@NotNull AssignableRole role) {}

    private static final String AFTER_EVERY_ID = "ZZZZZZZZZZZZZZZZZZZZZZZZZZ";
    private static final int MAX_PAGE_SIZE = 50;

    private final UserRepository users;
    private final UserAdmin admin;

    public AdminUserController(UserRepository users, UserAdmin admin) {
        this.users = users;
        this.admin = admin;
    }

    @GetMapping
    @Operation(operationId = "adminListUsers", summary = "Search users by username or email (administrators)")
    @Transactional(readOnly = true)
    public CursorPage<AdminUser> list(@RequestParam(required = false) String q,
                                      @RequestParam(required = false) Role role,
                                      @RequestParam(required = false) UserStatus status,
                                      @RequestParam(required = false) String cursor,
                                      @RequestParam(defaultValue = "20") int limit) {
        int size = Math.min(Math.max(limit, 1), MAX_PAGE_SIZE);
        String pattern = q == null || q.isBlank() ? null : "%" + escapeLike(q.trim().toLowerCase(Locale.ROOT)) + "%";
        String before = cursor == null || cursor.isBlank() ? AFTER_EVERY_ID : cursor;
        List<User> found = users.search(pattern, role, status, before, PageRequest.of(0, size + 1));
        boolean more = found.size() > size;
        List<User> page = more ? found.subList(0, size) : found;
        return new CursorPage<>(page.stream().map(AdminUserController::toResponse).toList(),
                more ? page.get(page.size() - 1).getId() : null);
    }

    @PutMapping("/{id}/role")
    @Operation(operationId = "adminSetUserRole", summary = "Promote to MODERATOR or demote to USER (administrators)")
    @Transactional
    public AdminUser setRole(@PathVariable String id, @Valid @RequestBody SetRoleRequest body) {
        if (id.equals(CurrentUser.id())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can't change your own role");
        }
        User user = users.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (user.getRole() == Role.ADMINISTRATOR) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Administrators are managed through configuration");
        }
        admin.setRole(id, Role.valueOf(body.role().name()));
        return toResponse(users.findById(id).orElseThrow());
    }

    private static AdminUser toResponse(User u) {
        return new AdminUser(u.getId(), u.getUsername(), u.getFirstName(), u.getLastName(), u.getEmail(), u.getRole(),
                u.getStatus(), u.getBanReason(), u.getCreatedAt());
    }

    // "100%" looks for a percent sign, not for "100 followed by anything".
    private static String escapeLike(String text) {
        return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
