package com.soores.resources.internal;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.concurrent.TimeUnit;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

// release_1.md: drafts get deleted after 24 hours (or when submitted, see ResourceService.create).
@Component
public class DraftCleanupJob {

    private final ResourceDraftRepository drafts;

    public DraftCleanupJob(ResourceDraftRepository drafts) {
        this.drafts = drafts;
    }

    @Scheduled(fixedRate = 1, timeUnit = TimeUnit.HOURS)
    @Transactional
    public void deleteExpiredDrafts() {
        drafts.deleteByCreatedAtBefore(Instant.now().minus(24, ChronoUnit.HOURS));
    }
}
