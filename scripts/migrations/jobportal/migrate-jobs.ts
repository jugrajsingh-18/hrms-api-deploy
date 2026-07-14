import 'reflect-metadata';
import { config as loadEnvironment } from 'dotenv';
import { mkdir, readFile, writeFile } from 'fs/promises';
import { dirname, join, resolve } from 'path';
import { MongoClient, ObjectId } from 'mongodb';
import { DataSource, QueryRunner } from 'typeorm';
import { createDatabaseOptions } from '../../../src/config/database/typeorm.config';

type UnknownMongoJob = {
  _id?: unknown;
  name?: unknown;
  isOpen?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
  description?: unknown;
};

type PreparedJobRecord = {
  legacyMongoId: string;
  name: string;
  description: string;
  isOpen: boolean;
  createdAt: Date;
  updatedAt: Date;
  createdBy: null;
  updatedBy: null;
};

type ExistingJobMatch = {
  id: string;
  legacy_mongo_id: string | null;
};

type MigrationConfig = {
  mongoUri: string;
  mongoDatabaseName: string;
  mongoCollectionName: string;
  batchSize: number;
  dryRun: boolean;
  resume: boolean;
  checkpointFilePath: string;
  migrationTimestamp: Date;
};

type MigrationSummary = {
  totalRecords: number;
  createdRecords: number;
  matchedRecords: number;
  skippedRecords: number;
  failedRecords: number;
  startedAt: string;
  completedAt: string;
  duration: string;
};

type MigrationCounters = {
  totalRecords: number;
  createdRecords: number;
  matchedRecords: number;
  skippedRecords: number;
  failedRecords: number;
};

type CheckpointPayload = {
  lastProcessedMongoId: string;
  updatedAt: string;
};

const MIGRATION_NAME = 'jobportal-jobs-migration';
const JOB_TABLE_NAME = 'jp_jobs';
const DEFAULT_BATCH_SIZE = 200;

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
      'JOBS_MIGRATION_CHECKPOINT_FILE',
      join('scripts', 'migrations', 'jobportal', 'migrate-jobs.checkpoint.json'),
    ),
  );

  return {
    mongoUri: getRequiredEnv('MONGO_URI'),
    mongoDatabaseName: getRequiredEnv('MONGO_DB_NAME'),
    mongoCollectionName: getOptionalEnv('JOBS_COLLECTION', 'JobType'),
    batchSize: parsePositiveIntegerEnv(
      'JOBS_MIGRATION_BATCH_SIZE',
      DEFAULT_BATCH_SIZE,
    ),
    dryRun: parseBooleanEnv('JOBS_MIGRATION_DRY_RUN', false),
    resume: parseBooleanEnv('JOBS_MIGRATION_RESUME', false),
    checkpointFilePath,
    migrationTimestamp: new Date(),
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
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function truncate(value: string, maxLength: number): string {
  return value.length > maxLength ? value.slice(0, maxLength) : value;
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

  return fallback;
}

function parseIsOpen(value: unknown): boolean {
  if (typeof value === 'boolean') {
    return value;
  }

  return true;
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
    'toString' in value &&
    typeof value.toString === 'function'
  ) {
    const converted = value.toString().trim();
    return converted ? converted : undefined;
  }

  return undefined;
}

function prepareJobRecord(
  document: UnknownMongoJob,
  config: MigrationConfig,
): PreparedJobRecord {
  const legacyMongoId = getMongoIdString(document._id);
  if (!legacyMongoId) {
    throw new Error('Mongo job is missing _id');
  }

  const name = normalizeString(document.name);
  if (!name) {
    throw new Error(`Mongo job ${legacyMongoId} has empty name`);
  }

  const updatedAt = parseDate(document.updatedAt, config.migrationTimestamp);
  const createdAt = parseDate(document.createdAt, config.migrationTimestamp);

  return {
    legacyMongoId,
    name: truncate(name, 150),
    // jp_jobs.description is currently NOT NULL, so we persist an empty string
    // when the legacy source does not provide a description.
    description: normalizeString(document.description) ?? '',
    isOpen: parseIsOpen(document.isOpen),
    createdAt,
    updatedAt,
    createdBy: null,
    updatedBy: null,
  };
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

async function ensureDirectory(path: string): Promise<void> {
  await mkdir(path, { recursive: true });
}

async function writeJsonFile(path: string, payload: unknown): Promise<void> {
  await ensureDirectory(dirname(path));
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
  await writeJsonFile(checkpointPath, {
    lastProcessedMongoId,
    updatedAt: new Date().toISOString(),
  } satisfies CheckpointPayload);
}

async function ensureTargetSchema(dataSource: DataSource): Promise<void> {
  await dataSource.query(`
    ALTER TABLE "${JOB_TABLE_NAME}"
    ADD COLUMN IF NOT EXISTS "legacy_mongo_id" varchar
  `);

  await dataSource.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS "idx_jp_jobs_legacy_mongo_id"
    ON "${JOB_TABLE_NAME}" ("legacy_mongo_id")
    WHERE "legacy_mongo_id" IS NOT NULL
  `);
}

async function findExistingJobsByLegacyIds(
  queryRunner: QueryRunner,
  legacyMongoIds: string[],
): Promise<Map<string, ExistingJobMatch>> {
  if (legacyMongoIds.length === 0) {
    return new Map();
  }

  const placeholders = legacyMongoIds
    .map((_, index) => `$${index + 1}`)
    .join(', ');

  const rows = (await queryRunner.query(
    `
      SELECT "id", "legacy_mongo_id"
      FROM "${JOB_TABLE_NAME}"
      WHERE "legacy_mongo_id" IN (${placeholders})
    `,
    legacyMongoIds,
  )) as ExistingJobMatch[];

  return new Map(
    rows
      .filter(
        (row): row is ExistingJobMatch & { legacy_mongo_id: string } =>
          typeof row.legacy_mongo_id === 'string' && row.legacy_mongo_id.length > 0,
      )
      .map((row) => [row.legacy_mongo_id, row]),
  );
}

async function insertJobsBatch(
  queryRunner: QueryRunner,
  jobs: PreparedJobRecord[],
): Promise<number> {
  if (jobs.length === 0) {
    return 0;
  }

  const values: unknown[] = [];
  const tuples: string[] = [];

  for (const job of jobs) {
    const parameterOffset = values.length;
    values.push(
      job.legacyMongoId,
      job.name,
      job.description,
      job.isOpen,
      job.createdAt,
      job.updatedAt,
      null,
      null,
      null,
      null,
    );
    tuples.push(
      `($${parameterOffset + 1}, $${parameterOffset + 2}, $${parameterOffset + 3}, $${parameterOffset + 4}, $${parameterOffset + 5}, $${parameterOffset + 6}, $${parameterOffset + 7}, $${parameterOffset + 8}, $${parameterOffset + 9}, $${parameterOffset + 10})`,
    );
  }

  const result = (await queryRunner.query(
    `
      INSERT INTO "${JOB_TABLE_NAME}" (
        "legacy_mongo_id",
        "name",
        "description",
        "is_open",
        "created_at",
        "updated_at",
        "deleted_at",
        "created_by",
        "updated_by",
        "deleted_by"
      )
      VALUES ${tuples.join(', ')}
      RETURNING "id"
    `,
    values,
  )) as Array<{ id: string }>;

  return result.length;
}

async function persistBatch(
  dataSource: DataSource,
  batch: PreparedJobRecord[],
  config: MigrationConfig,
  counters: MigrationCounters,
): Promise<void> {
  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    const existingByLegacyId = await findExistingJobsByLegacyIds(
      queryRunner,
      batch.map((job) => job.legacyMongoId),
    );
    const newJobs = batch.filter(
      (job) => !existingByLegacyId.has(job.legacyMongoId),
    );

    for (const job of batch) {
      if (existingByLegacyId.has(job.legacyMongoId)) {
        counters.matchedRecords += 1;
        log('INFO', 'record_matched', {
          legacyMongoId: job.legacyMongoId,
          name: job.name,
          reason: 'Already exists by legacy_mongo_id',
        });
      }
    }

    if (!config.dryRun && newJobs.length > 0) {
      const insertedCount = await insertJobsBatch(queryRunner, newJobs);
      counters.createdRecords += insertedCount;
    } else if (config.dryRun) {
      counters.createdRecords += newJobs.length;
    }

    for (const job of newJobs) {
      log('INFO', 'record_created', {
        legacyMongoId: job.legacyMongoId,
        name: job.name,
        reason: config.dryRun
          ? 'Dry run: record would be inserted'
          : 'Inserted into jp_jobs',
      });
    }

    await queryRunner.commitTransaction();
  } catch (error) {
    await queryRunner.rollbackTransaction();
    throw error;
  } finally {
    await queryRunner.release();
  }
}

async function persistBatchWithRetry(
  dataSource: DataSource,
  batch: PreparedJobRecord[],
  config: MigrationConfig,
  counters: MigrationCounters,
): Promise<void> {
  try {
    await persistBatch(dataSource, batch, config, counters);
    return;
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown batch persistence error';

    log('WARN', 'batch_failed_retrying_individually', {
      batchSize: batch.length,
      error: errorMessage,
    });
  }

  for (const job of batch) {
    try {
      await persistBatch(dataSource, [job], config, counters);
    } catch (error) {
      counters.failedRecords += 1;
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown row persistence error';
      log('ERROR', 'record_failed', {
        legacyMongoId: job.legacyMongoId,
        name: job.name,
        error: errorMessage,
      });
    }
  }
}

async function flushBatch(
  dataSource: DataSource,
  batch: PreparedJobRecord[],
  config: MigrationConfig,
  counters: MigrationCounters,
): Promise<void> {
  if (batch.length === 0) {
    return;
  }

  await persistBatchWithRetry(dataSource, batch, config, counters);
}

function buildMongoFilter(lastProcessedMongoId: string | null): Record<string, unknown> {
  if (!lastProcessedMongoId) {
    return {};
  }

  if (ObjectId.isValid(lastProcessedMongoId)) {
    return {
      _id: {
        $gt: new ObjectId(lastProcessedMongoId),
      },
    };
  }

  return {
    _id: {
      $gt: lastProcessedMongoId,
    },
  };
}

function buildSummary(
  counters: MigrationCounters,
  startedAt: Date,
  completedAt: Date,
): MigrationSummary {
  return {
    totalRecords: counters.totalRecords,
    createdRecords: counters.createdRecords,
    matchedRecords: counters.matchedRecords,
    skippedRecords: counters.skippedRecords,
    failedRecords: counters.failedRecords,
    startedAt: startedAt.toISOString(),
    completedAt: completedAt.toISOString(),
    duration: formatDuration(startedAt, completedAt),
  };
}

function printConsoleSummary(summary: MigrationSummary): void {
  console.info('');
  console.info('Job migration summary');
  console.info('=====================');
  console.info(JSON.stringify(summary, null, 2));
}

async function migrateJobs(): Promise<void> {
  bootstrapEnvironment();

  const config = buildConfig();
  const startedAt = new Date();
  const counters: MigrationCounters = {
    totalRecords: 0,
    createdRecords: 0,
    matchedRecords: 0,
    skippedRecords: 0,
    failedRecords: 0,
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

    await mongoClient.connect();
    const collection = mongoClient
      .db(config.mongoDatabaseName)
      .collection<UnknownMongoJob>(config.mongoCollectionName);

    const lastProcessedMongoId = config.resume
      ? await readCheckpoint(config.checkpointFilePath)
      : null;

    if (lastProcessedMongoId) {
      log('INFO', 'resume_checkpoint_loaded', {
        checkpointFilePath: config.checkpointFilePath,
        lastProcessedMongoId,
      });
    }

    const cursor = collection.find(buildMongoFilter(lastProcessedMongoId), {
      batchSize: config.batchSize,
      sort: { _id: 1 },
    });

    let batch: PreparedJobRecord[] = [];
    let mostRecentMongoId: string | null = lastProcessedMongoId;

    for await (const document of cursor) {
      counters.totalRecords += 1;

      try {
        const prepared = prepareJobRecord(document, config);
        batch.push(prepared);
        mostRecentMongoId = prepared.legacyMongoId;
      } catch (error) {
        counters.skippedRecords += 1;
        const legacyMongoId = getMongoIdString(document._id) ?? '';
        const name = normalizeString(document.name) ?? '';
        const errorMessage =
          error instanceof Error ? error.message : 'Unknown validation error';

        log('WARN', 'record_skipped', {
          legacyMongoId: legacyMongoId || null,
          name: name || null,
          reason: errorMessage,
        });
      }

      if (batch.length >= config.batchSize) {
        await flushBatch(
          postgresDataSource,
          batch,
          config,
          counters,
        );

        if (config.resume && mostRecentMongoId) {
          await writeCheckpoint(config.checkpointFilePath, mostRecentMongoId);
        }

        log('INFO', 'batch_processed', {
          totalRecords: counters.totalRecords,
          createdRecords: counters.createdRecords,
          matchedRecords: counters.matchedRecords,
          skippedRecords: counters.skippedRecords,
          failedRecords: counters.failedRecords,
        });

        batch = [];
      }
    }

    if (batch.length > 0) {
      await flushBatch(
        postgresDataSource,
        batch,
        config,
        counters,
      );

      if (config.resume && mostRecentMongoId) {
        await writeCheckpoint(config.checkpointFilePath, mostRecentMongoId);
      }
    }

    const completedAt = new Date();
    const summary = buildSummary(counters, startedAt, completedAt);
    printConsoleSummary(summary);
    log('INFO', 'migration_completed', {
      ...summary,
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

void migrateJobs().catch(async (error: unknown) => {
  const errorMessage =
    error instanceof Error ? error.stack ?? error.message : String(error);
  log('ERROR', 'migration_failed_fatally', {
    error: errorMessage,
  });
  process.exitCode = 1;
});

// Manual execution example:
// ts-node scripts/migrations/jobportal/migrate-jobs.ts
