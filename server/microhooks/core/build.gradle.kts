plugins {
	`java-library`
}

dependencies {
	api("com.fasterxml.jackson.core:jackson-databind:2.21.5") // sinks receive Event<JsonNode>
	implementation("com.fasterxml.jackson.datatype:jackson-datatype-jsr310:2.21.5")
	implementation("commons-beanutils:commons-beanutils:1.11.0")
	compileOnly("jakarta.persistence:jakarta.persistence-api:3.2.0") // the application brings JPA
	compileOnly("org.projectlombok:lombok:1.18.48")
	annotationProcessor("org.projectlombok:lombok:1.18.48")
}
