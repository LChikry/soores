package com.soores.resources.internal;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProviderRepository extends JpaRepository<Provider, String> {
    Optional<Provider> findByNameIgnoreCase(String name);
    List<Provider> findTop20ByNameStartingWithIgnoreCaseOrderByName(String prefix);
}
