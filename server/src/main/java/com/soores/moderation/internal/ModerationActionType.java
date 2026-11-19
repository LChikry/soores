package com.soores.moderation.internal;

// Every moderator action, as recorded in the audit log.
public enum ModerationActionType {
    DISMISS, REMOVE, RESTORE, EDIT_RESOURCE, BAN, UNBAN, BLOCK, UNBLOCK
}
