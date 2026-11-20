package com.soores.shared.content;

// What other modules may know about an item through ContentProvider.find: enough to check it, show it in a queue and
// refuse a vote on one's own content. authorId is null once the account is gone. parent is the item a comment was
// posted on (null for anything that isn't a comment), so a moderator can open the comment in context.
public record ContentInfo(ContentRef ref, String title, String authorId, boolean visible, ContentRef parent) {

    public ContentInfo(ContentRef ref, String title, String authorId, boolean visible) {
        this(ref, title, authorId, visible, null);
    }
}
