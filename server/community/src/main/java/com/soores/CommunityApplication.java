package com.soores;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

// Votes, comments and scores. Publishes community-comments and community-scores; keeps copies of iam-users and
// content-contents, and takes moderators' comment decisions from content-moderation (Microhooks).
@SpringBootApplication
public class CommunityApplication {

	public static void main(String[] args) {
		SpringApplication.run(CommunityApplication.class, args);
	}

}
