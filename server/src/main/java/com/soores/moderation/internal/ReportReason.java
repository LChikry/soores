package com.soores.moderation.internal;

import static com.soores.moderation.internal.ReportTargetType.*;

import java.util.Set;

// The reasons a reporter picks from, and which targets each one applies to (release_2.md "Reports and moderation").
public enum ReportReason {
    INAPPROPRIATE_CONTENT(RESOURCE, GUIDE, PATH),
    NO_LONGER_FREE(RESOURCE),
    MISLEADING_OR_INCORRECT(RESOURCE, GUIDE, PATH),
    MALICIOUS_OR_PHISHING_LINK(RESOURCE),
    BROKEN_LINK(RESOURCE),
    INAPPROPRIATE_LANGUAGE(COMMENT),
    BOT_OR_INHUMAN(COMMENT, USER),
    MALICIOUS_ACTOR(USER),
    LOW_QUALITY_CONTRIBUTIONS(USER),
    INAPPROPRIATE_BEHAVIOR(USER),
    MISLEADING_OR_MALICIOUS_CONTRIBUTIONS(USER);

    private final Set<ReportTargetType> targets;

    ReportReason(ReportTargetType... targets) {
        this.targets = Set.of(targets);
    }

    boolean appliesTo(ReportTargetType target) {
        return targets.contains(target);
    }
}
