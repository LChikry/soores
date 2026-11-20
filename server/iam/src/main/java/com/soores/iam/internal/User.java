package com.soores.iam.internal;

import com.soores.shared.Role;
import com.soores.shared.Ulid;
import io.microhooks.source.Source;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

// Microhooks: every insert and update of a user is announced on the iam-users stream as a UserCard, so content and
// community keep their own copy (a materialized view) and never call iam.
@Entity
@Table(name = "users")
@Source(mappings = "users:com.soores.iam.internal.UserCard")
public class User {
    @Id
    @Column(name = "user_id")
    private String id;

    private String username;
    private String firstName;
    private String middleName;
    private String lastName;
    private String email;
    private String passwordHash; // never the password itself

    @Enumerated(EnumType.STRING)
    private Role role;

    private String bio;
    private String avatarUrl;

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(columnDefinition = "text[]")
    private List<String> links = new ArrayList<>();

    @Enumerated(EnumType.STRING)
    private UserStatus status;

    private Instant bannedAt;
    private String banReason;

    private Instant createdAt;
    private Instant updatedAt;

    protected User() {}  // JPA needs an empty constructor

    public User(String username, String firstName, String middleName, String lastName,
                String email, String passwordHash) {
        this.id = Ulid.next();
        this.username = username;
        this.firstName = firstName;
        this.middleName = middleName;
        this.lastName = lastName;
        this.email = email;
        this.passwordHash = passwordHash;
        this.role = Role.USER;
        this.status = UserStatus.ACTIVE;
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    public String getId() { return id; }
    public String getUsername() { return username; }
    public String getFirstName() { return firstName; }
    public String getMiddleName() { return middleName; }
    public String getLastName() { return lastName; }
    public String getEmail() { return email; }
    public String getPasswordHash() { return passwordHash; }
    public Role getRole() { return role; }
    public String getBio() { return bio; }
    public String getAvatarUrl() { return avatarUrl; }
    public List<String> getLinks() { return links == null ? List.of() : List.copyOf(links); }
    public UserStatus getStatus() { return status; }
    public boolean isBanned() { return status == UserStatus.BANNED; }
    public Instant getBannedAt() { return bannedAt; }
    public String getBanReason() { return banReason; }
    public Instant getCreatedAt() { return createdAt; }

    // FR-ACP-01: null = keep (UserService decides what an empty value means).
    void updateProfile(String username, String firstName, String lastName, String bio, String avatarUrl,
                       List<String> links) {
        this.username = username;
        this.firstName = firstName;
        this.lastName = lastName;
        this.bio = bio;
        this.avatarUrl = avatarUrl;
        this.links = new ArrayList<>(links);
        this.updatedAt = Instant.now();
    }

    public void ban(String reason, Instant at) {
        this.status = UserStatus.BANNED;
        this.bannedAt = at;
        this.banReason = reason;
        this.updatedAt = at;
    }

    public void unban() {
        this.status = UserStatus.ACTIVE;
        this.bannedAt = null;
        this.banReason = null;
        this.updatedAt = Instant.now();
    }

    public void setRole(Role role) {
        this.role = role;
        this.updatedAt = Instant.now();
    }
}
