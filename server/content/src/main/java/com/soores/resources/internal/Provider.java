package com.soores.resources.internal;

import com.soores.shared.Ulid;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "providers")
public class Provider {
    @Id
    @Column(name = "provider_id")
    private String id;

    @Column(name = "provider_name", nullable = false, unique = true)
    private String name; // who published it, e.g. MIT

    private Instant createdAt;
    private Instant updatedAt;

    protected Provider() {}  // JPA needs an empty constructor

    public Provider(String name) {
        this.id = Ulid.next();
        this.name = name;
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    public String getId() { return id; }
    public String getName() { return name; }
}
