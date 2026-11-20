plugins {
	`java-library`
}

dependencies {
	compileOnly("net.bytebuddy:byte-buddy:1.18.17") // runs inside the Byte Buddy Gradle plugin, which brings it
}
