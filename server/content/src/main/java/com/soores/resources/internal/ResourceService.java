package com.soores.resources.internal;

import com.soores.shared.CurrentUser;
import com.soores.shared.CursorPage;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.hibernate.Hibernate;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ResourceService {

    // Sorts after every real ULID, so "id < this" means "no cursor yet: start from the newest".
    private static final String AFTER_EVERY_ID = "ZZZZZZZZZZZZZZZZZZZZZZZZZZ";
    private static final int MAX_PAGE_SIZE = 50;

    private final ResourceRepository resources;
    private final ResourceDraftRepository drafts;
    private final ResourceTypeRepository types;
    private final ProviderRepository providers;
    private final LanguageRepository languages;
    private final ResourceEvents events;

    public ResourceService(ResourceRepository resources, ResourceDraftRepository drafts,
                           ResourceTypeRepository types, ProviderRepository providers, LanguageRepository languages,
                           ResourceEvents events) {
        this.resources = resources;
        this.drafts = drafts;
        this.types = types;
        this.providers = providers;
        this.languages = languages;
        this.events = events;
    }

    @Transactional(readOnly = true)
    public CursorPage<Resource> list(String q, String cursor, int limit) {
        int size = Math.min(Math.max(limit, 1), MAX_PAGE_SIZE);
        String before = cursor == null || cursor.isBlank() ? AFTER_EVERY_ID : cursor;
        Specification<Resource> where = ResourceSpecifications.idBefore(before).and(ResourceSpecifications.visible());
        if (q != null && !q.isBlank()) {
            where = where.and(ResourceSpecifications.titleHasEveryWord(q));
        }
        List<Resource> found = resources.findBy(where, query -> query
                .sortBy(Sort.by(Sort.Direction.DESC, "id")) // newest first
                .limit(size + 1)                             // +1 to see if more exist
                .all());
        boolean more = found.size() > size;
        List<Resource> items = more ? found.subList(0, size) : found;
        items.forEach(ResourceService::loadCollections);
        String nextCursor = more ? items.get(items.size() - 1).getId() : null;
        return new CursorPage<>(items, nextCursor);
    }

    // A removed resource is still shown to its contributor and to moderators (with the reason); everyone else gets 404.
    @Transactional(readOnly = true)
    public Resource get(String id) {
        Resource resource = resources.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource not found"));
        if (!resource.isVisible() && !mayManage(resource)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Resource not found");
        }
        loadCollections(resource);
        return resource;
    }

    // The response lists subtitles and prerequisites. Loaded here, inside the read-only transaction, so a visitor's
    // whole page is read from the database replica (ReadReplica); loaded later, they'd be read from the primary.
    private static void loadCollections(Resource resource) {
        Hibernate.initialize(resource.getSubtitles());
        Hibernate.initialize(resource.getPrerequisites());
    }

    // The contributor or a moderator: they see a removed resource and why it was removed.
    static boolean mayManage(Resource resource) {
        String me = CurrentUser.idOrNull();
        return CurrentUser.isModerator() || (me != null && me.equals(resource.getContributorId()));
    }

    @Transactional
    public Resource create(CreateResourceRequest request, String contributorId) {
        // Only the draft's owner can publish it; anyone else gets the same 404 as for a missing draft.
        ResourceDraft draft = drafts.findByIdAndOwnerId(request.draftId(), contributorId)
                .filter(d -> !d.isExpired())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Draft not found or expired"));
        resources.findByNormalizedUrl(draft.getNormalizedUrl()).ifPresent(existing -> {
            throw new AlreadyAResourceException(existing.getId()); // someone published the same link meanwhile
        });
        if (request.exitLevel().rank() < request.entryLevel().rank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The exit level can't be below the entry level");
        }
        String title = hasText(request.title()) ? request.title().trim() : draft.getTitle();
        if (!hasText(title)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A title is required: none could be fetched");
        }
        // For each fetched value: null keeps it, "" removes it, anything else replaces it.
        String description = confirmed(request.description(), draft.getDescription());
        String instructors = confirmed(request.instructors(), draft.getInstructors());
        Language language = request.languageCode() == null ? draft.getLanguage()
                : !hasText(request.languageCode()) ? null
                : languages.findByCode(request.languageCode().trim().toLowerCase())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown language code"));
        ResourceType type = types.findByNameIgnoreCase(request.resourceType().trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown resource type"));
        Provider provider = hasText(request.providerName()) ? findOrCreateProvider(request.providerName().trim()) : draft.getProvider();
        Integer duration = request.estimatedDurationMinutes() != null ? request.estimatedDurationMinutes() : draft.getEstimatedDuration();

        Set<String> codes = new HashSet<>();
        for (String code : orEmpty(request.subtitleLanguageCodes())) codes.add(code.trim().toLowerCase());
        Set<Language> subtitles = new HashSet<>(languages.findByCodeIn(codes));
        if (subtitles.size() != codes.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown subtitle language code");
        }
        Set<String> prerequisiteIds = new HashSet<>(orEmpty(request.prerequisiteIds()));
        Set<Resource> prerequisites = new HashSet<>(resources.findAllById(prerequisiteIds));
        if (prerequisites.size() != prerequisiteIds.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown prerequisite resource id");
        }

        ConfirmedMetadata metadata = new ConfirmedMetadata(title, description, instructors, language, provider, type, duration);
        Resource resource = resources.save(new Resource(draft, metadata, contributorId, request.subjectId(),
                request.entryLevel(), request.exitLevel(), request.materialPurpose(), subtitles, prerequisites));
        drafts.delete(draft); // a draft is deleted once it is submitted
        events.upserted(resource); // catalog indexes it for search
        return resource;
        // An unknown subjectId is refused by the database's foreign key: ErrorHandler answers 400.
    }

    private Provider findOrCreateProvider(String name) {
        return providers.findByNameIgnoreCase(name).orElseGet(() -> providers.save(new Provider(name)));
    }

    private static String confirmed(String sent, String fetched) {
        if (sent == null) return fetched;
        return hasText(sent) ? sent.trim() : null;
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private static List<String> orEmpty(List<String> values) {
        return values == null ? List.of() : values;
    }
}
