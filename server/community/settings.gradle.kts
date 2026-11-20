plugins {
	// Downloads the JDK that build.gradle.kts asks for (25) when it isn't installed, on any machine and in CI.
	id("org.gradle.toolchains.foojay-resolver-convention") version "1.0.0"
}

rootProject.name = "community"
includeBuild("../shared")
includeBuild("../microhooks")
