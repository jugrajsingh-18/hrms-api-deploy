# HRMS API Agent Guide

Use this file as the primary guide for future Codex sessions in this repository.

## Architecture

This project is a NestJS, PostgreSQL, and TypeORM backend using Clean Architecture and DDD-inspired module boundaries.

Each domain module under `src/modules/<module>` must keep this layout:

- `controllers/`: HTTP request handling only.
- `services/`: application orchestration and business use cases.
- `dto/`: request and response DTOs with validation and Swagger metadata.
- `domain/`: framework-independent domain classes and value logic.
- `mapper/`: DTO, domain, and entity transformation code.
- `infrastructure/entities/`: TypeORM persistence models.
- `infrastructure/repositories/`: database access abstractions.
- `<module>.module.ts`: Nest module wiring.

## Responsibilities

Controllers receive requests, rely on DTO validation, call services, and return DTO responses. They must not contain business logic, database calls, mappers, or logger calls.

Services orchestrate use cases. They may call repositories and mappers, but must not call TypeORM repositories directly.

Repositories are the only place where TypeORM repositories are used.

DTOs define API input and output shapes. Request DTOs carry validation decorators.

Mappers own all transformations between DTOs, domain objects, and TypeORM entities.

Domain classes must not import NestJS, TypeORM, Express, or other framework-specific APIs.

## Migrations

TypeORM `synchronize` is always disabled. Schema changes must be created and applied with migrations.

Use:

```bash
npm run migration:generate
npm run migration:run
npm run migration:revert
```

The CLI data source is `data-source.ts` in the repository root.

## Docker

Validate compose syntax:

```bash
docker compose config
```

Start the stack:

```bash
docker compose up --build
```

The compose stack exposes:

- API: `http://localhost:3000`
- Swagger: `http://localhost:3000/docs`
- PostgreSQL: `localhost:5432`
- Loki: `http://localhost:3100`
- Grafana: `http://localhost:3001`

## Coding Standards

Use strict TypeScript, Prettier, and ESLint. Keep `@typescript-eslint/no-unused-vars` clean.

Use UUID primary keys, audit columns, and soft deletes where applicable.

Do not return TypeORM entities from controllers. Return DTOs.

Do not skip mapper layers.

Do not put SQL, TypeORM repository access, or business logic in controllers.

Run these before handing off changes:

```bash
npm run lint
npm run build
docker compose config
```
