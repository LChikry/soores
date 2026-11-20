package com.soores.resources.internal;

import com.soores.shared.Ulid;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "hosts")
public class Host {
    @Id
    @Column(name = "host_id")
    private String id;

    @Column(name = "host_name", nullable = false, unique = true)
    private String name; // the website, e.g. youtube.com

    private Instant createdAt;
    private Instant updatedAt;

    protected Host() {}  // JPA needs an empty constructor

    public Host(String name) {
        this.id = Ulid.next();
        this.name = name;
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    public String getId() { return id; }
    public String getName() { return name; }
}
