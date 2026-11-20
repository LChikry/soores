package com.soores.curation.internal;

import com.soores.shared.Ulid;
import com.soores.shared.content.EntryLevel;
import com.soores.shared.content.ExitLevel;
import com.soores.shared.content.MaterialPurpose;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

// One main resource made into a lesson (FR-GUD-01): own fields, a typed annotation on the main resource, a Markdown
// body, and ordered supplementary resources. Aggregates (duration, hosts...) are computed, never stored.
@Entity
@Table(name = "guides")
public class Guide {
    @Embeddable
    public static class Supplement {
        private String resourceId;
        @JdbcTypeCode(SqlTypes.JSON)
        private Annotation annotation;

        protected Supplement() {}

        Supplement(String resourceId, Annotation annotation) {
            this.resourceId = resourceId;
            this.annotation = annotation;
        }

        public String getResourceId() { return resourceId; }
        public Annotation getAnnotation() { return annotation; }
    }

    @Id
    @Column(name = "guide_id")
    private String id;
    private String authorId;
    @Enumerated(EnumType.STRING)
    private CurationStatus status;
    private int version;
    private String title;
    private String description;
    private String bodyMd;
    private String subjectId;
    @Enumerated(EnumType.STRING)
    private EntryLevel entryLevel;
    @Enumerated(EnumType.STRING)
    private ExitLevel exitLevel;
    @Enumerated(EnumType.STRING)
    private MaterialPurpose materialPurpose;
    private String mainResourceId;
    @JdbcTypeCode(SqlTypes.JSON)
    private Annotation mainAnnotation;
    @Column(name = "thumbnail_ref")
    private String thumbnailResourceId;
    private String removedReason;
    private Instant createdAt;
    private Instant updatedAt;
    private Instant publishedAt;

    @ElementCollection
    @CollectionTable(name = "guide_supplements", joinColumns = @JoinColumn(name = "guide_id"))
    @OrderColumn(name = "position")
    private List<Supplement> supplements = new ArrayList<>();

    protected Guide() {}

    // POST /guides: an empty draft.
    Guide(String authorId) {
        this.id = Ulid.next();
        this.authorId = authorId;
        this.status = CurationStatus.DRAFT;
        this.version = 1;
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    // PUT replaces the whole document; the version moves on so the other tabs' saves become stale.
    void replace(String title, String description, String bodyMd, String subjectId, EntryLevel entryLevel,
                 ExitLevel exitLevel, MaterialPurpose materialPurpose, String mainResourceId, Annotation mainAnnotation,
                 List<Supplement> supplements, String thumbnailResourceId) {
        this.title = title;
        this.description = description;
        this.bodyMd = bodyMd;
        this.subjectId = subjectId;
        this.entryLevel = entryLevel;
        this.exitLevel = exitLevel;
        this.materialPurpose = materialPurpose;
        this.mainResourceId = mainResourceId;
        this.mainAnnotation = mainAnnotation;
        this.supplements.clear();
        this.supplements.addAll(supplements);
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

    // Something it shows changed elsewhere (a resource was removed): the index snapshot must be newer than the last.
    void touch() {
        updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public String getAuthorId() { return authorId; }
    public CurationStatus getStatus() { return status; }
    public int getVersion() { return version; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getBodyMd() { return bodyMd; }
    public String getSubjectId() { return subjectId; }
    public EntryLevel getEntryLevel() { return entryLevel; }
    public ExitLevel getExitLevel() { return exitLevel; }
    public MaterialPurpose getMaterialPurpose() { return materialPurpose; }
    public String getMainResourceId() { return mainResourceId; }
    public Annotation getMainAnnotation() { return mainAnnotation; }
    public String getThumbnailResourceId() { return thumbnailResourceId; }
    public String getRemovedReason() { return removedReason; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getPublishedAt() { return publishedAt; }
    public List<Supplement> getSupplements() { return supplements; }
}
