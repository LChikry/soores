# Product Architecture

## Tech Stack

- Pnpm
- React with Next.js using PPR
- Typescript
- Java with SpringBoot
    - Spring Modulith
    - Hibernate
- PostgreSQL
- Microhooks (Omar Iraqi's framework) on Kafka, between services
- Redis, for the sessions all services share
- Docker Swarm, with an nginx gateway

## Architecture Model

Microservices: iam, content and community, each with its own database container, behind one gateway that also serves
the Next.js site. Each service is a small modular monolith inside (Spring Modulith). Services share data through
Microhooks materialized views and events, not calls. See the README's "Backend architecture".
