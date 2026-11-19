package com.soores.curation.internal;

import java.util.List;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

// curation_prerequisites: one table for guides and paths (owner_type says which), so it is read and written here
// rather than mapped onto both entities.
@Component
class Prerequisites {
    record Ref(RefType type, String id) {}

    private final NamedParameterJdbcTemplate jdbc;

    Prerequisites(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    List<Ref> of(String ownerType, String ownerId) {
        return jdbc.query("""
                SELECT prereq_type, prereq_id FROM curation_prerequisites
                WHERE owner_type = :type AND owner_id = :id ORDER BY position
                """, new MapSqlParameterSource("type", ownerType).addValue("id", ownerId),
                (rs, n) -> new Ref(RefType.valueOf(rs.getString(1)), rs.getString(2)));
    }

    @Transactional
    void replace(String ownerType, String ownerId, List<Ref> refs) {
        MapSqlParameterSource key = new MapSqlParameterSource("type", ownerType).addValue("id", ownerId);
        jdbc.update("DELETE FROM curation_prerequisites WHERE owner_type = :type AND owner_id = :id", key);
        for (int i = 0; i < refs.size(); i++) {
            jdbc.update("""
                    INSERT INTO curation_prerequisites (owner_type, owner_id, position, prereq_type, prereq_id)
                    VALUES (:type, :id, :position, :prereqType, :prereqId)
                    """, new MapSqlParameterSource("type", ownerType).addValue("id", ownerId).addValue("position", i)
                    .addValue("prereqType", refs.get(i).type().name()).addValue("prereqId", refs.get(i).id()));
        }
    }
}
