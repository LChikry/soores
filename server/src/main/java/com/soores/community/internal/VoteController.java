package com.soores.community.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.community.ScoreDirectory.Score;
import com.soores.shared.ApiException;
import com.soores.shared.AttemptLimiter;
import com.soores.shared.CurrentUser;
import com.soores.shared.RateLimits;
import com.soores.shared.content.ContentInfo;
import com.soores.shared.content.ContentRef;
import com.soores.shared.content.ContentType;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

// Up/down votes on resources, guides and paths (FR-REV-01, FR-REV-03), and the comment count content pages show. The vote is written and acknowledged at once;
// counts and score follow asynchronously (ScoreService), so the response's counts may lag the vote by a moment.
@RestController
@RequestMapping("/api/v1/votes")
public class VoteController {
    record VoteRequest(@NotNull VoteValue value) {}
    record VoteSummary(@Schema(requiredMode = REQUIRED) int upvotes, @Schema(requiredMode = REQUIRED) int downvotes,
                       @Schema(requiredMode = REQUIRED) int netVotes, @Schema(requiredMode = REQUIRED) double score,
                       @Schema(requiredMode = REQUIRED, description = "Visible comments and replies, as on the cards")
                       int commentCount,
                       @Schema(description = "The signed-in user's vote; null for visitors and when not voted")
                       VoteValue myVote) {}

    private final VoteRepository votes;
    private final ScoreService scores;
    private final CommunityGuard guard;
    private final AttemptLimiter limiter;
    private final RateLimits limits;
    private final ApplicationEventPublisher events;

    public VoteController(VoteRepository votes, ScoreService scores, CommunityGuard guard, AttemptLimiter limiter,
                          RateLimits limits, ApplicationEventPublisher events) {
        this.votes = votes;
        this.scores = scores;
        this.guard = guard;
        this.limiter = limiter;
        this.limits = limits;
        this.events = events;
    }

    @GetMapping("/{type}/{id}")
    @Operation(operationId = "getVotes")
    @Transactional(readOnly = true)
    public VoteSummary get(@PathVariable ContentType type, @PathVariable String id) {
        guard.visibleTarget(type, id);
        return summary(type, id, CurrentUser.idOrNull());
    }

    // 403 own_content on one's own item, 403 banned for a banned account.
    @PutMapping("/{type}/{id}")
    @Operation(operationId = "castVote")
    @Transactional
    public VoteSummary vote(@PathVariable ContentType type, @PathVariable String id,
                            @Valid @RequestBody VoteRequest body) {
        String userId = CurrentUser.id();
        limiter.take("vote " + userId, limits.votesPerUser());
        ContentInfo target = guard.visibleTarget(type, id);
        if (userId.equals(target.authorId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "own_content", "You can't vote on your own content");
        }
        guard.requireNotBanned(userId);
        Vote vote = votes.findById(new Vote.Key(userId, type, id)).orElse(null);
        if (vote == null) {
            votes.save(new Vote(userId, type, id, body.value()));
        } else if (vote.getValue() != body.value()) {
            vote.change(body.value());
        } else {
            return summary(type, id, userId); // same vote again: nothing changes
        }
        votes.flush();
        events.publishEvent(new VoteChanged(new ContentRef(type, id)));
        return summary(type, id, userId);
    }

    @DeleteMapping("/{type}/{id}")
    @Operation(operationId = "withdrawVote")
    @Transactional
    public VoteSummary withdraw(@PathVariable ContentType type, @PathVariable String id) {
        String userId = CurrentUser.id();
        limiter.take("vote " + userId, limits.votesPerUser());
        Vote vote = votes.findById(new Vote.Key(userId, type, id))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "You haven't voted on this"));
        votes.delete(vote);
        votes.flush();
        events.publishEvent(new VoteChanged(new ContentRef(type, id)));
        return summary(type, id, userId);
    }

    private VoteSummary summary(ContentType type, String id, String userId) {
        Score s = scores.current(new ContentRef(type, id));
        VoteValue mine = userId == null ? null
                : votes.findById(new Vote.Key(userId, type, id)).map(Vote::getValue).orElse(null);
        return new VoteSummary(s.upvotes(), s.downvotes(), s.upvotes() - s.downvotes(), s.score(), s.commentCount(), mine);
    }
}
