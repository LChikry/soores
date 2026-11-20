package com.soores.community;

import com.soores.shared.content.ContentRef;

// The number of visible comments (with replies) on an item changed. The payload of COMMENTS events on the
// community-scores stream.
public record CommentCountChanged(ContentRef ref, int commentCount) {
}
