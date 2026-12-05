# Microhooks (vendored)

[Microhooks](https://github.com/oiraqi/microhooks) by Omar Iraqi (Apache-2.0, see `LICENSE.txt` and `NOTICE.txt`):
declare on an entity what other services need (`@Source`, `@Projection`, `@CustomSource`) and on the receiving side
where it goes (`@Sink`, `@CustomSink`, `@ProcessEvent`). At build time its builder adds the hooks to the classes and
writes the context to `.microhooks/`; at run time it publishes and consumes the events on Kafka.

This folder holds the four parts SOORES uses, copied from `oiraqi/microhooks@ac1b181`: `core`, `spring`
(containers/spring), `kafka` (brokers/kafka) and `builder`, as one Gradle build that the services include. Left out:
the RabbitMQ stub, the Micronaut and Quarkus containers, the examples, and the AspectJ logging aspect nothing used.

## What we changed, and why

SOORES couldn't run it as it was. Each change is small and could go back upstream.

1. **Record ids are strings.** Microhooks keyed every record by a `long` (`Long.parseLong`, Kafka's
   `LongSerializer`, a `long microhooksSourceId` on sinks); SOORES ids are ULID strings. The id is also read from the
   `@Id` field itself, as JPA does, so an entity needs no public getter. `@ProcessEvent` methods take
   `(String id, Event<JsonNode> event)`.
2. **One Jackson mapper** (`EventSerdes.mapper()`), which knows `java.time` (otherwise any entity with an `Instant`
   fails to publish), reads and writes fields directly, and lets a sink keep only the fields it declares.
3. **Config and context load on first use**, not only when the application is ready: Spring creates `@CustomSink`
   beans earlier, and a startup task may save an entity first. `application.properties` is read from the classpath
   (also inside a jar), and `MICROHOOKS_SERVICE_NAME` / `MICROHOOKS_BROKER_CLUSTER` (environment or system property)
   override it, so a container or a test points at its own Kafka.
4. **Sink updates copy every field type** (Jackson `readerForUpdating`) and report whether the record was found:
   `SpringSinkRepository.update` always returned `false`, so every update was followed by a duplicate insert.
5. **A new consumer group reads a stream from the beginning** (`auto.offset.reset=earliest`), so a sink that starts
   after its source still builds the whole view.
6. **The Kafka producer and consumer close when the service stops.** Buffered events are sent, and the consumer
   leaves its group at once, so another copy takes over its partitions during a rolling update instead of waiting for
   the broker's session timeout.
7. **The builder** writes `.microhooks/` into the project folder (Gradle's `user.dir`; a Gradle daemon's own working
   directory is elsewhere) and forgets each build's context once saved (a reused daemon kept it in static fields and
   registered sinks twice).
8. **Custom sinks can react to records** (added 2026-12-05 for the notify service). A `@ProcessEvent` whose label is a
   record label (`_R_C_`, `_R_U_`, `_R_D_`) is now called after the entity sinks copied the record, with the event's
   timestamp; a stream with custom sinks only no longer fails on record events. Existing custom sinks ask for their
   own labels only, so nothing else changes.

Known limit, unchanged: events are published from JPA's `@PostPersist`/`@PostUpdate`, before the transaction commits,
and there is no outbox, so a rollback after publishing leaks one event.
