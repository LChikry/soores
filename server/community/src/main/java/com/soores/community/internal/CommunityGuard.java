package com.soores.community.internal;

import com.soores.shared.ApiException;
import com.soores.shared.content.ContentInfo;
import com.soores.shared.content.ContentType;
import com.soores.users.UserDirectory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

// The checks votes and comments share: the target is a resource, guide or path that exists and is visible (read from
// community's copy of content-contents, so community never calls content), and the user isn't banned.
@Component
class CommunityGuard {

    private final ContentViewRepository contents;
    private final UserDirectory users;

    CommunityGuard(ContentViewRepository contents, UserDirectory users) {
        this.contents = contents;
        this.users = users;
    }

    ContentInfo visibleTarget(ContentType type, String id) {
        if (type != ContentType.RESOURCE && type != ContentType.GUIDE && type != ContentType.PATH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only resources, guides and paths take votes and comments");
        }
        return contents.findById(id).filter(c -> c.getType() == type && c.isVisible()).map(ContentView::info)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Content not found"));
    }

    // Their sessions are ended at the ban, so this only catches a request racing the ban.
    void requireNotBanned(String userId) {
        if (users.isBanned(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "banned", "This account is banned");
        }
    }
}
