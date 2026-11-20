package com.soores.resources.internal;

import jakarta.persistence.*;
import java.time.Instant;

// A website nobody may add links from (FR-MOD-08, FR-SYS-03). Also blocks its subdomains.
@Entity
@Table(name = "blocked_hosts")
public class BlockedHost {
    @Id
    private String hostName;
    private String reason;
    private String createdBy;
    private Instant createdAt;

    protected BlockedHost() {}

    BlockedHost(String hostName, String reason, String createdBy) {
        this.hostName = hostName;
        this.reason = reason;
        this.createdBy = createdBy;
        this.createdAt = Instant.now();
    }

    public String getHostName() { return hostName; }
    public String getReason() { return reason; }
    public String getCreatedBy() { return createdBy; }
    public Instant getCreatedAt() { return createdAt; }
}
