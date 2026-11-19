package com.soores.shared.content;

// An item was removed or restored by a moderator (or hidden because something it depends on was removed).
public record ContentVisibilityChanged(ContentRef ref, boolean visible) {
}
