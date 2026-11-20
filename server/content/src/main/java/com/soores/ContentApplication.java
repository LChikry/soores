package com.soores;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

// Resources, guides, paths, subjects, search, reports and moderation. Publishes content-contents and
// content-moderation; keeps copies of iam-users and community-comments, and takes community-scores (Microhooks).
@SpringBootApplication
@EnableScheduling // runs @Scheduled jobs like DraftCleanupJob
public class ContentApplication {

	public static void main(String[] args) {
		SpringApplication.run(ContentApplication.class, args);
	}

}
