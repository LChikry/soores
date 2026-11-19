package com.soores.shared.content;

// Points at one item of any module: (type, id) is unique across the platform.
public record ContentRef(ContentType type, String id) {
}
