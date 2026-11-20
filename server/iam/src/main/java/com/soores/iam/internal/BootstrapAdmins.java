package com.soores.iam.internal;

import com.soores.shared.Role;
import com.soores.iam.UserAdmin;
import java.util.Arrays;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

// ADMINISTRATOR is granted only through configuration: soores.bootstrap-admins (env SOORES_BOOTSTRAP_ADMINS), a
// comma-separated list of emails, promotes those accounts at startup. An email without an account is skipped (the
// next start promotes it once the person has signed up).
@Component
class BootstrapAdmins implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(BootstrapAdmins.class);

    private final String emails;
    private final UserRepository users;
    private final UserAdmin admin;

    BootstrapAdmins(@Value("${soores.bootstrap-admins:}") String emails, UserRepository users, UserAdmin admin) {
        this.emails = emails;
        this.users = users;
        this.admin = admin;
    }

    @Override
    public void run(ApplicationArguments args) {
        Arrays.stream(emails.split(","))
                .map(e -> e.trim().toLowerCase(Locale.ROOT))
                .filter(e -> !e.isEmpty())
                .forEach(email -> users.findByEmail(email).ifPresentOrElse(
                        user -> {
                            if (user.getRole() != Role.ADMINISTRATOR) {
                                admin.setRole(user.getId(), Role.ADMINISTRATOR);
                                log.info("Promoted {} to ADMINISTRATOR (soores.bootstrap-admins)", email);
                            }
                        },
                        () -> log.info("soores.bootstrap-admins: no account for {} yet", email)));
    }
}
