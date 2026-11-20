package com.soores.resources.internal;

import jakarta.persistence.*;
import java.time.Instant;

// A link nobody may add again (FR-MOD-08). Stored normalized, like resources, so every spelling of it matches.
@Entity
@Table(name = "blocked_urls")
public class BlockedUrl {
    @Id
    private String normalizedUrl;
    private String reason;
    private String createdBy;
    private Instant createdAt;

    protected BlockedUrl() {}

    BlockedUrl(String normalizedUrl, String reason, String createdBy) {
        this.normalizedUrl = normalizedUrl;
        this.reason = reason;
        this.createdBy = createdBy;
        this.createdAt = Instant.now();
    }

    public String getNormalizedUrl() { return normalizedUrl; }
    public String getReason() { return reason; }
    public String getCreatedBy() { return createdBy; }
    public Instant getCreatedAt() { return createdAt; }
}
