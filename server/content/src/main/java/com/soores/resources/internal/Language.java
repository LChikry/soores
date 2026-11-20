package com.soores.resources.internal;

import jakarta.persistence.*;

// Seed data from V2__resources.sql: users pick from these, the app never creates them.
@Entity
@Table(name = "languages")
public class Language {
    @Id
    @Column(name = "language_id")
    private String id;

    @Column(name = "language_code", nullable = false, unique = true)
    private String code; // ISO 639, e.g. en

    @Column(name = "language_name", nullable = false)
    private String name;

    protected Language() {}  // JPA needs an empty constructor

    public String getId() { return id; }
    public String getCode() { return code; }
    public String getName() { return name; }
}
