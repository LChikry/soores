package com.soores.moderation.internal;

import com.soores.shared.content.ContentType;

// What can be reported (FR-RPT-01..03): content, or a user.
public enum ReportTargetType {
    RESOURCE, GUIDE, PATH, COMMENT, USER;

    ContentType contentType() {
        return this == USER ? null : ContentType.valueOf(name());
    }
}
