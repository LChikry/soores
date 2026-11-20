package com.soores.iam.internal;

import io.microhooks.internal.SourceListener;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

// Dev only (soores.replay-on-startup): the seed inserts users with SQL, which Microhooks doesn't see. At startup every
// user goes once through Microhooks' own update hook, so content and community get their copies.
@Component
@ConditionalOnProperty("soores.replay-on-startup")
class UserReplay implements ApplicationRunner {

    private final UserRepository users;

    UserReplay(UserRepository users) {
        this.users = users;
    }

    @Override
    @Transactional(readOnly = true)
    public void run(ApplicationArguments args) throws Exception {
        SourceListener microhooks = new SourceListener();
        for (User user : users.findAll()) {
            microhooks.onPostUpdate(user);
        }
    }
}
