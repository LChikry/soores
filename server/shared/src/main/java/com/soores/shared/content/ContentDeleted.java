package com.soores.shared.content;

// The author deleted an item (a soft delete): it leaves search for good.
public record ContentDeleted(ContentRef ref) {
}
