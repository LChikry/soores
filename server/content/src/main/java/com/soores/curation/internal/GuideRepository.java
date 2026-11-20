package com.soores.curation.internal;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.util.Optional;

public interface GuideRepository extends JpaRepository<Guide, String> {
    // A save locks the row, so two saves of the same version can't both pass the version check.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT g FROM Guide g WHERE g.id = :id")
    Optional<Guide> lockById(@Param("id") String id);

    // Guides showing this resource, as the main one or a supplement.
    @Query("""
            SELECT DISTINCT g FROM Guide g LEFT JOIN g.supplements s
            WHERE g.status IN :statuses AND (g.mainResourceId = :resourceId OR s.resourceId = :resourceId)
            """)
    List<Guide> usingResource(@Param("resourceId") String resourceId,
                              @Param("statuses") Collection<CurationStatus> statuses);

    List<Guide> findByAuthorIdAndStatusOrderByUpdatedAtDesc(String authorId, CurationStatus status);

    List<Guide> findByStatusIn(Collection<CurationStatus> statuses);
}
