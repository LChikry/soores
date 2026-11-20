package com.soores.curation.internal;

import com.soores.shared.Ulid;
import com.soores.shared.content.EntryLevel;
import com.soores.shared.content.ExitLevel;
import com.soores.shared.content.MaterialPurpose;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

// Ordered sections of ordered items, curated by an author on one subject (FR-PTH-01). Same own fields as a guide,
// minus the body and the main resource.
@Entity
@Table(name = "paths")
public class Path {
    @Id
    @Column(name = "path_id")
    private String id;
    private String authorId;
    @Enumerated(EnumType.STRING)
    private CurationStatus status;
    private int version;
    private String title;
    private String description;
    private String subjectId;
    @Enumerated(EnumType.STRING)
    private EntryLevel entryLevel;
    @Enumerated(EnumType.STRING)
    private ExitLevel exitLevel;
    @Enumerated(EnumType.STRING)
    private MaterialPurpose materialPurpose;
    @Column(name = "thumbnail_ref")
    private String thumbnailResourceId;
    private String removedReason;
    private Instant createdAt;
    private Instant updatedAt;
    private Instant publishedAt;

    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true)
    @JoinColumn(name = "path_id", nullable = false)
    @OrderColumn(name = "position", nullable = false)
    private List<PathSection> sections = new ArrayList<>();

    protected Path() {}

    Path(String authorId) {
        this.id = Ulid.next();
        this.authorId = authorId;
        this.status = CurationStatus.DRAFT;
        this.version = 1;
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    void replace(String title, String description, String subjectId, EntryLevel entryLevel, ExitLevel exitLevel,
                 MaterialPurpose materialPurpose, List<PathSection> sections, String thumbnailResourceId) {
        this.title = title;
        this.description = description;
        this.subjectId = subjectId;
        this.entryLevel = entryLevel;
        this.exitLevel = exitLevel;
        this.materialPurpose = materialPurpose;
        this.sections.clear();
        this.sections.addAll(sections);
        this.thumbnailResourceId = thumbnailResourceId;
        this.version++;
        this.updatedAt = Instant.now();
    }

    void publish() {
        status = CurationStatus.PUBLISHED;
        publishedAt = Instant.now();
        updatedAt = publishedAt;
    }

    void delete() {
        status = CurationStatus.DELETED;
        updatedAt = Instant.now();
    }

    boolean remove(String reason) {
        if (status != CurationStatus.PUBLISHED) return false;
        status = CurationStatus.REMOVED;
        removedReason = reason;
        updatedAt = Instant.now();
        return true;
    }

    boolean restore() {
        if (status != CurationStatus.REMOVED) return false;
        status = CurationStatus.PUBLISHED;
        removedReason = null;
        updatedAt = Instant.now();
        return true;
    }

    void touch() {
        updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public String getAuthorId() { return authorId; }
    public CurationStatus getStatus() { return status; }
    public int getVersion() { return version; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getSubjectId() { return subjectId; }
    public EntryLevel getEntryLevel() { return entryLevel; }
    public ExitLevel getExitLevel() { return exitLevel; }
    public MaterialPurpose getMaterialPurpose() { return materialPurpose; }
    public String getThumbnailResourceId() { return thumbnailResourceId; }
    public String getRemovedReason() { return removedReason; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getPublishedAt() { return publishedAt; }
    public List<PathSection> getSections() { return sections; }

    List<PathItem> allItems() {
        return sections.stream().flatMap(s -> s.getItems().stream()).toList();
    }
}
