// What every SOORES service shares: error format, security rules, rate limits, the content contract, Microhooks,
// and the test fixtures (a browser, the containers, signed-in users).
plugins {
	`java-library`
	`java-test-fixtures`
}

group = "com.soores"

java {
	toolchain {
		languageVersion = JavaLanguageVersion.of(25)
	}
}

repositories {
	mavenCentral()
}

dependencies {
	api(platform("org.springframework.boot:spring-boot-dependencies:4.1.1"))
	api(platform("org.springframework.modulith:spring-modulith-bom:2.1.1"))
	api("org.springframework.boot:spring-boot-starter-webmvc")
	api("org.springframework.boot:spring-boot-starter-security")
	api("org.springframework.boot:spring-boot-starter-validation")
	api("org.springframework.modulith:spring-modulith-starter-core")
	api("org.springdoc:springdoc-openapi-starter-webmvc-ui:3.1.1")
	api("io.microhooks:spring")
	api("io.microhooks:kafka")
	api("org.springframework.boot:spring-boot-starter-session-data-redis") // one session store for every service
	implementation("com.github.f4b6a3:ulid-creator:5.2.3")
	implementation("com.bucket4j:bucket4j_jdk17-core:8.21.0") // sign-in and sign-up rate limits
	implementation("com.github.ben-manes.caffeine:caffeine") // keeps one rate-limit bucket per key, expiring idle ones
	// ReadReplicaConfig, used only by a service with a database replica: every service brings these through JPA and
	// actuator already.
	compileOnly("org.springframework.boot:spring-boot-starter-jdbc")
	compileOnly("org.springframework.boot:spring-boot-hibernate")
	compileOnly("org.springframework.boot:spring-boot-health")

	testFixturesApi("org.springframework.boot:spring-boot-starter-test")
	testFixturesApi("org.springframework.boot:spring-boot-testcontainers")
	testFixturesApi("org.springframework.boot:spring-boot-starter-jdbc")
	testFixturesApi("org.testcontainers:testcontainers-junit-jupiter")
	testFixturesApi("org.testcontainers:testcontainers-postgresql")
	testFixturesApi("org.testcontainers:testcontainers-kafka")
	testFixturesApi("org.awaitility:awaitility")
	testFixturesImplementation("org.apache.kafka:kafka-clients") // TestStreams reads and writes Microhooks topics
}
