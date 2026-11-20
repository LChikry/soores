package com.soores.resources.internal;

import com.soores.resources.BlockKind;
import com.soores.resources.ResourceAdmin.BlockEntry;
import com.soores.resources.ResourceEdit;
import com.soores.shared.ApiException;
import com.soores.shared.content.EntryLevel;
import com.soores.shared.content.ExitLevel;
import java.net.URI;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

// The moderator side of resources, behind the public ResourceAdmin: metadata edits and the URL/host blocklist.
@Service
public class ResourceAdminService {

    private final ResourceRepository resources;
    private final ResourceTypeRepository types;
    private final LanguageRepository languages;
    private final ProviderRepository providers;
    private final BlockedUrlRepository blockedUrls;
    private final BlockedHostRepository blockedHosts;
    private final ResourceEvents events;

    ResourceAdminService(ResourceRepository resources, ResourceTypeRepository types, LanguageRepository languages,
                         ProviderRepository providers, BlockedUrlRepository blockedUrls,
                         BlockedHostRepository blockedHosts, ResourceEvents events) {
        this.resources = resources;
        this.types = types;
        this.languages = languages;
        this.providers = providers;
        this.blockedUrls = blockedUrls;
        this.blockedHosts = blockedHosts;
        this.events = events;
    }

    @Transactional
    public void edit(String id, ResourceEdit e) {
        Resource r = resources.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource not found"));
        if (e.title() != null && e.title().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The title can't be empty");
        }
        if (e.thumbnailUrl() != null && !e.thumbnailUrl().isBlank() && !e.thumbnailUrl().matches("^https?://\\S+$")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The thumbnail must be an http or https link");
        }
        EntryLevel entry = e.entryLevel() != null ? e.entryLevel() : r.getEntryLevel();
        ExitLevel exit = e.exitLevel() != null ? e.exitLevel() : r.getExitLevel();
        if (exit.rank() < entry.rank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The exit level can't be below the entry level");
        }
        Language language = e.languageCode() == null || e.languageCode().isBlank() ? null
                : languages.findByCode(e.languageCode().trim().toLowerCase(Locale.ROOT))
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown language code"));
        ResourceType type = e.resourceType() == null ? null : types.findByNameIgnoreCase(e.resourceType().trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown resource type"));
        Provider provider = e.providerName() == null || e.providerName().isBlank() ? null
                : providers.findByNameIgnoreCase(e.providerName().trim())
                        .orElseGet(() -> providers.save(new Provider(e.providerName().trim())));
        r.edit(e.title() == null ? null : e.title().trim(), e.description(), e.thumbnailUrl(), e.instructors(),
                language, provider, type, e.estimatedDurationMinutes(), e.subjectId(), e.entryLevel(), e.exitLevel(),
                e.materialPurpose());
        resources.saveAndFlush(r); // an unknown subjectId fails here, on the foreign key: ErrorHandler answers 400
        events.upserted(r);
    }

    // Blocking a link removes the resource that has it, if any.
    @Transactional
    public String blockUrl(String value, String reason, String actorId) {
        String url = UrlNormalizer.normalize(value).toString();
        if (!blockedUrls.existsById(url)) {
            blockedUrls.save(new BlockedUrl(url, reason, actorId));
        }
        resources.findByNormalizedUrl(url).ifPresent(r -> {
            if (r.remove("Blocked: " + reason)) events.visibilityChanged(r);
        });
        return url;
    }

    // Blocking a website removes every resource on it and its subdomains.
    @Transactional
    public String blockHost(String value, String reason, String actorId) {
        String host = hostName(value);
        if (!blockedHosts.existsById(host)) {
            blockedHosts.save(new BlockedHost(host, reason, actorId));
        }
        for (Resource r : resources.onHost(host)) {
            if (r.remove("Blocked: " + reason)) events.visibilityChanged(r);
        }
        return host;
    }

    // Unblocking doesn't restore what blocking removed: a moderator restores each resource on purpose.
    @Transactional
    public String unblock(BlockKind kind, String value) {
        String key = kind == BlockKind.URL ? UrlNormalizer.normalize(value).toString() : hostName(value);
        boolean existed = kind == BlockKind.URL ? blockedUrls.existsById(key) : blockedHosts.existsById(key);
        if (!existed) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Not on the blocklist");
        }
        if (kind == BlockKind.URL) blockedUrls.deleteById(key); else blockedHosts.deleteById(key);
        return key;
    }

    @Transactional(readOnly = true)
    public List<BlockEntry> blocklist() {
        List<BlockEntry> entries = new ArrayList<>();
        blockedHosts.findAll().forEach(b -> entries.add(
                new BlockEntry(BlockKind.HOST, b.getHostName(), b.getReason(), b.getCreatedBy(), b.getCreatedAt())));
        blockedUrls.findAll().forEach(b -> entries.add(
                new BlockEntry(BlockKind.URL, b.getNormalizedUrl(), b.getReason(), b.getCreatedBy(), b.getCreatedAt())));
        entries.sort(Comparator.comparing(BlockEntry::createdAt).reversed());
        return entries;
    }

    // Draft creation asks this before fetching anything (FR-SYS-03): 422 with code "blocked".
    void requireNotBlocked(URI normalizedUrl) {
        Optional<String> reason = blockedUrls.findById(normalizedUrl.toString()).map(BlockedUrl::getReason)
                .or(() -> blockedHosts.matching(UrlNormalizer.hostName(normalizedUrl)).stream().findFirst()
                        .map(BlockedHost::getReason));
        if (reason.isPresent()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, "blocked",
                    "This link or website is blocked by the moderators");
        }
    }

    // "https://www.Example.com/x" or "www.example.com" -> "example.com", the same way UrlNormalizer stores hosts.
    static String hostName(String value) {
        String text = value.trim();
        if (!text.contains("://")) text = "https://" + text;
        String host = UrlNormalizer.hostName(UrlNormalizer.normalize(text));
        if (!host.matches("^[a-z0-9.-]+\\.[a-z0-9-]+$")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This is not a valid host name");
        }
        return host;
    }
}
