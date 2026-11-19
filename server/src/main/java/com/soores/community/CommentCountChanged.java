package com.soores.community;

import com.soores.shared.content.ContentRef;

// The number of visible comments (with replies) on an item changed.
public record CommentCountChanged(ContentRef ref, int commentCount) {
}
