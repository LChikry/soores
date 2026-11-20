package com.soores.community.internal;

import com.soores.shared.content.ContentType;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface VoteRepository extends JpaRepository<Vote, Vote.Key> {
    // Each commenter's current vote on the item, for the badge next to their comment.
    @Query("SELECT v FROM Vote v WHERE v.targetType = :type AND v.targetId = :id AND v.userId IN :users")
    List<Vote> byUsers(@Param("type") ContentType type, @Param("id") String id, @Param("users") Collection<String> users);
}
