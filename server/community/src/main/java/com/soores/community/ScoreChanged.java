package com.soores.community;

import com.soores.shared.content.ContentRef;

// Votes on an item changed: its new counts and score, recomputed from the votes table (so redelivery is harmless).
// The payload of SCORE events on the community-scores stream.
public record ScoreChanged(ContentRef ref, int upvotes, int downvotes, double score) {
}
