package com.soores.shared.content;

// An item was created or changed: its whole current snapshot. Listeners must be idempotent (events can be redelivered).
public record ContentUpserted(ContentSnapshot snapshot) {
}
