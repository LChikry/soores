package com.soores.community.internal;

import com.soores.shared.content.ContentType;
import io.microhooks.source.Projection;

// What community shares about a comment on the community-comments stream: what moderation shows and checks.
@Projection
record CommentCard(String id, ContentType targetType, String targetId, String authorId, String body,
                   CommentStatus status) {
}
