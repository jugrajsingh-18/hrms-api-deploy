import 'reflect-metadata';
import { config as loadEnvironment } from 'dotenv';
import { mkdir, readFile, writeFile } from 'fs/promises';
import { dirname, join, resolve } from 'path';
import { MongoClient, ObjectId } from 'mongodb';
import { DataSource } from 'typeorm';
import { createDatabaseOptions } from '../../../src/config/database/typeorm.config';

type UnknownMongoCandidateComment = {
  _id?: unknown;
  comment?: unknown;
  candidateId?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
  createdBy?: unknown;
  updatedBy?: unknown;
};

type ExistingCandidateMatch = {
  id: string;
  legacy_mongo_id: string | null;
};

type ExistingUserMatch = {
  id: string;
  mongo_ref_id: string | null;
};

type PreparedCandidateComment = {
  legacyMongoId: string;
  candidateLegacyMongoId: string;
  comment: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
};

type CandidateCommentRow = {
  legacyMongoId: string;
  candidateId: string;
  comment: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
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
  systemUserEmail: string;
};

type MigrationCounters = {
  totalComments: number;
  preparedComments: number;
  insertedComments: number;
  duplicateComments: number;
  skippedEmptyComments: number;
  missingCandidateMappings: number;
  missingUserMappings: number;
  failedComments: number;
};

type MigrationSummary = MigrationCounters & {
  startedAt: string;
  completedAt: string;
  duration: string;
};

type CheckpointPayload = {
  lastProcessedMongoId: string;
  updatedAt: string;
};

const MIGRATION_NAME = 'jobportal-candidate-comments-migration';
const CANDIDATE_TABLE_NAME = 'jp_candidates';
const TARGET_TABLE_NAME = 'jp_candidate_comments';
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
      'CANDIDATE_COMMENTS_MIGRATION_CHECKPOINT_FILE',
      join(
        'scripts',
        'migrations',
        'jobportal',
        'migrate-candidate-comments.checkpoint.json',
      ),
    ),
  );

  return {
    mongoUri: getRequiredEnv('MONGO_URI'),
    mongoDatabaseName: getRequiredEnv('MONGO_DB_NAME'),
    mongoCollectionName: getOptionalEnv(
      'CANDIDATE_COMMENTS_COLLECTION',
      'comments',
    ),
    batchSize: parsePositiveIntegerEnv(
      'CANDIDATE_COMMENTS_MIGRATION_BATCH_SIZE',
      DEFAULT_BATCH_SIZE,
    ),
    dryRun: parseBooleanEnv('CANDIDATE_COMMENTS_MIGRATION_DRY_RUN', false),
    resume: parseBooleanEnv('CANDIDATE_COMMENTS_MIGRATION_RESUME', false),
    checkpointFilePath,
    migrationTimestamp: new Date(),
    systemUserEmail: getOptionalEnv(
      'CANDIDATE_COMMENTS_MIGRATION_SYSTEM_USER_EMAIL',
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
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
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
    ALTER TABLE "${TARGET_TABLE_NAME}"
    ADD COLUMN IF NOT EXISTS "legacy_mongo_id" varchar
  `);

  await dataSource.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS "IDX_jp_candidate_comments_legacy_mongo_id_unique"
    ON "${TARGET_TABLE_NAME}" ("legacy_mongo_id")
    WHERE "legacy_mongo_id" IS NOT NULL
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

function prepareCandidateComment(
  document: UnknownMongoCandidateComment,
  config: MigrationConfig,
  systemUserId: string | null,
  usersByMongoId: Map<string, ExistingUserMatch>,
  counters: MigrationCounters,
): PreparedCandidateComment | null {
  const legacyMongoId = getMongoIdString(document._id);
  if (!legacyMongoId) {
    throw new Error('Mongo candidate comment is missing _id');
  }

  const candidateLegacyMongoId = getMongoIdString(document.candidateId);
  if (!candidateLegacyMongoId) {
    throw new Error(`Mongo candidate comment ${legacyMongoId} is missing candidateId`);
  }

  const comment = normalizeString(document.comment);
  if (!comment) {
    counters.skippedEmptyComments += 1;
    log('WARN', 'comment_skipped_empty_comment', {
      legacyMongoId,
      candidateLegacyMongoId,
    });
    return null;
  }

  const createdByMongoRef = collectMongoIds(document.createdBy)[0];
  const updatedByMongoRef = collectMongoIds(document.updatedBy)[0];
  const createdBy = createdByMongoRef
    ? usersByMongoId.get(createdByMongoRef)?.id ?? systemUserId
    : systemUserId;
  const updatedBy = updatedByMongoRef
    ? usersByMongoId.get(updatedByMongoRef)?.id ?? systemUserId
    : createdBy;

  if (createdByMongoRef && !usersByMongoId.has(createdByMongoRef)) {
    counters.missingUserMappings += 1;
    log('WARN', 'comment_created_by_user_mapping_missing', {
      legacyMongoId,
      createdByMongoRef,
      fallbackUserId: createdBy,
    });
  }

  if (updatedByMongoRef && !usersByMongoId.has(updatedByMongoRef)) {
    counters.missingUserMappings += 1;
    log('WARN', 'comment_updated_by_user_mapping_missing', {
      legacyMongoId,
      updatedByMongoRef,
      fallbackUserId: updatedBy,
    });
  }

  return {
    legacyMongoId,
    candidateLegacyMongoId,
    comment,
    createdAt: parseDate(document.createdAt, config.migrationTimestamp),
    updatedAt: parseDate(document.updatedAt, config.migrationTimestamp),
    createdBy,
    updatedBy,
  };
}

async function insertComments(
  dataSource: DataSource,
  comments: CandidateCommentRow[],
): Promise<number> {
  if (comments.length === 0) {
    return 0;
  }

  const values: unknown[] = [];
  const tuples: string[] = [];

  for (const comment of comments) {
    const offset = values.length;
    values.push(
      comment.legacyMongoId,
      comment.candidateId,
      comment.comment,
      comment.createdAt,
      comment.updatedAt,
      comment.createdBy,
      comment.updatedBy,
    );
    tuples.push(
      `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7})`,
    );
  }

  const result = (await dataSource.query(
    `
      INSERT INTO "${TARGET_TABLE_NAME}" (
        "legacy_mongo_id",
        "candidate_id",
        "comment",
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
    startedAt: startedAt.toISOString(),
    completedAt: completedAt.toISOString(),
    duration: formatDuration(startedAt, completedAt),
  };
}

function printConsoleSummary(summary: MigrationSummary): void {
  console.info('');
  console.info('Candidate comment migration summary');
  console.info('===================================');
  console.info(JSON.stringify(summary, null, 2));
}

async function migrateCandidateComments(): Promise<void> {
  bootstrapEnvironment();

  const config = buildConfig();
  const startedAt = new Date();
  const counters: MigrationCounters = {
    totalComments: 0,
    preparedComments: 0,
    insertedComments: 0,
    duplicateComments: 0,
    skippedEmptyComments: 0,
    missingCandidateMappings: 0,
    missingUserMappings: 0,
    failedComments: 0,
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
        reason:
          'No active fallback user found. Unmapped created_by/updated_by values will remain null.',
      });
    }

    await mongoClient.connect();
    const collection = mongoClient
      .db(config.mongoDatabaseName)
      .collection<UnknownMongoCandidateComment>(config.mongoCollectionName);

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

    let batch: PreparedCandidateComment[] = [];
    let mostRecentMongoId: string | null = lastProcessedMongoId;

    const flushBatch = async (): Promise<void> => {
      if (batch.length === 0) {
        return;
      }

      const candidateMap = await findCandidatesByLegacyIds(
        postgresDataSource,
        [...new Set(batch.map((comment) => comment.candidateLegacyMongoId))],
      );
      const rowMap = new Map<string, CandidateCommentRow>();

      for (const comment of batch) {
        const candidateMatch = candidateMap.get(comment.candidateLegacyMongoId);
        if (!candidateMatch) {
          counters.missingCandidateMappings += 1;
          log('WARN', 'comment_skipped_missing_candidate_mapping', {
            legacyMongoId: comment.legacyMongoId,
            candidateLegacyMongoId: comment.candidateLegacyMongoId,
          });
          continue;
        }

        if (!rowMap.has(comment.legacyMongoId)) {
          rowMap.set(comment.legacyMongoId, {
            legacyMongoId: comment.legacyMongoId,
            candidateId: candidateMatch.id,
            comment: comment.comment,
            createdAt: comment.createdAt,
            updatedAt: comment.updatedAt,
            createdBy: comment.createdBy,
            updatedBy: comment.updatedBy,
          });
        }
      }

      const rows = [...rowMap.values()];
      counters.preparedComments += rows.length;

      if (!config.dryRun) {
        const inserted = await insertComments(postgresDataSource, rows);
        counters.insertedComments += inserted;
        counters.duplicateComments += rows.length - inserted;
      } else {
        counters.insertedComments += rows.length;
      }

      batch = [];
    };

    for await (const document of cursor) {
      counters.totalComments += 1;

      try {
        const legacyMongoId = getMongoIdString(document._id) ?? null;
        mostRecentMongoId = legacyMongoId;

        const prepared = prepareCandidateComment(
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
        counters.failedComments += 1;
        log('ERROR', 'comment_failed', {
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
    printConsoleSummary(summary);
    log('INFO', 'migration_completed', summary);
  } finally {
    await Promise.allSettled([
      mongoClient.close(),
      postgresDataSource.isInitialized
        ? postgresDataSource.destroy()
        : Promise.resolve(),
    ]);
  }
}

void migrateCandidateComments().catch((error: unknown) => {
  const errorMessage =
    error instanceof Error ? error.stack ?? error.message : String(error);
  log('ERROR', 'migration_failed_fatally', {
    error: errorMessage,
  });
  process.exitCode = 1;
});

// Manual execution example:
// ts-node scripts/migrations/jobportal/migrate-candidate-comments.ts
