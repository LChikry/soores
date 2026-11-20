package com.soores.community.internal;

import com.soores.shared.content.ContentRef;

// An item's current counts and score (content_scores).
record Score(ContentRef ref, int upvotes, int downvotes, double score, int commentCount) {
}
