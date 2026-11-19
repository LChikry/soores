package com.soores.moderation.internal;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

interface ReportRepository extends JpaRepository<Report, String> {
    boolean existsByReporterIdAndTargetTypeAndTargetIdAndStatus(String reporterId, ReportTargetType targetType,
                                                                String targetId, ReportStatus status);

    List<Report> findByTargetTypeAndTargetIdAndStatusOrderByCreatedAt(ReportTargetType targetType, String targetId,
                                                                      ReportStatus status);
}
