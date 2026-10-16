package com.soores.resources.internal;

import jakarta.persistence.*;

// Seed data from V2__resources.sql: course, article, playlist, podcast, panel talk, tutorial, exercise.
@Entity
@Table(name = "resource_types")
public class ResourceType {
    @Id
    @Column(name = "resource_type_id")
    private String id;

    @Column(name = "resource_type_name", nullable = false, unique = true)
    private String name;

    protected ResourceType() {}  // JPA needs an empty constructor

    public String getId() { return id; }
    public String getName() { return name; }
}
