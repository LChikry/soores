package com.soores.curation.internal;

import com.soores.shared.Ulid;
import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;

// A titled group of ordered items inside a path (FR-PTH-05).
@Entity
@Table(name = "path_sections")
public class PathSection {
    @Id
    @Column(name = "section_id")
    private String id;
    private String title;
    private String description;

    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true)
    @JoinColumn(name = "section_id", nullable = false)
    @OrderColumn(name = "position", nullable = false)
    private List<PathItem> items = new ArrayList<>();

    protected PathSection() {}

    PathSection(String title, String description, List<PathItem> items) {
        this.id = Ulid.next();
        this.title = title;
        this.description = description;
        this.items.addAll(items);
    }

    public String getId() { return id; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public List<PathItem> getItems() { return items; }
}
