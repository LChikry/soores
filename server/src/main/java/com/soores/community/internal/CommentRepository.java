package com.soores.community.internal;

import com.soores.shared.content.ContentType;
import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface CommentRepository extends JpaRepository<Comment, String> {
    // Top-level comments after the cursor, oldest first (ULIDs sort by creation time).
    @Query("""
            SELECT c FROM Comment c WHERE c.targetType = :type AND c.targetId = :id AND c.parentId IS NULL
              AND c.id > :after ORDER BY c.id
            """)
    List<Comment> topLevel(@Param("type") ContentType type, @Param("id") String id, @Param("after") String after,
                           Pageable page);

    List<Comment> findByParentIdInOrderByIdAsc(Collection<String> parentIds);

    List<Comment> findByAuthorIdAndStatus(String authorId, CommentStatus status);
}
