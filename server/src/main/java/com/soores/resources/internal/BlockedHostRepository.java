package com.soores.resources.internal;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BlockedHostRepository extends JpaRepository<BlockedHost, String> {
    // Is this host, or a domain it belongs to, blocked? "video.example.com" is blocked by "example.com".
    @Query("SELECT b FROM BlockedHost b WHERE :host = b.hostName OR :host LIKE CONCAT('%.', b.hostName)")
    List<BlockedHost> matching(@Param("host") String host);
}
