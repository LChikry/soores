package com.soores.resources.internal;

import com.soores.resources.internal.metadata.Metadata;
import com.soores.shared.Ulid;
import jakarta.persistence.*;
import java.time.Instant;

// Step 1 of adding a resource: the link plus whatever we could fetch from it.
@Entity
@Table(name = "resource_drafts")
public class ResourceDraft {
    @Id
    @Column(name = "draft_id")
    private String id;

    private String ownerId; // the user who pasted the link; a database foreign key to iam's users
    private String normalizedUrl;
    private String title;
    private String description;
    private String thumbnailUrl;
    private String instructors;

    @ManyToOne(optional = false)
    @JoinColumn(name = "host_id")
    private Host host;

    @ManyToOne
    @JoinColumn(name = "provider_id")
    private Provider provider;

    private Integer estimatedDuration; // minutes

    @ManyToOne
    @JoinColumn(name = "language_id")
    private Language language;

    @ManyToOne
    @JoinColumn(name = "resource_type_id")
    private ResourceType resourceType;

    private Instant lastUpdateAt;
    private Instant urlCheckedAt;

    @Column(name = "is_url_valid")
    private boolean urlValid;

    private Instant createdAt;
    private Instant updatedAt;

    protected ResourceDraft() {}  // JPA needs an empty constructor

    public ResourceDraft(String ownerId, String normalizedUrl, Host host, Language language, Metadata metadata) {
        this.id = Ulid.next();
        this.ownerId = ownerId;
        this.normalizedUrl = normalizedUrl;
        this.title = metadata.title();
        this.description = metadata.description();
        this.thumbnailUrl = metadata.thumbnailUrl();
        this.instructors = metadata.instructors();
        this.host = host;
        this.language = language;
        this.estimatedDuration = metadata.estimatedDurationMinutes();
        this.lastUpdateAt = metadata.lastUpdateAt();
        this.urlCheckedAt = Instant.now();
        this.urlValid = metadata.reachable();
        this.createdAt = this.urlCheckedAt;
        this.updatedAt = this.createdAt;
    }

    public String getId() { return id; }
    public String getOwnerId() { return ownerId; }
    public Instant getCreatedAt() { return createdAt; }
    // Drafts live 24 hours (release_1.md); DraftCleanupJob deletes them some time after.
    public Instant getExpiresAt() { return createdAt.plus(ResourceDraftService.LIFETIME); }
    public boolean isExpired() { return Instant.now().isAfter(getExpiresAt()); }
    public String getNormalizedUrl() { return normalizedUrl; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getThumbnailUrl() { return thumbnailUrl; }
    public String getInstructors() { return instructors; }
    public Host getHost() { return host; }
    public Provider getProvider() { return provider; }
    public Integer getEstimatedDuration() { return estimatedDuration; }
    public Language getLanguage() { return language; }
    public ResourceType getResourceType() { return resourceType; }
    public Instant getLastUpdateAt() { return lastUpdateAt; }
    public Instant getUrlCheckedAt() { return urlCheckedAt; }
    public boolean isUrlValid() { return urlValid; }
}
