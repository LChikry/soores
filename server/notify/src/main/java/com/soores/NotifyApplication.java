package com.soores;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

// Push notifications through Firebase Cloud Messaging, and subject subscriptions. Publishes nothing; reads iam-users,
// content-contents, community-comments and content-moderation (Microhooks) and pushes to the browsers that asked.
@SpringBootApplication
@EnableAsync // pushes leave on another thread: a slow Firebase never holds up the stream consumer
public class NotifyApplication {

	public static void main(String[] args) {
		SpringApplication.run(NotifyApplication.class, args);
	}

}
