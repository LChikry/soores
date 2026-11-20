package com.soores.resources.internal;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HostRepository extends JpaRepository<Host, String> {
    Optional<Host> findByName(String name);
    List<Host> findTop20ByNameStartingWithIgnoreCaseOrderByName(String prefix);
}
