package com.soores.resources.internal;

import org.springframework.data.jpa.repository.JpaRepository;

public interface BlockedUrlRepository extends JpaRepository<BlockedUrl, String> {
}
