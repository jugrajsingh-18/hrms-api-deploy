import 'reflect-metadata';
import { config as loadEnvironment } from 'dotenv';
import { mkdir, readFile, writeFile } from 'fs/promises';
import { dirname, join, resolve } from 'path';
import { MongoClient, ObjectId } from 'mongodb';
import { DataSource } from 'typeorm';
import { createDatabaseOptions } from '../../../src/config/database/typeorm.config';

type UnknownMongoCandidate = {
  _id?: unknown;
  updatedAt?: unknown;
  updatedBy?: unknown;
  candidateAccess?: unknown;
};

type ExistingCandidateMatch = {
  id: string;
  legacy_mongo_id: string | null;
};

type ExistingUserMatch = {
  id: string;
  mongo_ref_id: string | null;
};

type PreparedCandidateSecureAccess = {
  candidateLegacyMongoId: string;
  userLegacyMongoIds: string[];
  grantedAt: Date;
  grantedBy: string | null;
};

type CandidateSecureAccessRow = {
  candidateId: string;
  userId: string;
  grantedAt: Date;
  grantedBy: string | null;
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
  totalCandidates: number;
  candidatesWithSecureAccess: number;
  candidatesWithoutSecureAccess: number;
  totalSecureAccessRows: number;
  insertedSecureAccessRows: number;
  duplicateSecureAccessRows: number;
  missingCandidateMappings: number;
  missingUserMappings: number;
  failedCandidates: number;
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

const MIGRATION_NAME = 'jobportal-candidate-secure-access-migration';
const CANDIDATE_TABLE_NAME = 'jp_candidates';
const TARGET_TABLE_NAME = 'jp_candidate_secure_access';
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
      'CANDIDATE_SECURE_ACCESS_MIGRATION_CHECKPOINT_FILE',
      join(
        'scripts',
        'migrations',
        'jobportal',
        'migrate-candidate-secure-access.checkpoint.json',
      ),
    ),
  );

  return {
    mongoUri: getRequiredEnv('MONGO_URI'),
    mongoDatabaseName: getRequiredEnv('MONGO_DB_NAME'),
    mongoCollectionName: getOptionalEnv('CANDIDATES_COLLECTION', 'candidates'),
    batchSize: parsePositiveIntegerEnv(
      'CANDIDATE_SECURE_ACCESS_MIGRATION_BATCH_SIZE',
      DEFAULT_BATCH_SIZE,
    ),
    dryRun: parseBooleanEnv('CANDIDATE_SECURE_ACCESS_MIGRATION_DRY_RUN', false),
    resume: parseBooleanEnv('CANDIDATE_SECURE_ACCESS_MIGRATION_RESUME', false),
    checkpointFilePath,
    migrationTimestamp: new Date(),
    systemUserEmail: getOptionalEnv(
      'CANDIDATE_SECURE_ACCESS_MIGRATION_SYSTEM_USER_EMAIL',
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

function prepareCandidateSecureAccess(
  document: UnknownMongoCandidate,
  config: MigrationConfig,
  systemUserId: string | null,
  usersByMongoId: Map<string, ExistingUserMatch>,
): PreparedCandidateSecureAccess | null {
  const candidateLegacyMongoId = getMongoIdString(document._id);
  if (!candidateLegacyMongoId) {
    throw new Error('Mongo candidate is missing _id');
  }

  const userLegacyMongoIds = [...new Set(collectMongoIds(document.candidateAccess))];
  if (userLegacyMongoIds.length === 0) {
    return null;
  }

  const updatedByMongoRef = collectMongoIds(document.updatedBy)[0];
  const grantedBy = updatedByMongoRef
    ? usersByMongoId.get(updatedByMongoRef)?.id ?? systemUserId
    : systemUserId;

  return {
    candidateLegacyMongoId,
    userLegacyMongoIds,
    grantedAt: parseDate(document.updatedAt, config.migrationTimestamp),
    grantedBy,
  };
}

async function insertSecureAccessRows(
  dataSource: DataSource,
  rows: CandidateSecureAccessRow[],
): Promise<number> {
  if (rows.length === 0) {
    return 0;
  }

  const values: unknown[] = [];
  const tuples: string[] = [];

  for (const row of rows) {
    const offset = values.length;
    values.push(row.candidateId, row.userId, row.grantedAt, row.grantedBy);
    tuples.push(
      `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4})`,
    );
  }

  const result = (await dataSource.query(
    `
      INSERT INTO "${TARGET_TABLE_NAME}" (
        "candidate_id",
        "user_id",
        "granted_at",
        "granted_by"
      )
      VALUES ${tuples.join(', ')}
      ON CONFLICT ("candidate_id", "user_id") DO NOTHING
      RETURNING "candidate_id", "user_id"
    `,
    values,
  )) as Array<{ candidate_id: string; user_id: string }>;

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
  console.info('Candidate secure access migration summary');
  console.info('=========================================');
  console.info(JSON.stringify(summary, null, 2));
}

async function migrateCandidateSecureAccess(): Promise<void> {
  bootstrapEnvironment();

  const config = buildConfig();
  const startedAt = new Date();
  const counters: MigrationCounters = {
    totalCandidates: 0,
    candidatesWithSecureAccess: 0,
    candidatesWithoutSecureAccess: 0,
    totalSecureAccessRows: 0,
    insertedSecureAccessRows: 0,
    duplicateSecureAccessRows: 0,
    missingCandidateMappings: 0,
    missingUserMappings: 0,
    failedCandidates: 0,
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

    const systemUserId = await resolveSystemUserId(
      postgresDataSource,
      config.systemUserEmail,
    );

    await mongoClient.connect();
    const collection = mongoClient
      .db(config.mongoDatabaseName)
      .collection<UnknownMongoCandidate>(config.mongoCollectionName);

    const lastProcessedMongoId = config.resume
      ? await readCheckpoint(config.checkpointFilePath)
      : null;

    const allUserMongoIds = new Set<string>();
    await collection
      .find({}, { projection: { updatedBy: 1, candidateAccess: 1 } })
      .forEach((document) => {
        for (const mongoId of collectMongoIds(document.updatedBy)) {
          allUserMongoIds.add(mongoId);
        }
        for (const mongoId of collectMongoIds(document.candidateAccess)) {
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

    let batch: PreparedCandidateSecureAccess[] = [];
    let mostRecentMongoId: string | null = lastProcessedMongoId;

    const flushBatch = async (): Promise<void> => {
      if (batch.length === 0) {
        return;
      }

      const candidateMap = await findCandidatesByLegacyIds(
        postgresDataSource,
        batch.map((item) => item.candidateLegacyMongoId),
      );

      const secureAccessMap = new Map<string, CandidateSecureAccessRow>();

      for (const candidate of batch) {
        const candidateMatch = candidateMap.get(candidate.candidateLegacyMongoId);

        if (!candidateMatch) {
          counters.missingCandidateMappings += candidate.userLegacyMongoIds.length;
          for (const userLegacyMongoId of candidate.userLegacyMongoIds) {
            log('WARN', 'secure_access_skipped_missing_candidate_mapping', {
              candidateLegacyMongoId: candidate.candidateLegacyMongoId,
              userLegacyMongoId,
            });
          }
          continue;
        }

        for (const userLegacyMongoId of candidate.userLegacyMongoIds) {
          const userMatch = usersByMongoId.get(userLegacyMongoId);
          if (!userMatch) {
            counters.missingUserMappings += 1;
            log('WARN', 'secure_access_skipped_missing_user_mapping', {
              candidateLegacyMongoId: candidate.candidateLegacyMongoId,
              candidateId: candidateMatch.id,
              userLegacyMongoId,
            });
            continue;
          }

          const dedupeKey = `${candidateMatch.id}:${userMatch.id}`;
          if (!secureAccessMap.has(dedupeKey)) {
            secureAccessMap.set(dedupeKey, {
              candidateId: candidateMatch.id,
              userId: userMatch.id,
              grantedAt: candidate.grantedAt,
              grantedBy: candidate.grantedBy,
            });
          }
        }
      }

      const rows = [...secureAccessMap.values()];
      counters.totalSecureAccessRows += rows.length;

      if (!config.dryRun) {
        const inserted = await insertSecureAccessRows(postgresDataSource, rows);
        counters.insertedSecureAccessRows += inserted;
        counters.duplicateSecureAccessRows += rows.length - inserted;
      } else {
        counters.insertedSecureAccessRows += rows.length;
      }

      batch = [];
    };

    for await (const document of cursor) {
      counters.totalCandidates += 1;

      try {
        const prepared = prepareCandidateSecureAccess(
          document,
          config,
          systemUserId,
          usersByMongoId,
        );

        const candidateLegacyMongoId = getMongoIdString(document._id) ?? null;
        mostRecentMongoId = candidateLegacyMongoId;

        if (!prepared) {
          counters.candidatesWithoutSecureAccess += 1;
        } else {
          counters.candidatesWithSecureAccess += 1;
          batch.push(prepared);
        }
      } catch (error) {
        counters.failedCandidates += 1;
        log('ERROR', 'candidate_failed', {
          candidateLegacyMongoId: getMongoIdString(document._id) ?? null,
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

void migrateCandidateSecureAccess().catch((error: unknown) => {
  const errorMessage =
    error instanceof Error ? error.stack ?? error.message : String(error);
  log('ERROR', 'migration_failed_fatally', {
    error: errorMessage,
  });
  process.exitCode = 1;
});
