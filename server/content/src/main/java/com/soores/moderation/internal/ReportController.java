package com.soores.moderation.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.shared.ApiException;
import com.soores.shared.AttemptLimiter;
import com.soores.shared.CurrentUser;
import com.soores.shared.RateLimits;
import com.soores.shared.content.ContentProvider;
import com.soores.users.UserDirectory;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

// Reporting (FR-RPT-01..03): resources, guides, paths, comments and users, with a reason that fits the target.
// One open report per reporter and target (409 already_reported); 20 an hour per user.
@RestController
@RequestMapping("/api/v1/reports")
public class ReportController {
    record ReportRequest(@NotNull ReportTargetType targetType, @NotBlank String targetId, @NotNull ReportReason reason,
                         @Size(max = 1000) String details) {}
    record ReportResponse(@Schema(requiredMode = REQUIRED) String id,
                          @Schema(requiredMode = REQUIRED) ReportTargetType targetType,
                          @Schema(requiredMode = REQUIRED) String targetId,
                          @Schema(requiredMode = REQUIRED) ReportReason reason, String details,
                          @Schema(requiredMode = REQUIRED) ReportStatus status,
                          @Schema(requiredMode = REQUIRED) Instant createdAt) {}

    private final ReportRepository reports;
    private final List<ContentProvider> providers;
    private final UserDirectory users;
    private final AttemptLimiter limiter;
    private final RateLimits limits;

    public ReportController(ReportRepository reports, List<ContentProvider> providers, UserDirectory users,
                            AttemptLimiter limiter, RateLimits limits) {
        this.reports = reports;
        this.providers = providers;
        this.users = users;
        this.limiter = limiter;
        this.limits = limits;
    }

    @PostMapping
    @Operation(operationId = "createReport")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public ReportResponse report(@Valid @RequestBody ReportRequest body) {
        String me = CurrentUser.id();
        limiter.take("report " + me, limits.reportsPerUser());
        if (users.isBanned(me)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "banned", "This account is banned");
        }
        if (!body.reason().appliesTo(body.targetType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "%s is not a reason to report a %s".formatted(body.reason(), body.targetType().name().toLowerCase()));
        }
        String targetId = body.targetId().trim();
        boolean exists = body.targetType() == ReportTargetType.USER
                ? users.find(targetId).isPresent()
                : ContentProvider.forType(providers, body.targetType().contentType()).find(targetId).isPresent();
        if (!exists) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Nothing to report there");
        }
        if (reports.existsByReporterIdAndTargetTypeAndTargetIdAndStatus(me, body.targetType(), targetId, ReportStatus.OPEN)) {
            throw alreadyReported();
        }
        String details = body.details() == null || body.details().isBlank() ? null : body.details().trim();
        try {
            Report report = reports.saveAndFlush(new Report(body.targetType(), targetId, me, body.reason(), details));
            return new ReportResponse(report.getId(), report.getTargetType(), report.getTargetId(), report.getReason(),
                    report.getDetails(), report.getStatus(), report.getCreatedAt());
        } catch (DataIntegrityViolationException e) {
            throw alreadyReported(); // two reports at the same moment: the unique index caught the second
        }
    }

    private static ApiException alreadyReported() {
        return new ApiException(HttpStatus.CONFLICT, "already_reported", "You already reported this; moderators will look at it");
    }
}
