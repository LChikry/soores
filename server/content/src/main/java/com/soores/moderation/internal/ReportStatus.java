package com.soores.moderation.internal;

// OPEN until a moderator acts on the target: DISMISSED when they dismissed the reports, RESOLVED by any other action.
public enum ReportStatus {
    OPEN, RESOLVED, DISMISSED
}
