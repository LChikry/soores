package com.soores.iam.internal;

import com.soores.shared.Role;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, String> {
    Optional<User> findByEmail(String email);
    Optional<User> findByUsernameIgnoreCase(String username);
    boolean existsByEmail(String email);
    boolean existsByUsernameIgnoreCase(String username);

    // Admin search (FR-ADM-01): username or email contains q, newest accounts first, cursor = the last id seen.
    // q arrives with LIKE wildcards escaped (see AdminUserController).
    @Query("""
            SELECT u FROM User u
            WHERE (:q IS NULL OR LOWER(u.username) LIKE :q ESCAPE '\\' OR LOWER(u.email) LIKE :q ESCAPE '\\')
              AND (:role IS NULL OR u.role = :role)
              AND (:status IS NULL OR u.status = :status)
              AND u.id < :before
            ORDER BY u.id DESC
            """)
    List<User> search(@Param("q") String q, @Param("role") Role role, @Param("status") UserStatus status,
                      @Param("before") String before, Pageable page);
}
