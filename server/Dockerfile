# One image recipe for the three services: docker build --build-arg SERVICE=iam|content|community server/
# (deploy/stack.yml builds all three).

# Build: Gradle compiles the service and runs Microhooks' build step, which writes .microhooks/ next to the sources.
FROM eclipse-temurin:25-jdk AS build
ARG SERVICE
WORKDIR /server
COPY . .
WORKDIR /server/${SERVICE}
RUN --mount=type=cache,target=/root/.gradle,sharing=locked ../gradlew bootJar --no-daemon --quiet

# Run: the JRE, the jar, and the Microhooks context, which the service loads from its working directory.
FROM eclipse-temurin:25-jre
ARG SERVICE
WORKDIR /app
COPY --from=build /server/${SERVICE}/build/libs/${SERVICE}-0.0.1-SNAPSHOT.jar app.jar
COPY --from=build /server/${SERVICE}/.microhooks .microhooks
RUN useradd --system soores
USER soores
EXPOSE 8080
# The image has no curl: bash asks /actuator/health itself. Swarm waits for "healthy" before it moves on.
HEALTHCHECK --interval=10s --timeout=3s --start-period=90s --retries=3 \
  CMD bash -c 'exec 3<>/dev/tcp/localhost/8080 && printf "GET /actuator/health HTTP/1.0\r\n\r\n" >&3 && grep -q "\"UP\"" <&3'
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
