# Server tools

DevTools = Restarts the server by itself after your changed code is compiled. No more stopping and pressing the start button every time. In IntelliJ, build the project or turn on automatic compilation so it can pick up the changes.

Source:

https://docs.spring.io/spring-boot/reference/using/devtools.html

Actuator = Gives us `http://localhost:8080/actuator/health`, which returns a small JSON response saying whether the app is healthy. It also checks the database connection once the database is configured. We can use this URL for deployment health checks too.

Source:

https://docs.spring.io/spring-boot/api/rest/actuator/health.html

springdoc-openapi / Swagger UI = Gives us a page at `http://localhost:8080/swagger-ui.html` that lists the endpoints we have built, with a "Try it out" button. We can test something like `POST /api/v1/subjects` without curl, and Lahoucine can see how to call the API from the frontend.

Source:

https://springdoc.org/

Testcontainers = Lets us run tests against a real PostgreSQL database in Docker. The tests can use a temporary database, so they don't touch our development or production data. We still need to write the tests that start and use it.

Source:

https://java.testcontainers.org/modules/databases/postgres/

Spring Modulith = Helps us keep IAM, resources, and catalog as separate modules inside the same app. We can write tests that catch circular dependencies or one module using another module's internal code.

Source:

https://docs.spring.io/spring-modulith/reference/verification.html

Spring Web = Lets us make endpoints like `GET /api/v1/resources` and `POST /api/v1/subjects`. It handles the incoming requests so our controllers can send back responses, usually JSON.

Source:

https://docs.spring.io/spring-boot/reference/web/servlet.html

Spring Data JPA = Helps us save, load, update, and delete database records using Java entities and repositories. We don't have to write SQL ourselves for every simple query.

Source:

https://docs.spring.io/spring-data/jpa/reference/

PostgreSQL Driver = Lets our Java server talk to PostgreSQL and send queries. PostgreSQL is where we'll store users, subjects, and resources once those features are built.

Source:

https://jdbc.postgresql.org/documentation/

Flyway Migration = Runs our numbered SQL files from `src/main/resources/db/migration` in order and remembers which ones already ran. That way we can apply the same database changes on both our machines and when we deploy. The PostgreSQL Flyway module lets it work with our database.

Source:

https://docs.spring.io/spring-boot/how-to/data-initialization.html

Validation = Lets us add rules like "this field cannot be blank" or "this must be an email address." Once we add the rules and enable validation on the request, Spring can reject bad input before it reaches our business logic.

Source:

https://docs.spring.io/spring-boot/reference/io/validation.html

Docker Compose Support = Lets Spring Boot start PostgreSQL from our `compose.yaml` while we work locally and find the database connection details. We need Docker running and Docker Compose installed.

Source:

https://docs.spring.io/spring-boot/reference/features/dev-services.html

ULID Creator = Makes unique IDs that sort by creation time. Our `Ulid.next()` helper uses it to make IDs for new records.

Source:

https://github.com/f4b6a3/ulid-creator

Spring Boot Testcontainers support = Connects our Spring Boot tests to containers. With `@ServiceConnection` on a PostgreSQL container, Spring Boot can get the database address, username, and password from it.

Source:

https://docs.spring.io/spring-boot/reference/testing/testcontainers.html

JUnit and test support = JUnit runs our tests. The Spring Boot test starters give us helpers to test controllers, repositories, validation, migrations, and Actuator. Modulith has helpers for testing modules too, and Testcontainers' JUnit support manages the containers we declare in our tests.

Source:

https://docs.spring.io/spring-boot/reference/testing/index.html

Spring Boot = Starts the server and sets up a lot of the tools based on the dependencies and settings we add. We can run the app without setting up a separate application server.

Source:

https://spring.io/projects/spring-boot/

Gradle with Kotlin DSL = Downloads the dependencies, compiles our code, runs tests, and builds the app. We put the settings in `build.gradle.kts`. The `gradlew` wrapper uses the project's Gradle version, so we don't need to install Gradle separately.

Source:

https://docs.gradle.org/current/userguide/what_is_gradle.html

Java 25 = The Java version we're using to write, compile, and run the server.

Source:

https://docs.oracle.com/en/java/javase/25/

## Add later

Spring Security = Handles login and lets us choose which endpoints need a signed-in user. We'll add it when we start sign-up and sign-in, since it starts protecting endpoints as soon as we add it.

Source:

https://docs.spring.io/spring-boot/reference/web/spring-security.html

Spring Session JDBC = Keeps login sessions in PostgreSQL instead of just in the server's memory. We'll add it with login so users can stay signed in even if a request reaches a different server instance.

Source:

https://docs.spring.io/spring-boot/reference/web/spring-session.html

RestClient = Lets our server call other websites and APIs, like YouTube and oEmbed, to get resource details. We'll add it when we build the metadata fetchers.

Source:

https://docs.spring.io/spring-boot/reference/io/rest-client.html

jsoup = Reads a web page's HTML so we can get things like its Open Graph title, description, and image. We'll add it when we build the Open Graph metadata fetcher.

Source:

https://jsoup.org/cookbook/extracting-data/selector-syntax
