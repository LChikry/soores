package com.soores.resources.internal;

import com.soores.resources.internal.metadata.Metadata;
import com.soores.resources.internal.metadata.MetadataFetchers;
import java.net.URI;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ResourceDraftService {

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

    @Transactional
    public ResourceDraft create(String rawUrl) {
        URI url = UrlNormalizer.normalize(rawUrl);
        resources.findByNormalizedUrl(url.toString()).ifPresent(existing -> {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This link is already a resource: " + existing.getId());
        });
        Metadata metadata = fetcher.fetch(url);
        String hostName = UrlNormalizer.hostName(url);
        Host host = hosts.findByName(hostName).orElseGet(() -> hosts.save(new Host(hostName)));
        Language language = metadata.languageCode() == null ? null
                : languages.findByCode(metadata.languageCode()).orElse(null);
        return drafts.save(new ResourceDraft(url.toString(), host, language, metadata));
    }
}
