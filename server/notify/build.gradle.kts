buildscript {
	dependencies {
		classpath("io.microhooks:builder") // Microhooks' build step, run by the Byte Buddy plugin below
	}
}

plugins {
	java
	id("org.springframework.boot") version "4.1.1"
	id("io.spring.dependency-management") version "1.1.7"
	id("net.bytebuddy.byte-buddy-gradle-plugin") version "1.18.17"
}

group = "com.soores"
version = "0.0.1-SNAPSHOT"

java {
	toolchain {
		languageVersion = JavaLanguageVersion.of(25)
	}
}

repositories {
	mavenCentral()
}

extra["springModulithVersion"] = "2.1.1"

dependencies {
	implementation("com.soores:shared")
	implementation("org.springframework.boot:spring-boot-starter-actuator")
	implementation("org.springframework.boot:spring-boot-starter-data-jpa")
	implementation("org.springframework.boot:spring-boot-starter-flyway")
	implementation("org.flywaydb:flyway-database-postgresql")
	// Sends pushes through Firebase Cloud Messaging's HTTP v1 API: only the OAuth token for the service account, not
	// the whole Firebase Admin SDK (gRPC, Firestore...), which nothing here uses.
	implementation("com.google.auth:google-auth-library-oauth2-http:1.48.0")
	runtimeOnly("org.postgresql:postgresql")
	runtimeOnly("org.springframework.modulith:spring-modulith-runtime")
	testImplementation(testFixtures("com.soores:shared"))
	testImplementation("org.springframework.boot:spring-boot-starter-actuator-test")
	testImplementation("org.springframework.boot:spring-boot-starter-data-jpa-test")
	testImplementation("org.springframework.boot:spring-boot-starter-flyway-test")
	testImplementation("org.springframework.boot:spring-boot-starter-security-test")
	testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
	testImplementation("org.springframework.modulith:spring-modulith-starter-test")
	testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

dependencyManagement {
	imports {
		mavenBom("org.springframework.modulith:spring-modulith-bom:${property("springModulithVersion")}")
	}
}

// Microhooks reads the annotations at build time, adds its hooks to the classes and writes what it found to
// .microhooks/, which the service loads at startup. Its builder must see every class in one pass, so any source change
// reruns the whole transformation (a non-incremental input) and starts from an empty folder.
byteBuddy {
	transformation {
		plugin = io.microhooks.builder.Builder::class.java
	}
}

tasks.withType<net.bytebuddy.build.gradle.ByteBuddyTask>().configureEach {
	inputs.files(sourceSets.main.map { it.java })
	outputs.dir(".microhooks")
	doFirst { delete(".microhooks") }
}

tasks.withType<Test> {
	useJUnitPlatform()
	// `./gradlew test -PwriteOpenapi=true` lets OpenApiSpecTests rewrite openapi.json instead of comparing it.
	systemProperty("soores.openapi.write", providers.gradleProperty("writeOpenapi").getOrElse("false"))
}
