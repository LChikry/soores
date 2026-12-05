package com.soores.users.internal;

import io.microhooks.sink.Sink;
import jakarta.persistence.*;

// notify's copy of a user (Microhooks materialized view of iam-users): the name a notification shows. Read-only here.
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

    protected UserView() {}

    public String getId() { return id; }
    public String getUsername() { return username; }
    public String getFirstName() { return firstName; }
}
