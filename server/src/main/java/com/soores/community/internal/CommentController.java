package com.soores.community.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.iam.UserDirectory;
import com.soores.iam.UserDirectory.UserSummary;
import com.soores.shared.AttemptLimiter;
import com.soores.shared.CurrentUser;
import com.soores.shared.CursorPage;
import com.soores.shared.RateLimits;
import com.soores.shared.content.ContentRef;
import com.soores.shared.content.ContentType;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

// Comments with one level of replies (release_2.md). Anyone signed in may comment, including on their own content;
// authors edit and delete their own comments. Each comment shows the commenter's current vote on the item as a badge.
@RestController
@RequestMapping("/api/v1/comments")
public class CommentController {
    record CreateCommentRequest(@NotNull ContentType targetType, @NotBlank String targetId, String parentId,
                                @NotBlank @Size(min = 1, max = 2000) String body) {}
    record EditCommentRequest(@NotBlank @Size(min = 1, max = 2000) String body) {}
    record CommentResponse(@Schema(requiredMode = REQUIRED) String id, String parentId,
                           @Schema(description = "null once the account is deleted") UserSummary author,
                           @Schema(description = "null when the comment was deleted or removed") String body,
                           @Schema(requiredMode = REQUIRED) CommentStatus status,
                           @Schema(description = "Why moderators removed it; only its author and moderators see it")
                           String removedReason,
                           @Schema(description = "The commenter's current vote on the item") VoteValue authorVote,
                           @Schema(requiredMode = REQUIRED) boolean edited,
                           @Schema(requiredMode = REQUIRED) Instant createdAt,
                           @Schema(requiredMode = REQUIRED) List<CommentResponse> replies) {}

    private static final String BEFORE_EVERY_ID = "0";
    private static final int MAX_PAGE_SIZE = 50;

    private final CommentRepository comments;
    private final VoteRepository votes;
    private final ScoreService scores;
    private final CommunityGuard guard;
    private final UserDirectory users;
    private final AttemptLimiter limiter;
    private final RateLimits limits;

    public CommentController(CommentRepository comments, VoteRepository votes, ScoreService scores,
                             CommunityGuard guard, UserDirectory users, AttemptLimiter limiter, RateLimits limits) {
        this.comments = comments;
        this.votes = votes;
        this.scores = scores;
        this.guard = guard;
        this.users = users;
        this.limiter = limiter;
        this.limits = limits;
    }

    // Top-level comments oldest first, each with all its replies. A deleted or removed comment that has replies stays as
    // a "deleted" placeholder; without replies it disappears (except for its author and moderators if removed).
    @GetMapping
    @Operation(operationId = "listComments")
    @Transactional(readOnly = true)
    public CursorPage<CommentResponse> list(@RequestParam ContentType targetType, @RequestParam String targetId,
                                            @RequestParam(required = false) String cursor,
                                            @RequestParam(defaultValue = "20") int limit) {
        guard.visibleTarget(targetType, targetId);
        int size = Math.min(Math.max(limit, 1), MAX_PAGE_SIZE);
        List<Comment> found = comments.topLevel(targetType, targetId,
                cursor == null || cursor.isBlank() ? BEFORE_EVERY_ID : cursor, PageRequest.of(0, size + 1));
        boolean more = found.size() > size;
        List<Comment> top = more ? found.subList(0, size) : found;

        Map<String, List<Comment>> repliesByParent = new LinkedHashMap<>();
        comments.findByParentIdInOrderByIdAsc(top.stream().map(Comment::getId).toList())
                .forEach(r -> repliesByParent.computeIfAbsent(r.getParentId(), k -> new ArrayList<>()).add(r));

        Set<String> authorIds = new HashSet<>();
        top.forEach(c -> authorIds.add(c.getAuthorId()));
        repliesByParent.values().forEach(rs -> rs.forEach(r -> authorIds.add(r.getAuthorId())));
        authorIds.remove(null);
        Map<String, UserSummary> authors = users.findAll(authorIds);
        Map<String, VoteValue> authorVotes = authorIds.isEmpty() ? Map.of()
                : votes.byUsers(targetType, targetId, authorIds).stream()
                        .collect(Collectors.toMap(Vote::getUserId, Vote::getValue));

        List<CommentResponse> items = new ArrayList<>();
        for (Comment c : top) {
            List<CommentResponse> replies = repliesByParent.getOrDefault(c.getId(), List.of()).stream()
                    .filter(this::shown)
                    .map(r -> response(r, authors, authorVotes, List.of()))
                    .toList();
            if (shown(c) || !replies.isEmpty()) {
                items.add(response(c, authors, authorVotes, replies));
            }
        }
        return new CursorPage<>(items, more ? top.get(top.size() - 1).getId() : null);
    }

    // 400 for a reply to a reply; 403 banned; 429 over 10 a minute.
    @PostMapping
    @Operation(operationId = "createComment")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public CommentResponse create(@Valid @RequestBody CreateCommentRequest body) {
        String userId = CurrentUser.id();
        limiter.take("comment " + userId, limits.commentsPerUser());
        guard.visibleTarget(body.targetType(), body.targetId());
        guard.requireNotBanned(userId);
        if (body.parentId() != null && !body.parentId().isBlank()) {
            Comment parent = comments.findById(body.parentId())
                    .filter(p -> p.getTargetType() == body.targetType() && p.getTargetId().equals(body.targetId()))
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown parent comment"));
            if (parent.getParentId() != null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Replies are one level deep: reply to the comment instead");
            }
            if (!parent.isVisible()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This comment can't take replies anymore");
            }
        }
        Comment comment = comments.saveAndFlush(new Comment(body.targetType(), body.targetId(),
                body.parentId() == null || body.parentId().isBlank() ? null : body.parentId(), userId, body.body().trim()));
        scores.commentsChanged(new ContentRef(body.targetType(), body.targetId()));
        return single(comment);
    }

    @PatchMapping("/{id}")
    @Operation(operationId = "editComment")
    @Transactional
    public CommentResponse edit(@PathVariable String id, @Valid @RequestBody EditCommentRequest body) {
        Comment comment = own(id);
        comment.edit(body.body().trim());
        return single(comments.saveAndFlush(comment));
    }

    @DeleteMapping("/{id}")
    @Operation(operationId = "deleteComment")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void delete(@PathVariable String id) {
        Comment comment = own(id);
        comment.delete();
        comments.saveAndFlush(comment);
        scores.commentsChanged(new ContentRef(comment.getTargetType(), comment.getTargetId()));
    }

    // Only the author edits or deletes, and only a visible comment (NFR-SEC-02). Someone else's comment is a 403.
    private Comment own(String id) {
        Comment comment = comments.findById(id).filter(c -> c.getStatus() != CommentStatus.DELETED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Comment not found"));
        if (!CurrentUser.id().equals(comment.getAuthorId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only its author can change a comment");
        }
        if (!comment.isVisible()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Moderators removed this comment");
        }
        return comment;
    }

    // Shown with its text to everyone when visible; when removed, to its author and to moderators.
    private boolean shown(Comment c) {
        return c.isVisible() || (c.getStatus() == CommentStatus.REMOVED && mayManage(c));
    }

    private static boolean mayManage(Comment c) {
        return CurrentUser.isModerator() || Objects.equals(CurrentUser.idOrNull(), c.getAuthorId());
    }

    private CommentResponse single(Comment c) {
        Map<String, UserSummary> authors = c.getAuthorId() == null ? Map.of() : users.findAll(List.of(c.getAuthorId()));
        Map<String, VoteValue> authorVotes = c.getAuthorId() == null ? Map.of()
                : votes.byUsers(c.getTargetType(), c.getTargetId(), List.of(c.getAuthorId())).stream()
                        .collect(Collectors.toMap(Vote::getUserId, Vote::getValue));
        return response(c, authors, authorVotes, List.of());
    }

    private CommentResponse response(Comment c, Map<String, UserSummary> authors, Map<String, VoteValue> authorVotes,
                                     List<CommentResponse> replies) {
        boolean showBody = shown(c);
        return new CommentResponse(c.getId(), c.getParentId(), authors.get(c.getAuthorId()),
                showBody ? c.getBody() : null, c.getStatus(),
                c.getStatus() == CommentStatus.REMOVED && mayManage(c) ? c.getRemovedReason() : null,
                authorVotes.get(c.getAuthorId()), c.getUpdatedAt().isAfter(c.getCreatedAt()) && c.isVisible(),
                c.getCreatedAt(), replies);
    }
}
