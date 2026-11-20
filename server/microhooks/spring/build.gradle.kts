plugins {
	`java-library`
}

dependencies {
	api(project(":core"))
	compileOnly("org.springframework.boot:spring-boot:4.1.1") // the application brings Spring
	compileOnly("jakarta.persistence:jakarta.persistence-api:3.2.0")
	compileOnly("jakarta.transaction:jakarta.transaction-api:2.0.1")
}
