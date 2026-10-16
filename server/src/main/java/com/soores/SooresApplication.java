package com.soores;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling // runs @Scheduled jobs like DraftCleanupJob
public class SooresApplication {

	public static void main(String[] args) {
		SpringApplication.run(SooresApplication.class, args);
	}

}
