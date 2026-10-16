package com.soores.resources.internal;

import java.time.Instant;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResourceDraftRepository extends JpaRepository<ResourceDraft, String> {
    long deleteByCreatedAtBefore(Instant cutoff); // DELETE ... WHERE created_at < cutoff
}
