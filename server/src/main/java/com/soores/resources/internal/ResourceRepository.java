package com.soores.resources.internal;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResourceRepository extends JpaRepository<Resource, String> {
    Optional<Resource> findByNormalizedUrl(String normalizedUrl);
    boolean existsByNormalizedUrl(String normalizedUrl);

    // Cursor pagination: ULIDs sort by creation time, so "id < cursor" = "older than the last one I saw".
    List<Resource> findByIdLessThan(String cursor, Pageable page);
    List<Resource> findByTitleContainingIgnoreCaseAndIdLessThan(String q, String cursor, Pageable page);
}
