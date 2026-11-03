package com.soores.resources.internal;

import com.soores.resources.internal.metadata.Metadata;
import com.soores.resources.internal.metadata.MetadataFetchers;
import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ResourceDraftService {

    // DraftCleanupJob deletes older drafts every hour; until it runs, they are already treated as gone.
    static final Duration LIFETIME = Duration.ofHours(24);

    private final ResourceDraftRepository drafts;
    private final ResourceRepository resources;
    private final HostRepository hosts;
    private final LanguageRepository languages;
    private final MetadataFetchers fetcher;

    public ResourceDraftService(ResourceDraftRepository drafts, ResourceRepository resources,
                                HostRepository hosts, LanguageRepository languages, MetadataFetchers fetcher) {
        this.drafts = drafts;
        this.resources = resources;
        this.hosts = hosts;
        this.languages = languages;
        this.fetcher = fetcher;
    }

    // Step 1: a link becomes a draft with whatever could be fetched. The same link again resumes that draft.
    @Transactional
    public ResourceDraft create(String rawUrl, String ownerId) {
        URI url = UrlNormalizer.normalize(rawUrl);
        resources.findByNormalizedUrl(url.toString()).ifPresent(existing -> {
            throw new AlreadyAResourceException(existing.getId());
        });
        var existing = drafts.findByOwnerIdAndNormalizedUrl(ownerId, url.toString());
        if (existing.isPresent() && !expired(existing.get())) {
            return existing.get();
        }
        existing.ifPresent(expired -> {
            drafts.delete(expired);
            drafts.flush(); // Hibernate inserts before it deletes: without this, the new row hits the unique index
        });

        Metadata metadata = fetcher.fetch(url);
        String hostName = UrlNormalizer.hostName(url);
        Host host = hosts.findByName(hostName).orElseGet(() -> hosts.save(new Host(hostName)));
        Language language = metadata.languageCode() == null ? null
                : languages.findByCode(metadata.languageCode()).orElse(null);
        return drafts.saveAndFlush(new ResourceDraft(ownerId, url.toString(), host, language, metadata));
    }

    // Someone else's draft answers the same as a missing one: nobody learns which links others are adding.
    @Transactional(readOnly = true)
    public ResourceDraft get(String id, String ownerId) {
        return drafts.findByIdAndOwnerId(id, ownerId)
                .filter(draft -> !expired(draft))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Draft not found or expired"));
    }

    @Transactional(readOnly = true)
    public List<ResourceDraft> mine(String ownerId) {
        return drafts.findByOwnerIdAndCreatedAtAfterOrderByCreatedAtDesc(ownerId, Instant.now().minus(LIFETIME));
    }

    @Transactional
    public void discard(String id, String ownerId) {
        drafts.delete(get(id, ownerId));
    }

    static boolean expired(ResourceDraft draft) {
        return draft.getCreatedAt().isBefore(Instant.now().minus(LIFETIME));
    }
}
