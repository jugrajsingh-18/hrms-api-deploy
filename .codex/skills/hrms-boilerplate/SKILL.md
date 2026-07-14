---
name: hrms-boilerplate
description: Bootstrap a new NestJS + PostgreSQL + TypeORM backend with Blobstation's Clean Architecture + DDD layout (controllers/services/dto/domain/mapper/infrastructure), JWT auth, Swagger, Docker, Winston+Loki logging, and GitHub Actions CI. Use when the user asks to start, scaffold, init, or create a new NestJS PostgreSQL/TypeORM project.
---

# hrms-boilerplate

Scaffold a production-ready NestJS + PostgreSQL + TypeORM project that strictly follows the canonical reference: `NestJS + PostgreSQL + TypeORM Boilerplate Documentation 1.pdf` in the parent folder.

## Inputs

- **Initial module** (optional, default `user` + `auth`): which domain modules to scaffold first.

## Non-negotiables (from the reference doc)

- Clean Architecture + DDD-inspired modules. Each module **must** contain: `controllers/`, `services/`, `dto/`, `domain/`, `mapper/`, `infrastructure/{entities,repositories}/`, `<name>.module.ts`.
- **Thin controllers**: receive requests, validate DTOs, call services, return responses. No business logic, no DB calls, no transformation.
- **Domain layer** is framework-independent — no NestJS, TypeORM, Express imports inside `domain/`.
- All transforms go through mappers: `DTO ↔ Domain ↔ Entity`.
- Repositories abstract DB access; services never call TypeORM directly.
- TypeORM `synchronize: false` always; migrations are the only schema source of truth.
- UUID primary keys, audit columns (`createdAt`, `updatedAt`), soft deletes where applicable.
- Global `ValidationPipe` with `{ whitelist: true, transform: true, forbidNonWhitelisted: true }`.
- Global exception filter.
- Swagger mounted at `/docs` with bearer auth.
- Winston logger with Loki transport (host from `LOKI_HOST`).
- Docker multi-stage; `docker-compose.yml` brings up `api` + `postgres:15` + `loki` + `grafana`.

## Steps


1. **Verify repository setup**
   - Execute from the root of an existing repository.
   - Do not create a nested project directory.
   - Scaffold all files and folders into the current repository.

2. **Initialize NestJS if required**
   - If `package.json` does not exist, initialize a new NestJS project in the current directory.
   - If `package.json` already exists, extend the existing project structure and preserve existing files where possible.
3.3. **Install dependencies**
   ```bash
   npm i @nestjs/typeorm typeorm pg @nestjs/config \
         @nestjs/jwt @nestjs/passport passport passport-jwt bcrypt \
         class-validator class-transformer \
         @nestjs/swagger swagger-ui-express \
         winston nest-winston winston-loki \
         @nestjs/axios axios
   npm i -D @types/passport-jwt @types/bcrypt
   ```
4. **Create the folder structure** under `src/`:
   ```
   src/
   ├── app.module.ts
   ├── main.ts
   ├── common/
   │   ├── constants/  decorators/  enums/  exceptions/
   │   ├── filters/    guards/      interceptors/
   │   ├── logger/     middleware/  pipes/    utils/
   ├── config/
   │   ├── database/   env/         swagger/
   ├── modules/
   │   ├── user/
   │   │   ├── controllers/  services/  dto/  domain/  mapper/
   │   │   ├── infrastructure/{entities,repositories}/
   │   │   └── user.module.ts
   │   └── auth/
   │       ├── controllers/  services/  dto/  strategies/  guards/
   │       └── auth.module.ts
   └── database/
       ├── migrations/
       └── seeds/
   ```
5. **Wire `main.ts`:** global `ValidationPipe`, global exception filter, Swagger at `/docs`, Winston logger.
6. **Wire `app.module.ts`:** `ConfigModule.forRoot({ isGlobal: true })`, `TypeOrmModule.forRootAsync` reading env, `UserModule`, `AuthModule`.
7. **Create `data-source.ts`** at repo root for CLI migrations (NOT inside `src/`), `synchronize: false`, paths `dist/**/*.entity.js` + `dist/database/migrations/*.js`.
8. **Sample `User` module** end-to-end:
   - `dto/create-user.dto.ts` — `@IsEmail`, `@IsString` validators.
   - `domain/user.domain.ts` — plain class with `getFullName()`.
   - `mapper/user.mapper.ts` — `fromDto`, `toDomain(entity)`, `toEntity(domain)`, `toResponse`.
   - `infrastructure/entities/user.entity.ts` — `@PrimaryGeneratedColumn('uuid')`, unique email, `@CreateDateColumn`/`@UpdateDateColumn`.
   - `infrastructure/repositories/user.repository.ts` — `@InjectRepository(UserEntity)`, `create`, `findByEmail`.
   - `services/user.service.ts` — orchestrates mapper + repository, no ORM calls.
   - `controllers/user.controller.ts` — `@Controller('users')` with thin `@Post()` handler.
   - `user.module.ts` — imports `TypeOrmModule.forFeature([UserEntity])`.
9. **Sample `Auth` module:**
   - JWT strategy reading `JWT_SECRET` via `ConfigService`.
   - `Roles` decorator + `RolesGuard` reading `request.user.role` against `Reflector` metadata.
   - `/auth/login`, `/auth/refresh` endpoints.
10. **Config files:**
    - `.env.example` and `.env` with: `NODE_ENV PORT DB_HOST DB_PORT DB_USERNAME DB_PASSWORD DB_DATABASE JWT_SECRET JWT_EXPIRES_IN LOKI_HOST`.
    - `.eslintrc.js` extending `@typescript-eslint/recommended` + `prettier`, rule `@typescript-eslint/no-unused-vars: error`.
    - `.prettierrc` with `singleQuote: true, semi: true, trailingComma: 'all'`.
11. **Dockerfile** (multi-stage `node:24-alpine`):
    ```
    FROM node:24-alpine AS build
    WORKDIR /app
    COPY package*.json ./
    RUN npm ci
    COPY . .
    RUN npm run build

    FROM node:24-alpine AS runtime
    WORKDIR /app
    COPY --from=build /app/node_modules ./node_modules
    COPY --from=build /app/dist ./dist
    COPY --from=build /app/package*.json ./
    EXPOSE 3000
    CMD ["node", "dist/main"]
    ```
12. **`docker-compose.yml`** with services `api`, `postgres:15`, `grafana/loki:2.9.0`, `grafana/grafana` per reference doc §25 — exposing `3000`, `5432`, `3100`, `3001` respectively.
13. **`.github/workflows/ci.yml`:** stages — checkout → `setup-node@v4` (Node 24) → `npm ci` → `npm run lint` → `npm test` → `npm run build`.
14. **Update `package.json` scripts** to include:
    ```
    "start", "start:dev", "build", "lint", "test",
    "migration:generate", "migration:run", "migration:revert"

15. **Generate `AGENTS.md` in the repository root**
    - Document project architecture.
    - Define controller, service, repository, DTO, and mapper responsibilities.
    - Document migration commands.
    - Document Docker commands.
    - Document coding standards.
    - Ensure future Codex sessions use this file as the primary project guide.
    ```
16. **Verify:** run `npm run lint && npm run build`. If either fails, fix before reporting done. Then run `docker compose config` to validate compose syntax (don't actually start containers unless the user asks).
17. **Final message:** print the absolute path, the `npm run start:dev` command, and remind the user to set `DB_*`, `JWT_SECRET`, `LOKI_HOST` in `.env`.

## Anti-patterns (refuse / refactor if seen)

- SQL queries inside controllers.
- Repository<TypeOrmEntity> usage inside controllers.
- ORM entities returned directly from controllers.
- Business logic inside controllers.
- Business logic inside infrastructure.
- Direct TypeORM access from services without repository abstraction.
- Logger.log direct calls inside controllers.
- Skipping mapper layer (DTO ↔ Domain ↔ Entity).

## Reference doc

Look for:

NestJS + PostgreSQL + TypeORM Boilerplate Documentation 1.pdf

If found, use it as the primary source of truth.
