package com.soores.curation.internal;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PathRepository extends JpaRepository<Path, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Path p WHERE p.id = :id")
    Optional<Path> lockById(@Param("id") String id);

    // Paths with one of these resources or guides as an item.
    @Query("""
            SELECT DISTINCT p FROM Path p JOIN p.sections s JOIN s.items i
            WHERE p.status IN :statuses AND i.itemType = :type AND i.refId IN :refIds
            """)
    List<Path> usingItems(@Param("type") ItemType type, @Param("refIds") Collection<String> refIds,
                          @Param("statuses") Collection<CurationStatus> statuses);

    List<Path> findByAuthorIdAndStatusOrderByUpdatedAtDesc(String authorId, CurationStatus status);

    List<Path> findByStatusIn(Collection<CurationStatus> statuses);
}
