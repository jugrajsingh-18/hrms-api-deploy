import 'reflect-metadata';
import { config as loadEnvironment } from 'dotenv';
import { mkdir, readFile, writeFile } from 'fs/promises';
import { dirname, join, resolve } from 'path';
import { MongoClient, ObjectId } from 'mongodb';
import { DataSource } from 'typeorm';
import { createDatabaseOptions } from '../../../src/config/database/typeorm.config';

type UnknownMongoCandidateHistory = {
  _id?: unknown;
  candidateId?: unknown;
  action?: unknown;
  oldValue?: unknown;
  newValue?: unknown;
  createdBy?: unknown;
  updatedBy?: unknown;
  timestamp?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
};

type ExistingCandidateMatch = {
  id: string;
  legacy_mongo_id: string | null;
};

type ExistingUserMatch = {
  id: string;
  mongo_ref_id: string | null;
};

type PreparedCandidateHistory = {
  legacyMongoId: string;
  candidateLegacyMongoId: string;
  action: string;
  oldValue: string | null;
  newValue: string | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
};

type CandidateHistoryRow = PreparedCandidateHistory & {
  candidateId: string;
};

type MigrationConfig = {
  mongoUri: string;
  mongoDatabaseName: string;
  mongoCollectionName: string;
  batchSize: number;
  dryRun: boolean;
  resume: boolean;
  checkpointFilePath: string;
  reportFilePath: string;
  migrationTimestamp: Date;
  systemUserEmail: string;
};

type MigrationCounters = {
  totalHistory: number;
  preparedHistory: number;
  insertedHistory: number;
  duplicateHistory: number;
  skippedEmptyAction: number;
  missingCandidateMappings: number;
  missingUserMappings: number;
  failedHistory: number;
};

type MigrationSummary = MigrationCounters & {
  migrated: number;
  skipped: number;
  failed: number;
  duplicates: number;
  startedAt: string;
  completedAt: string;
  duration: string;
};

type CheckpointPayload = {
  lastProcessedMongoId: string;
  updatedAt: string;
};

const MIGRATION_NAME = 'jobportal-candidate-history-migration';
const CANDIDATE_TABLE_NAME = 'jp_candidates';
const TARGET_TABLE_NAME = 'jp_candidate_history';
const USER_TABLE_NAME = 'users';
const DEFAULT_BATCH_SIZE = 200;
const DEFAULT_SYSTEM_USER_EMAIL = 'jay.thakker@blobstation.com';

function bootstrapEnvironment(): void {
  const nodeEnvironment = process.env.NODE_ENV;
  const namedEnvironment =
    nodeEnvironment === 'development' ? 'dev' : nodeEnvironment;
  const envFilePaths = [
    '.env',
    namedEnvironment ? `env/${namedEnvironment}.env` : undefined,
    'env/local.env',
    'env/dev.env',
  ].filter((path): path is string => Boolean(path));

  for (const path of Array.from(new Set(envFilePaths))) {
    loadEnvironment({ path });
  }
}

function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function getOptionalEnv(name: string, fallback: string): string {
  const value = process.env[name]?.trim();
  return value || fallback;
}

function parseBooleanEnv(name: string, fallback: boolean): boolean {
  const value = process.env[name]?.trim();
  if (!value) {
    return fallback;
  }

  return ['1', 'true', 'yes', 'y', 'on'].includes(value.toLowerCase());
}

function parsePositiveIntegerEnv(name: string, fallback: number): number {
  const value = process.env[name]?.trim();
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(
      `Environment variable ${name} must be a positive integer, received: ${value}`,
    );
  }

  return parsed;
}

function buildConfig(): MigrationConfig {
  const checkpointFilePath = resolve(
    getOptionalEnv(
      'CANDIDATE_HISTORY_MIGRATION_CHECKPOINT_FILE',
      join(
        'scripts',
        'migrations',
        'jobportal',
        'migrate-candidate-history.checkpoint.json',
      ),
    ),
  );
  const reportFilePath = resolve(
    getOptionalEnv(
      'CANDIDATE_HISTORY_MIGRATION_REPORT_FILE',
      join(
        'scripts',
        'migrations',
        'jobportal',
        'migrate-candidate-history.report.json',
      ),
    ),
  );

  return {
    mongoUri: getRequiredEnv('MONGO_URI'),
    mongoDatabaseName: getRequiredEnv('MONGO_DB_NAME'),
    mongoCollectionName: getOptionalEnv('CANDIDATE_HISTORY_COLLECTION', 'histories'),
    batchSize: parsePositiveIntegerEnv(
      'CANDIDATE_HISTORY_MIGRATION_BATCH_SIZE',
      DEFAULT_BATCH_SIZE,
    ),
    dryRun: parseBooleanEnv('CANDIDATE_HISTORY_MIGRATION_DRY_RUN', false),
    resume: parseBooleanEnv('CANDIDATE_HISTORY_MIGRATION_RESUME', false),
    checkpointFilePath,
    reportFilePath,
    migrationTimestamp: new Date(),
    systemUserEmail: getOptionalEnv(
      'CANDIDATE_HISTORY_MIGRATION_SYSTEM_USER_EMAIL',
      DEFAULT_SYSTEM_USER_EMAIL,
    ).toLowerCase(),
  };
}

function getPostgresDataSource(): DataSource {
  return new DataSource(
    createDatabaseOptions((key, fallback) => process.env[key] ?? fallback),
  );
}

function log(level: 'INFO' | 'WARN' | 'ERROR', event: string, meta?: unknown) {
  const payload = {
    timestamp: new Date().toISOString(),
    migration: MIGRATION_NAME,
    level,
    event,
    ...(meta && typeof meta === 'object' ? (meta as Record<string, unknown>) : {}),
  };

  const serialized = JSON.stringify(payload);
  if (level === 'ERROR') {
    console.error(serialized);
    return;
  }

  if (level === 'WARN') {
    console.warn(serialized);
    return;
  }

  console.info(serialized);
}

function normalizeString(value: unknown): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }

  const trimmed = String(value).trim();
  return trimmed ? trimmed : undefined;
}

function normalizeNullableString(value: unknown): string | null {
  return normalizeString(value) ?? null;
}

function parseDate(value: unknown, fallback: Date): Date {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }

  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  if (
    value &&
    typeof value === 'object' &&
    '$date' in value &&
    (typeof (value as { $date?: unknown }).$date === 'string' ||
      typeof (value as { $date?: unknown }).$date === 'number')
  ) {
    const parsed = new Date((value as { $date: string | number }).$date);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  return fallback;
}

function getMongoIdString(value: unknown): string | undefined {
  if (value instanceof ObjectId) {
    return value.toHexString();
  }

  if (typeof value === 'string' && value.trim()) {
    return value.trim();
  }

  if (
    value &&
    typeof value === 'object' &&
    '$oid' in value &&
    typeof (value as { $oid?: unknown }).$oid === 'string'
  ) {
    const oid = (value as { $oid: string }).$oid.trim();
    return oid || undefined;
  }

  if (
    value &&
    typeof value === 'object' &&
    'toString' in value &&
    typeof value.toString === 'function'
  ) {
    const converted = value.toString().trim();
    return converted ? converted : undefined;
  }

  return undefined;
}

function collectMongoIds(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item) => collectMongoIds(item));
  }

  const single = getMongoIdString(value);
  return single ? [single] : [];
}

async function writeJsonFile(path: string, payload: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
}

async function readCheckpoint(checkpointPath: string): Promise<string | null> {
  try {
    const file = await readFile(checkpointPath, 'utf8');
    const parsed = JSON.parse(file) as Partial<CheckpointPayload>;
    return typeof parsed.lastProcessedMongoId === 'string' &&
      parsed.lastProcessedMongoId.trim()
      ? parsed.lastProcessedMongoId.trim()
      : null;
  } catch (error) {
    const errorCode =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';

    if (errorCode === 'ENOENT') {
      return null;
    }

    throw error;
  }
}

async function writeCheckpoint(
  checkpointPath: string,
  lastProcessedMongoId: string,
): Promise<void> {
  await writeJsonFile(resolve(checkpointPath), {
    lastProcessedMongoId,
    updatedAt: new Date().toISOString(),
  } satisfies CheckpointPayload);
}

function formatDuration(startedAt: Date, completedAt: Date): string {
  const totalSeconds = Math.max(
    0,
    Math.round((completedAt.getTime() - startedAt.getTime()) / 1000),
  );
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return `${hours}h ${minutes}m ${seconds}s`;
}

async function ensureTargetSchema(dataSource: DataSource): Promise<void> {
  await dataSource.query(`
    CREATE TABLE IF NOT EXISTS "${TARGET_TABLE_NAME}" (
      "id" uuid NOT NULL DEFAULT gen_random_uuid(),
      "legacy_mongo_id" varchar,
      "candidate_id" uuid NOT NULL,
      "action" varchar(255) NOT NULL,
      "old_value" text,
      "new_value" text,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now(),
      "deleted_at" timestamptz,
      "created_by" uuid,
      "updated_by" uuid,
      "deleted_by" uuid,
      CONSTRAINT "PK_jp_candidate_history_id" PRIMARY KEY ("id"),
      CONSTRAINT "FK_jp_candidate_history_candidate_id" FOREIGN KEY ("candidate_id")
        REFERENCES "${CANDIDATE_TABLE_NAME}"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
      CONSTRAINT "FK_jp_candidate_history_created_by" FOREIGN KEY ("created_by")
        REFERENCES "${USER_TABLE_NAME}"("id") ON DELETE SET NULL ON UPDATE NO ACTION,
      CONSTRAINT "FK_jp_candidate_history_updated_by" FOREIGN KEY ("updated_by")
        REFERENCES "${USER_TABLE_NAME}"("id") ON DELETE SET NULL ON UPDATE NO ACTION,
      CONSTRAINT "FK_jp_candidate_history_deleted_by" FOREIGN KEY ("deleted_by")
        REFERENCES "${USER_TABLE_NAME}"("id") ON DELETE SET NULL ON UPDATE NO ACTION
    )
  `);

  await dataSource.query(`
    ALTER TABLE "${TARGET_TABLE_NAME}"
    ADD COLUMN IF NOT EXISTS "legacy_mongo_id" varchar
  `);
  await dataSource.query(`
    ALTER TABLE "${TARGET_TABLE_NAME}"
    ADD COLUMN IF NOT EXISTS "updated_at" timestamptz NOT NULL DEFAULT now()
  `);
  await dataSource.query(`
    ALTER TABLE "${TARGET_TABLE_NAME}"
    ADD COLUMN IF NOT EXISTS "deleted_at" timestamptz
  `);
  await dataSource.query(`
    ALTER TABLE "${TARGET_TABLE_NAME}"
    ADD COLUMN IF NOT EXISTS "updated_by" uuid
  `);
  await dataSource.query(`
    ALTER TABLE "${TARGET_TABLE_NAME}"
    ADD COLUMN IF NOT EXISTS "deleted_by" uuid
  `);

  await dataSource.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS "IDX_jp_candidate_history_legacy_mongo_id_unique"
    ON "${TARGET_TABLE_NAME}" ("legacy_mongo_id")
    WHERE "legacy_mongo_id" IS NOT NULL
  `);
  await dataSource.query(`
    CREATE INDEX IF NOT EXISTS "IDX_jp_candidate_history_deleted_at"
    ON "${TARGET_TABLE_NAME}" ("deleted_at")
  `);
}

async function resolveSystemUserId(
  dataSource: DataSource,
  systemUserEmail: string,
): Promise<string | null> {
  const explicitRows = (await dataSource.query(
    `
      SELECT "id"
      FROM "${USER_TABLE_NAME}"
      WHERE LOWER("work_email") = LOWER($1)
        AND "deleted_at" IS NULL
      LIMIT 1
    `,
    [systemUserEmail],
  )) as Array<{ id: string }>;

  if (explicitRows[0]?.id) {
    return explicitRows[0].id;
  }

  const fallbackRows = (await dataSource.query(`
    SELECT "id"
    FROM "${USER_TABLE_NAME}"
    WHERE "deleted_at" IS NULL
    ORDER BY "is_super_admin" DESC, "created_at" ASC
    LIMIT 1
  `)) as Array<{ id: string }>;

  return fallbackRows[0]?.id ?? null;
}

async function findUsersByMongoIds(
  dataSource: DataSource,
  mongoIds: string[],
): Promise<Map<string, ExistingUserMatch>> {
  if (mongoIds.length === 0) {
    return new Map();
  }

  const placeholders = mongoIds.map((_, index) => `$${index + 1}`).join(', ');
  const rows = (await dataSource.query(
    `
      SELECT "id", "mongo_ref_id"
      FROM "${USER_TABLE_NAME}"
      WHERE "mongo_ref_id" IN (${placeholders})
    `,
    mongoIds,
  )) as ExistingUserMatch[];

  return new Map(
    rows
      .filter(
        (row): row is ExistingUserMatch & { mongo_ref_id: string } =>
          typeof row.mongo_ref_id === 'string' && row.mongo_ref_id.length > 0,
      )
      .map((row) => [row.mongo_ref_id, row]),
  );
}

async function findCandidatesByLegacyIds(
  dataSource: DataSource,
  legacyMongoIds: string[],
): Promise<Map<string, ExistingCandidateMatch>> {
  if (legacyMongoIds.length === 0) {
    return new Map();
  }

  const placeholders = legacyMongoIds.map((_, index) => `$${index + 1}`).join(', ');
  const rows = (await dataSource.query(
    `
      SELECT "id", "legacy_mongo_id"
      FROM "${CANDIDATE_TABLE_NAME}"
      WHERE "legacy_mongo_id" IN (${placeholders})
        AND "deleted_at" IS NULL
    `,
    legacyMongoIds,
  )) as ExistingCandidateMatch[];

  return new Map(
    rows
      .filter(
        (row): row is ExistingCandidateMatch & { legacy_mongo_id: string } =>
          typeof row.legacy_mongo_id === 'string' && row.legacy_mongo_id.length > 0,
      )
      .map((row) => [row.legacy_mongo_id, row]),
  );
}

function buildMongoFilter(lastProcessedMongoId: string | null): Record<string, unknown> {
  if (!lastProcessedMongoId) {
    return {};
  }

  if (ObjectId.isValid(lastProcessedMongoId)) {
    return { _id: { $gt: new ObjectId(lastProcessedMongoId) } };
  }

  return { _id: { $gt: lastProcessedMongoId } };
}

function prepareCandidateHistory(
  document: UnknownMongoCandidateHistory,
  config: MigrationConfig,
  systemUserId: string | null,
  usersByMongoId: Map<string, ExistingUserMatch>,
  counters: MigrationCounters,
): PreparedCandidateHistory | null {
  const legacyMongoId = getMongoIdString(document._id);
  if (!legacyMongoId) {
    throw new Error('Mongo candidate history is missing _id');
  }

  const candidateLegacyMongoId = getMongoIdString(document.candidateId);
  if (!candidateLegacyMongoId) {
    throw new Error(`Mongo candidate history ${legacyMongoId} is missing candidateId`);
  }

  const action = normalizeString(document.action);
  if (!action) {
    counters.skippedEmptyAction += 1;
    log('WARN', 'history_skipped_empty_action', {
      legacyMongoId,
      candidateLegacyMongoId,
    });
    return null;
  }

  const createdByMongoRef =
    collectMongoIds(document.createdBy)[0] ?? collectMongoIds(document.updatedBy)[0];
  const updatedByMongoRef = collectMongoIds(document.updatedBy)[0];
  const createdBy = createdByMongoRef
    ? usersByMongoId.get(createdByMongoRef)?.id ?? systemUserId
    : systemUserId;
  const updatedBy = updatedByMongoRef
    ? usersByMongoId.get(updatedByMongoRef)?.id ?? systemUserId
    : createdBy;

  if (createdByMongoRef && !usersByMongoId.has(createdByMongoRef)) {
    counters.missingUserMappings += 1;
    log('WARN', 'history_created_by_user_mapping_missing', {
      legacyMongoId,
      createdByMongoRef,
      fallbackUserId: createdBy,
    });
  }

  if (
    updatedByMongoRef &&
    updatedByMongoRef !== createdByMongoRef &&
    !usersByMongoId.has(updatedByMongoRef)
  ) {
    counters.missingUserMappings += 1;
    log('WARN', 'history_updated_by_user_mapping_missing', {
      legacyMongoId,
      updatedByMongoRef,
      fallbackUserId: updatedBy,
    });
  }

  const createdAt = parseDate(
    document.timestamp ?? document.createdAt,
    config.migrationTimestamp,
  );

  return {
    legacyMongoId,
    candidateLegacyMongoId,
    action,
    oldValue: normalizeNullableString(document.oldValue),
    newValue: normalizeNullableString(document.newValue),
    createdAt,
    updatedAt: parseDate(document.updatedAt, createdAt),
    createdBy,
    updatedBy,
  };
}

async function insertHistory(
  dataSource: DataSource,
  historyRows: CandidateHistoryRow[],
): Promise<number> {
  if (historyRows.length === 0) {
    return 0;
  }

  const values: unknown[] = [];
  const tuples: string[] = [];

  for (const history of historyRows) {
    const offset = values.length;
    values.push(
      history.legacyMongoId,
      history.candidateId,
      history.action,
      history.oldValue,
      history.newValue,
      history.createdAt,
      history.updatedAt,
      history.createdBy,
      history.updatedBy,
    );
    tuples.push(
      `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7}, $${offset + 8}, $${offset + 9})`,
    );
  }

  const result = (await dataSource.query(
    `
      INSERT INTO "${TARGET_TABLE_NAME}" (
        "legacy_mongo_id",
        "candidate_id",
        "action",
        "old_value",
        "new_value",
        "created_at",
        "updated_at",
        "created_by",
        "updated_by"
      )
      VALUES ${tuples.join(', ')}
      ON CONFLICT ("legacy_mongo_id") WHERE "legacy_mongo_id" IS NOT NULL
      DO NOTHING
      RETURNING "id"
    `,
    values,
  )) as Array<{ id: string }>;

  return result.length;
}

function buildSummary(
  counters: MigrationCounters,
  startedAt: Date,
  completedAt: Date,
): MigrationSummary {
  return {
    ...counters,
    migrated: counters.insertedHistory,
    skipped: counters.skippedEmptyAction + counters.missingCandidateMappings,
    failed: counters.failedHistory,
    duplicates: counters.duplicateHistory,
    startedAt: startedAt.toISOString(),
    completedAt: completedAt.toISOString(),
    duration: formatDuration(startedAt, completedAt),
  };
}

function printConsoleSummary(summary: MigrationSummary): void {
  console.info('');
  console.info('Candidate history migration summary');
  console.info('===================================');
  console.info(JSON.stringify(summary, null, 2));
}

async function migrateCandidateHistory(): Promise<void> {
  bootstrapEnvironment();

  const config = buildConfig();
  const startedAt = new Date();
  const counters: MigrationCounters = {
    totalHistory: 0,
    preparedHistory: 0,
    insertedHistory: 0,
    duplicateHistory: 0,
    skippedEmptyAction: 0,
    missingCandidateMappings: 0,
    missingUserMappings: 0,
    failedHistory: 0,
  };

  const mongoClient = new MongoClient(config.mongoUri);
  const postgresDataSource = getPostgresDataSource();

  log('INFO', 'migration_started', {
    dryRun: config.dryRun,
    resume: config.resume,
    batchSize: config.batchSize,
    mongoCollectionName: config.mongoCollectionName,
  });

  try {
    await postgresDataSource.initialize();
    await ensureTargetSchema(postgresDataSource);

    const systemUserId = await resolveSystemUserId(
      postgresDataSource,
      config.systemUserEmail,
    );

    if (!systemUserId) {
      log('WARN', 'system_user_missing', {
        systemUserEmail: config.systemUserEmail,
        reason: 'No active fallback user found. Unmapped created_by values will remain null.',
      });
    }

    await mongoClient.connect();
    const collection = mongoClient
      .db(config.mongoDatabaseName)
      .collection<UnknownMongoCandidateHistory>(config.mongoCollectionName);

    const lastProcessedMongoId = config.resume
      ? await readCheckpoint(config.checkpointFilePath)
      : null;

    const allUserMongoIds = new Set<string>();
    await collection
      .find({}, { projection: { createdBy: 1, updatedBy: 1 } })
      .forEach((document) => {
        for (const mongoId of collectMongoIds(document.createdBy)) {
          allUserMongoIds.add(mongoId);
        }
        for (const mongoId of collectMongoIds(document.updatedBy)) {
          allUserMongoIds.add(mongoId);
        }
      });

    const usersByMongoId = await findUsersByMongoIds(
      postgresDataSource,
      [...allUserMongoIds],
    );

    const cursor = collection.find(buildMongoFilter(lastProcessedMongoId), {
      batchSize: config.batchSize,
      sort: { _id: 1 },
    });

    let batch: PreparedCandidateHistory[] = [];
    let mostRecentMongoId: string | null = lastProcessedMongoId;

    const flushBatch = async (): Promise<void> => {
      if (batch.length === 0) {
        return;
      }

      const candidateMap = await findCandidatesByLegacyIds(
        postgresDataSource,
        [...new Set(batch.map((history) => history.candidateLegacyMongoId))],
      );
      const rowMap = new Map<string, CandidateHistoryRow>();

      for (const history of batch) {
        const candidateMatch = candidateMap.get(history.candidateLegacyMongoId);
        if (!candidateMatch) {
          counters.missingCandidateMappings += 1;
          log('WARN', 'history_skipped_missing_candidate_mapping', {
            legacyMongoId: history.legacyMongoId,
            candidateLegacyMongoId: history.candidateLegacyMongoId,
          });
          continue;
        }

        if (!rowMap.has(history.legacyMongoId)) {
          rowMap.set(history.legacyMongoId, {
            ...history,
            candidateId: candidateMatch.id,
          });
        }
      }

      const rows = [...rowMap.values()];
      counters.preparedHistory += rows.length;

      if (!config.dryRun) {
        const inserted = await insertHistory(postgresDataSource, rows);
        counters.insertedHistory += inserted;
        counters.duplicateHistory += rows.length - inserted;
      } else {
        counters.insertedHistory += rows.length;
      }

      batch = [];
    };

    for await (const document of cursor) {
      counters.totalHistory += 1;

      try {
        const legacyMongoId = getMongoIdString(document._id) ?? null;
        mostRecentMongoId = legacyMongoId;

        const prepared = prepareCandidateHistory(
          document,
          config,
          systemUserId,
          usersByMongoId,
          counters,
        );

        if (prepared) {
          batch.push(prepared);
        }
      } catch (error) {
        counters.failedHistory += 1;
        log('ERROR', 'history_failed', {
          legacyMongoId: getMongoIdString(document._id) ?? null,
          candidateLegacyMongoId: getMongoIdString(document.candidateId) ?? null,
          error: error instanceof Error ? error.message : String(error),
        });
      }

      if (batch.length >= config.batchSize) {
        await flushBatch();

        if (config.resume && mostRecentMongoId) {
          await writeCheckpoint(config.checkpointFilePath, mostRecentMongoId);
        }
      }
    }

    await flushBatch();

    if (config.resume && mostRecentMongoId) {
      await writeCheckpoint(config.checkpointFilePath, mostRecentMongoId);
    }

    const completedAt = new Date();
    const summary = buildSummary(counters, startedAt, completedAt);
    await writeJsonFile(config.reportFilePath, summary);
    printConsoleSummary(summary);
    log('INFO', 'migration_completed', {
      ...summary,
      reportFilePath: config.reportFilePath,
    });
  } finally {
    await Promise.allSettled([
      mongoClient.close(),
      postgresDataSource.isInitialized
        ? postgresDataSource.destroy()
        : Promise.resolve(),
    ]);
  }
}

void migrateCandidateHistory().catch((error: unknown) => {
  const errorMessage =
    error instanceof Error ? error.stack ?? error.message : String(error);
  log('ERROR', 'migration_failed_fatally', {
    error: errorMessage,
  });
  process.exitCode = 1;
});

// Manual execution example:
// ts-node scripts/migrations/jobportal/migrate-candidate-history.ts
