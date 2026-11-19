package com.soores.community.internal;

import com.soores.shared.content.ContentType;
import jakarta.persistence.*;
import java.io.Serializable;
import java.time.Instant;

// One user's up or down vote on one resource, guide or path (FR-REV-01). Changeable and withdrawable.
@Entity
@Table(name = "votes")
@IdClass(Vote.Key.class)
class Vote {
    record Key(String userId, ContentType targetType, String targetId) implements Serializable {
        Key() { this(null, null, null); }
    }

    @Id private String userId;
    @Id @Enumerated(EnumType.STRING) private ContentType targetType;
    @Id private String targetId;

    @Enumerated(EnumType.STRING)
    private VoteValue value;

    private Instant createdAt;
    private Instant updatedAt;

    protected Vote() {}

    Vote(String userId, ContentType targetType, String targetId, VoteValue value) {
        this.userId = userId;
        this.targetType = targetType;
        this.targetId = targetId;
        this.value = value;
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    VoteValue getValue() { return value; }
    String getUserId() { return userId; }

    void change(VoteValue value) {
        this.value = value;
        this.updatedAt = Instant.now();
    }
}
