package com.soores.community.internal;

import com.soores.iam.UserDirectory;
import com.soores.shared.ApiException;
import com.soores.shared.content.ContentInfo;
import com.soores.shared.content.ContentProvider;
import com.soores.shared.content.ContentType;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

// The checks votes and comments share: the target is a resource, guide or path that exists and is visible (asked
// through the ContentProvider SPI, so community never imports resources or curation), and the user isn't banned.
@Component
class CommunityGuard {

    private final List<ContentProvider> providers;
    private final UserDirectory users;

    CommunityGuard(List<ContentProvider> providers, UserDirectory users) {
        this.providers = providers;
        this.users = users;
    }

    ContentInfo visibleTarget(ContentType type, String id) {
        if (type != ContentType.RESOURCE && type != ContentType.GUIDE && type != ContentType.PATH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only resources, guides and paths take votes and comments");
        }
        return ContentProvider.forType(providers, type).find(id)
                .filter(ContentInfo::visible)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Content not found"));
    }

    // Their sessions are ended at the ban, so this only catches a request racing the ban.
    void requireNotBanned(String userId) {
        if (users.isBanned(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "banned", "This account is banned");
        }
    }
}
