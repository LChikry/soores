package com.soores.community.internal;

import com.soores.shared.content.ContentRef;

// Internal: a vote was cast, changed or withdrawn. ScoreService recomputes the item's score afterwards, asynchronously,
// so the vote is acknowledged at once (NFR-PRF-07).
public record VoteChanged(ContentRef ref) {
}
