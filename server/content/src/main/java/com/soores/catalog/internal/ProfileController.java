package com.soores.catalog.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.users.UserDirectory;
import com.soores.users.UserDirectory.PublicProfile;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

// Public profile page (FR-CNT-02): iam's public fields plus how many visible resources, guides and paths the user
// published, counted in content_index. Lives in catalog because catalog may read iam, not the other way round.
// The lists themselves come from GET /contents?contributorId=...
@RestController
@RequestMapping("/api/v1/profiles")
public class ProfileController {
    record ContributionCounts(@Schema(requiredMode = REQUIRED) int resources, @Schema(requiredMode = REQUIRED) int guides,
                              @Schema(requiredMode = REQUIRED) int paths) {}
    record ProfileResponse(@Schema(requiredMode = REQUIRED) String id, @Schema(requiredMode = REQUIRED) String username,
                           @Schema(requiredMode = REQUIRED) String displayName, String avatarUrl, String bio,
                           @Schema(requiredMode = REQUIRED) List<String> links,
                           @Schema(requiredMode = REQUIRED) Instant joinedAt,
                           @Schema(requiredMode = REQUIRED) ContributionCounts contributions) {}

    private final UserDirectory users;
    private final NamedParameterJdbcTemplate jdbc;

    public ProfileController(UserDirectory users, NamedParameterJdbcTemplate jdbc) {
        this.users = users;
        this.jdbc = jdbc;
    }

    // Case-insensitive: /u/Amina.K and /u/amina.k are the same page.
    @GetMapping("/{username}")
    @Operation(operationId = "getProfile")
    @Transactional(readOnly = true)
    public ProfileResponse get(@PathVariable String username) {
        PublicProfile profile = users.findProfile(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        Map<String, Integer> counts = new java.util.HashMap<>();
        jdbc.query("""
                SELECT content_type, COUNT(*) AS n FROM content_index
                WHERE contributor_id = :id AND visible GROUP BY content_type
                """, new MapSqlParameterSource("id", profile.summary().id()),
                rs -> { counts.put(rs.getString("content_type"), rs.getInt("n")); });
        var s = profile.summary();
        return new ProfileResponse(s.id(), s.username(), s.displayName(), s.avatarUrl(), profile.bio(), profile.links(),
                s.joinedAt(), new ContributionCounts(counts.getOrDefault("RESOURCE", 0),
                counts.getOrDefault("GUIDE", 0), counts.getOrDefault("PATH", 0)));
    }
}
