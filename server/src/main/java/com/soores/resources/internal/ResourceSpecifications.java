package com.soores.resources.internal;

import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import java.util.Arrays;
import org.springframework.data.jpa.domain.Specification;

// The WHERE clauses of resource lists, combined by ResourceService.list.
final class ResourceSpecifications {

    private ResourceSpecifications() {}

    // Cursor pagination: ULIDs sort by creation time, so "id < cursor" = "older than the last one I saw".
    static Specification<Resource> idBefore(String cursor) {
        return (root, query, cb) -> cb.lessThan(root.get("id"), cursor);
    }

    // Every word must appear somewhere in the title, ignoring case and accents. soores_unaccent(lower(title)) is the
    // expression of the trigram index in V6__search.sql: written differently, the index wouldn't be used.
    static Specification<Resource> titleHasEveryWord(String query) {
        return (root, criteriaQuery, cb) -> {
            Expression<String> title = cb.function("soores_unaccent", String.class, cb.lower(root.get("title")));
            return cb.and(Arrays.stream(query.trim().split("\\s+"))
                    .map(word -> cb.like(title,
                            cb.function("soores_unaccent", String.class, cb.lower(cb.literal("%" + escapeLike(word) + "%"))),
                            '\\'))
                    .toArray(Predicate[]::new));
        };
    }

    // "100%" must look for a percent sign, not for "100 followed by anything".
    private static String escapeLike(String word) {
        return word.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
