// Omar Iraqi's Microhooks (github.com/oiraqi/microhooks), vendored for SOORES. README.md lists what changed.
subprojects {
	group = "io.microhooks"
	version = "1.0-soores"
	repositories {
		mavenCentral()
	}
	plugins.withId("java") {
		the<JavaPluginExtension>().toolchain.languageVersion = JavaLanguageVersion.of(25)
	}
}
