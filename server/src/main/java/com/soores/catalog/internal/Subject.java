package com.soores.catalog.internal;

import jakarta.persistence.*;
import java.time.Instant;
import com.soores.shared.Ulid;

@Entity
@Table(name = "subjects")
public class Subject {
    @Id
    @Column(name = "subject_id")
    private String id; // ULID id, like 01ARZ3NDEKTSV4RRFFQ69G5FAV

    @Column(name = "subject_name", nullable = false, unique = true)
    private String name;

    private Instant createdAt;
    private Instant updatedAt;
    protected Subject() {}  // JPA needs an empty constructor

    public Subject(String name) {
        this.id = Ulid.next();
        this.name = name;
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    public String getId() { return id; }
    public String getName() { return name; }

    void rename(String name) {
        this.name = name;
        this.updatedAt = Instant.now();
    }
}
