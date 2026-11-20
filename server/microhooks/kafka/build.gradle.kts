plugins {
	`java-library`
}

dependencies {
	api(project(":core"))
	implementation("org.apache.kafka:kafka-clients:4.2.1")
}
