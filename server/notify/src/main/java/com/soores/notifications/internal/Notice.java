package com.soores.notifications.internal;

import java.util.List;

// One notification before it is put in a device's language: the message keys' prefix (push/messages*.properties), their
// arguments, a body written by a person (a comment) or null for the message's own, the page it opens (without the
// language) and a tag (a newer notification with the same tag replaces the older one).
record Notice(String kind, List<Object> args, String body, String path, String tag) {

    // An argument to translate too: a content type ("type.RESOURCE").
    record Key(String key) {}

    static Notice newContent(String type, String id, String title) {
        return new Notice("newContent", List.of(new Key("type." + type), title), null, path(type, id), "content-" + id);
    }

    static Notice comment(String commenter, String type, String contentId, String title, String body, String commentId) {
        return new Notice("comment", List.of(commenter, title), shorten(body), path(type, contentId),
                "comment-" + commentId);
    }

    static Notice commentRemoved(String type, String contentId, String commentId, String reason) {
        return new Notice("commentRemoved", List.of(reason), null, path(type, contentId), "comment-" + commentId);
    }

    static Notice commentRestored(String type, String contentId, String commentId) {
        return new Notice("commentRestored", List.of(), null, path(type, contentId), "comment-" + commentId);
    }

    static Notice contentRemoved(String type, String id, String title, String reason) {
        return new Notice("contentRemoved", List.of(new Key("type." + type), title, reason), null, path(type, id),
                "content-" + id);
    }

    static Notice contentRestored(String type, String id, String title) {
        return new Notice("contentRestored", List.of(new Key("type." + type), title), null, path(type, id),
                "content-" + id);
    }

    static Notice banned(String reason) {
        return new Notice("banned", List.of(reason), null, "", "account");
    }

    static Notice unbanned() {
        return new Notice("unbanned", List.of(), null, "/sign-in", "account");
    }

    // The site's page for an item: /resources/{id}, /guides/{id}, /paths/{id}.
    static String path(String type, String id) {
        return switch (type) {
            case "GUIDE" -> "/guides/" + id;
            case "PATH" -> "/paths/" + id;
            default -> "/resources/" + id;
        };
    }

    private static String shorten(String text) {
        if (text == null) return null;
        String flat = text.replaceAll("\\s+", " ").strip();
        return flat.length() <= 140 ? flat : flat.substring(0, 139) + "…";
    }
}
