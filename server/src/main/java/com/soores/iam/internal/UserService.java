package com.soores.iam.internal;

import com.soores.shared.FieldConflictException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Optional;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class UserService implements UserDetailsService {

    private static final int BCRYPT_MAX_BYTES = 72; // BCrypt refuses longer input, and é or ع take 2 bytes

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository users, PasswordEncoder passwordEncoder) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public User signUp(SignUpRequest request) {
        if (request.password().getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This password is too long");
        }
        String email = normalizeEmail(request.email());
        if (users.existsByEmail(email)) {
            throw new FieldConflictException("email", "This email is already registered");
        }
        if (users.existsByUsernameIgnoreCase(request.username())) {
            throw new FieldConflictException("username", "This username is already taken");
        }
        try {
            return users.saveAndFlush(new User(request.username(), request.firstName().trim(),
                    trimToNull(request.middleName()), trimToNull(request.lastName()),
                    email, passwordEncoder.encode(request.password())));
        } catch (DataIntegrityViolationException e) {
            // Two sign-ups at the same moment: both passed the checks above, the unique constraints caught the second.
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This email or username is already taken");
        }
    }

    // FR-ACP-01: only the fields sent change.
    @Transactional
    public User updateProfile(String id, UpdateProfileRequest r) {
        User user = get(id);
        String username = r.username() == null ? user.getUsername() : r.username();
        if (!username.equalsIgnoreCase(user.getUsername()) && users.existsByUsernameIgnoreCase(username)) {
            throw new FieldConflictException("username", "This username is already taken");
        }
        if (r.firstName() != null && r.firstName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The first name can't be empty");
        }
        user.updateProfile(username,
                r.firstName() == null ? user.getFirstName() : r.firstName().trim(),
                r.lastName() == null ? user.getLastName() : trimToNull(r.lastName()),
                r.bio() == null ? user.getBio() : trimToNull(r.bio()),
                r.avatarUrl() == null ? user.getAvatarUrl() : trimToNull(r.avatarUrl()),
                r.links() == null ? user.getLinks() : r.links().stream().map(String::trim).toList());
        try {
            return users.saveAndFlush(user);
        } catch (DataIntegrityViolationException e) {
            throw new FieldConflictException("username", "This username is already taken"); // a simultaneous change
        }
    }

    // Why this account is banned, for the sign-in answer. Empty if the email is unknown or not banned.
    @Transactional(readOnly = true)
    String banReasonByEmail(String email) {
        return users.findByEmail(normalizeEmail(email)).filter(User::isBanned).map(User::getBanReason).orElse("");
    }

    @Transactional(readOnly = true)
    public Optional<User> find(String id) {
        return users.findById(id);
    }

    @Transactional(readOnly = true)
    public User get(String id) {
        return users.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "This account no longer exists"));
    }

    // Spring Security calls this during sign-in. "Username" here means whatever the user signs in with: their email.
    // The id becomes the principal's name, so CurrentUser.id() can return it without a database read.
    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String email) {
        User user = users.findByEmail(normalizeEmail(email))
                .orElseThrow(() -> new UsernameNotFoundException("No account with this email"));
        return userDetails(user);
    }

    // The same signed-in identity sign-in produces, for an account that just signed up (its password was just set).
    Authentication authenticated(User user) {
        UserDetails details = userDetails(user);
        return UsernamePasswordAuthenticationToken.authenticated(details, null, details.getAuthorities());
    }

    private static UserDetails userDetails(User user) {
        return org.springframework.security.core.userdetails.User.withUsername(user.getId())
                .password(user.getPasswordHash())
                .roles(user.getRole().name()) // becomes the ROLE_* authority the URL rules check
                .accountLocked(user.isBanned()) // SecurityConfig reports it only after the password is right
                .build();
    }

    static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private static String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
