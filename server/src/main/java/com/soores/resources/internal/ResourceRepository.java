package com.soores.resources.internal;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

// Lists and search go through ResourceSpecifications (JpaSpecificationExecutor).
public interface ResourceRepository extends JpaRepository<Resource, String>, JpaSpecificationExecutor<Resource> {
    Optional<Resource> findByNormalizedUrl(String normalizedUrl);
    boolean existsByNormalizedUrl(String normalizedUrl);
}
