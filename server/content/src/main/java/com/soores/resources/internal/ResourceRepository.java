package com.soores.resources.internal;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

// Lists and search go through ResourceSpecifications (JpaSpecificationExecutor).
public interface ResourceRepository extends JpaRepository<Resource, String>, JpaSpecificationExecutor<Resource> {
    Optional<Resource> findByNormalizedUrl(String normalizedUrl);
    boolean existsByNormalizedUrl(String normalizedUrl);
    List<Resource> findByContributorIdAndStatus(String contributorId, ResourceStatus status);

    // Resources on a host or its subdomains, for blocking a whole website.
    @Query("SELECT r FROM Resource r WHERE r.host.name = :host OR r.host.name LIKE CONCAT('%.', :host)")
    List<Resource> onHost(@Param("host") String host);
}
