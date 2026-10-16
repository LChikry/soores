package com.soores.resources.internal;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LanguageRepository extends JpaRepository<Language, String> {
    Optional<Language> findByCode(String code);
    List<Language> findByCodeIn(Collection<String> codes);
}
