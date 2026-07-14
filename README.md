# hrms-api

NestJS backend boilerplate for an HRMS API with PostgreSQL, TypeORM, JWT auth,
Swagger, Winston/Loki logging, Docker, and Clean Architecture module boundaries.

## Quick Start

Copy the values in `.env.example` into `.env` for local development and update
database, JWT, Loki, and `SUPER_ADMIN_PASSWORD` settings as needed.

```bash
npm install
cp .env.example .env
```

Default API URLs:

```text
API: http://localhost:4000/api/v1
Swagger UI: http://localhost:4000/docs
Health: http://localhost:4000/api/v1/health
```

### Option 1: Run PostgreSQL in Docker and API locally

Use this if you have Node.js/npm installed locally but do not want to install
PostgreSQL.

```bash
docker compose up -d postgres loki grafana
npm run migration:run
npm run start:dev
```

`npm run start:dev` does not create database tables. Run migrations first on a
fresh database or after pulling schema changes.

### Option 2: Run the full stack in Docker

Use this if you want Docker to run the API, PostgreSQL, Loki, and Grafana.

```bash
docker compose up --build
```

The API container waits for PostgreSQL, runs compiled migrations, and then
starts the NestJS app. To run migrations manually inside the API container:

```bash
docker compose exec api npm run migration:run:prod
```

Swagger is available at `http://localhost:4000/docs`.
Health check is available at `http://localhost:4000/api/v1/health`.

## Environment

Default local/Docker development values:

```env
NODE_ENV=development
PORT=4000
API_HOST_PORT=4000
DB_HOST=localhost
DB_PORT=5433
POSTGRES_HOST_PORT=5433
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_DATABASE=hrms
DB_SYNCHRONIZE=false
JWT_SECRET=PADNt5F3IbBO2lcQbX9i110i642Ji6Il1QDZ3K5n/ASU1UHc+tj8n24uTu6W0FiH
JWT_EXPIRES_IN=1h
SUPER_ADMIN_PASSWORD=Jay@12345
LOKI_HOST=http://localhost:3101
LOKI_HOST_PORT=3101
GRAFANA_HOST_PORT=3003
```

When the API runs inside Docker, Compose overrides `DB_HOST` to `postgres`,
`DB_PORT` to PostgreSQL's container port `5432`, and `LOKI_HOST` to
`http://loki:3100`. Host-side development continues to use the values above.

If a host port is already used on your machine, override the matching compose
host port, for example `POSTGRES_HOST_PORT=5434 docker compose up --build`.

Environment values are validated on boot. In production, `JWT_SECRET` must be
changed from the development placeholder. `DB_SYNCHRONIZE` must remain `false`;
database changes are applied only through migrations.

TypeORM `synchronize` is disabled. Schema changes must be created and applied
with migrations:

```bash
npm run migration:generate
npm run migration:run
npm run migration:revert
```

Important for local Docker usage: the Postgres container reads
`POSTGRES_PASSWORD` only when the `postgres-data` volume is created for the
first time. If you later change `DB_PASSWORD` in `.env`, `npm run
migration:run` will fail until the database password and `.env` match again.
You do not need to clear Docker in that case unless you intentionally want a
fresh database; keeping a stable local `DB_PASSWORD` is the safest workflow.

## Docker Services

The compose stack exposes:

```text
API: http://localhost:4000/api/v1
Swagger: http://localhost:4000/docs
Health: http://localhost:4000/api/v1/health
PostgreSQL: localhost:5433
Loki: http://localhost:3101
Grafana: http://localhost:3003
```

Default PostgreSQL credentials:

```text
User: postgres
Password: postgres
Database: hrms
```

Default Grafana credentials:

```text
Username: admin
Password: admin
```

## Auth

The auth module uses `workEmail` + `password` login and persists active sessions
in `user_sessions`. Access tokens are not stored. Refresh tokens are stored only
as SHA-256 hashes and are atomically rotated when refreshed.

The session-hardening migration removes previously stored plaintext tokens and
invalidates existing sessions, so users must sign in again after it is applied.

```http
POST /api/v1/auth/login
POST /api/v1/auth/refresh
POST /api/v1/auth/logout
```

## Health

```http
GET /api/v1/health
```

Returns API and database health:

```json
{
  "status": "ok",
  "database": "ok",
  "timestamp": "2026-06-11T10:30:00.000Z"
}
```

## Errors

API errors use a stable `code` plus a human-readable `message`.

```json
{
  "statusCode": 409,
  "timestamp": "2026-06-11T10:30:00.000Z",
  "path": "/api/v1/users",
  "message": "A user with this work email already exists",
  "code": "USER_WORK_EMAIL_ALREADY_EXISTS",
  "details": {
    "workEmail": "alex.morgan@company.com"
  }
}
```

Request logs are emitted globally with method, path, status, duration, and user
id when available. Controllers do not need per-route logger calls.

## Users

Jay Thakkar is seeded as the single superadmin when the app starts and no active
superadmin exists.

Seeded superadmin login:

```json
{
  "workEmail": "jay.thakkar@blobstation.com",
  "password": "Jay@12345"
}
```

The password comes from `SUPER_ADMIN_PASSWORD`, so change that value before the
first app startup if you want a different seeded password.

```http
GET /api/v1/users
GET /api/v1/users/me
GET /api/v1/users/me/permissions
GET /api/v1/users/:id/roles
PUT /api/v1/users/:id/roles
GET /api/v1/users/:id/permissions
GET /api/v1/users/:id
POST /api/v1/users
PATCH /api/v1/users/:id
DELETE /api/v1/users/:id
```

`POST /users` and `PATCH /users/:id` accept an optional `roleAssignments`
array. Each assignment can include a `permissions` override; when present, that
override takes priority over the role's `defaultPermissions`. Send
`permissions: null` to inherit the role defaults.

## Roles

Role management uses permission checks. Super admins bypass all checks. Other
users need permissions such as `user_management.roles.read` or
`user_management.users.update`. Permissions are configured as maps:

```json
{
  "user_management.roles": {
    "read": true,
    "create": true,
    "update": true,
    "delete": false
  },
  "user_management.users": {
    "read": true,
    "create": true,
    "update": true,
    "delete": false
  },
  "audit_logs.logs": { "read": true }
}
```

Only actions set to `true` are stored after normalization. `false` values are
dropped on save.

User role assignments are stored in `role_user_permissions`; `permissions:
null` means the assignment uses the role's `default_permissions`.

```http
GET /api/v1/roles/permission-template
GET /api/v1/roles
GET /api/v1/roles/:id
POST /api/v1/roles
PATCH /api/v1/roles/:id
DELETE /api/v1/roles/:id
```

`GET /roles/permission-template` returns the default permission template used by
the roles UI. It is defined in code with every scope and action set to `false`.

## Audit Logs

Successful user and role create, update, and delete operations are recorded in
`audit_logs`. Records include the actor and role snapshot, entity, action,
field changes, IP address, user agent, request ID, source, and timestamp.
Password-, token-, secret-, authorization-, and cookie-shaped fields are
removed before changes are persisted.

Audit logs are immutable through the API and can only be listed by the super
admin:

```http
GET /api/v1/audit-logs
```

Supported filters are `actorUserId`, `module`, `entityType`, `entityId`,
`action`, `source`, `from`, `to`, `limit`, and `offset`. Every HTTP response
also includes an `x-request-id` header; a valid incoming UUID is preserved.
