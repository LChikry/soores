package com.soores.users.internal;

import io.microhooks.sink.Sink;
import jakarta.persistence.*;
import java.time.Instant;

// Community's copy of a user (Microhooks materialized view of iam-users): Microhooks creates and updates the row from
// each UserCard iam publishes, keeping only what comment cards and the ban check need. Read-only here.
@Entity
@Table(name = "user_views")
@Sink(stream = "iam-users")
public class UserView {
    @Id
    @Column(name = "user_id")
    private String id;

    private String username;
    private String firstName;
    private String lastName;
    private String avatarUrl;
    private String status;
    private Instant createdAt;

    protected UserView() {}

    public String getId() { return id; }
    public String getUsername() { return username; }
    public String getFirstName() { return firstName; }
    public String getLastName() { return lastName; }
    public String getAvatarUrl() { return avatarUrl; }
    public boolean isBanned() { return "BANNED".equals(status); }
    public Instant getCreatedAt() { return createdAt; }
}
