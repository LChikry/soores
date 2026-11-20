package com.soores.curation.internal;

import com.soores.shared.Ulid;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

// One step of a path section: a resource (with a typed annotation) or a guide (with a note only).
@Entity
@Table(name = "path_items")
public class PathItem {
    @Id
    @Column(name = "item_id")
    private String id;
    @Enumerated(EnumType.STRING)
    private ItemType itemType;
    private String refId;
    @JdbcTypeCode(SqlTypes.JSON)
    private Annotation annotation;

    protected PathItem() {}

    PathItem(ItemType itemType, String refId, Annotation annotation) {
        this.id = Ulid.next();
        this.itemType = itemType;
        this.refId = refId;
        this.annotation = annotation;
    }

    public String getId() { return id; }
    public ItemType getItemType() { return itemType; }
    public String getRefId() { return refId; }
    public Annotation getAnnotation() { return annotation; }
}
