package com.soores.resources.internal;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResourceDraftRepository extends JpaRepository<ResourceDraft, String> {
    long deleteByCreatedAtBefore(Instant cutoff); // DELETE ... WHERE created_at < cutoff

    Optional<ResourceDraft> findByIdAndOwnerId(String id, String ownerId);
    Optional<ResourceDraft> findByOwnerIdAndNormalizedUrl(String ownerId, String normalizedUrl);
    List<ResourceDraft> findByOwnerIdAndCreatedAtAfterOrderByCreatedAtDesc(String ownerId, Instant after);
}
