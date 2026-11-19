package com.soores.shared.content;

// What other modules may know about an item through ContentProvider.find: enough to check it, show it in a queue and
// refuse a vote on one's own content. authorId is null once the account is gone.
public record ContentInfo(ContentRef ref, String title, String authorId, boolean visible) {
}
