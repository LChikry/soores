package com.soores.moderation.internal;

import com.soores.shared.Ulid;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "reports")
class Report {
    @Id
    @Column(name = "report_id")
    private String id;
    @Enumerated(EnumType.STRING)
    private ReportTargetType targetType;
    private String targetId;
    private String reporterId;
    @Enumerated(EnumType.STRING)
    private ReportReason reason;
    private String details;
    @Enumerated(EnumType.STRING)
    private ReportStatus status;
    private String resolvedByActionId;
    private Instant createdAt;

    protected Report() {}

    Report(ReportTargetType targetType, String targetId, String reporterId, ReportReason reason, String details) {
        this.id = Ulid.next();
        this.targetType = targetType;
        this.targetId = targetId;
        this.reporterId = reporterId;
        this.reason = reason;
        this.details = details;
        this.status = ReportStatus.OPEN;
        this.createdAt = Instant.now();
    }

    String getId() { return id; }
    ReportTargetType getTargetType() { return targetType; }
    String getTargetId() { return targetId; }
    String getReporterId() { return reporterId; }
    ReportReason getReason() { return reason; }
    String getDetails() { return details; }
    ReportStatus getStatus() { return status; }
    Instant getCreatedAt() { return createdAt; }

    void close(ReportStatus status, String actionId) {
        this.status = status;
        this.resolvedByActionId = actionId;
    }
}
