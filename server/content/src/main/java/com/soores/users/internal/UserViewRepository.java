package com.soores.users.internal;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserViewRepository extends JpaRepository<UserView, String> {
    Optional<UserView> findByUsernameIgnoreCase(String username);
}
