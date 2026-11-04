package com.soores.resources.internal;

import com.soores.resources.EntryLevel;
import com.soores.resources.ExitLevel;
import com.soores.shared.Ulid;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.HashSet;
import java.util.Set;

// Step 2: the real resource = the draft's metadata + what the contributor adds.
@Entity
@Table(name = "resources")
public class Resource {
    @Id
    @Column(name = "resource_id")
    private String id;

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

    @ManyToOne(optional = false)
    @JoinColumn(name = "resource_type_id")
    private ResourceType resourceType;

    private Instant lastUpdateAt;
    private Instant urlCheckedAt;

    @Column(name = "is_url_valid")
    private boolean urlValid;

    private String contributorId; // the signed-in user who added it; a database foreign key to iam's users
    private String subjectId;     // a database foreign key to catalog's subjects, not a Java call

    @Enumerated(EnumType.STRING)
    private EntryLevel entryLevel;

    @Enumerated(EnumType.STRING)
    private ExitLevel exitLevel;

    @Enumerated(EnumType.STRING)
    private MaterialPurpose materialPurpose;

    @ManyToMany
    @JoinTable(name = "resource_subtitles",
            joinColumns = @JoinColumn(name = "resource_id"),
            inverseJoinColumns = @JoinColumn(name = "language_id"))
    private Set<Language> subtitles = new HashSet<>();

    @ManyToMany
    @JoinTable(name = "resource_prerequisites",
            joinColumns = @JoinColumn(name = "resource_id"),
            inverseJoinColumns = @JoinColumn(name = "prerequisite_id"))
    private Set<Resource> prerequisites = new HashSet<>();

    private Instant createdAt;
    private Instant updatedAt;

    protected Resource() {}  // JPA needs an empty constructor

    public Resource(ResourceDraft draft, String title, String description, Provider provider,
                    ResourceType resourceType, Integer estimatedDuration, String contributorId, String subjectId,
                    EntryLevel entryLevel, ExitLevel exitLevel, MaterialPurpose materialPurpose,
                    Set<Language> subtitles, Set<Resource> prerequisites) {
        this.id = Ulid.next();
        // copied from the draft (fetched from the link)
        this.normalizedUrl = draft.getNormalizedUrl();
        this.thumbnailUrl = draft.getThumbnailUrl();
        this.instructors = draft.getInstructors();
        this.host = draft.getHost();
        this.language = draft.getLanguage();
        this.lastUpdateAt = draft.getLastUpdateAt();
        this.urlCheckedAt = draft.getUrlCheckedAt();
        this.urlValid = draft.isUrlValid();
        // added or corrected by the contributor
        this.title = title;
        this.description = description;
        this.provider = provider;
        this.resourceType = resourceType;
        this.estimatedDuration = estimatedDuration;
        this.contributorId = contributorId;
        this.subjectId = subjectId;
        this.entryLevel = entryLevel;
        this.exitLevel = exitLevel;
        this.materialPurpose = materialPurpose;
        this.subtitles = subtitles;
        this.prerequisites = prerequisites;
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    public String getId() { return id; }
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
    public boolean isUrlValid() { return urlValid; }
    public String getContributorId() { return contributorId; }
    public String getSubjectId() { return subjectId; }
    public EntryLevel getEntryLevel() { return entryLevel; }
    public ExitLevel getExitLevel() { return exitLevel; }
    public MaterialPurpose getMaterialPurpose() { return materialPurpose; }
    public Set<Language> getSubtitles() { return subtitles; }
    public Set<Resource> getPrerequisites() { return prerequisites; }
    public Instant getCreatedAt() { return createdAt; }
}
