import 'reflect-metadata';
import { config as loadEnvironment } from 'dotenv';
import { mkdir, readFile, writeFile } from 'fs/promises';
import { dirname, join, resolve } from 'path';
import { MongoClient, ObjectId } from 'mongodb';
import { DataSource, QueryRunner } from 'typeorm';
import { createDatabaseOptions } from '../../../src/config/database/typeorm.config';

type UnknownMongoCandidate = {
  _id?: unknown;
  name?: unknown;
  email?: unknown;
  contact?: unknown;
  currentJobLocation?: unknown;
  noticePeriod?: unknown;
  currentOrganization?: unknown;
  currentCTC?: unknown;
  expectedCTC?: unknown;
  experience?: unknown;
  filePath?: unknown;
  currentDesignation?: unknown;
  leadSource?: unknown;
  refName?: unknown;
  role?: unknown;
  status?: unknown;
  subStatus?: unknown;
  additionalInfo?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
  createdBy?: unknown;
  updatedBy?: unknown;
  boards?: unknown;
  assignee?: unknown;
  candidateAccess?: unknown;
};

type PreparedCandidateRecord = {
  legacyMongoId: string;
  name: string;
  email: string;
  contact: string;
  candidateAppliedFor: string | null;
  currentJobLocation: string | null;
  noticePeriod: string | null;
  currentOrganization: string | null;
  currentCTC: string | null;
  expectedCTC: string | null;
  experience: string;
  filePath: string | null;
  previousPosition: string | null;
  leadSource: string;
  refName: string | null;
  status: string | null;
  subStatus: string | null;
  additionalInfo: string | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
};

type ExistingCandidateMatch = {
  id: string;
  legacy_mongo_id: string | null;
};

type ExistingUserMatch = {
  id: string;
  mongo_ref_id: string | null;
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
  systemUserEmail: string;
};

type MigrationSummary = {
  totalRecords: number;
  createdRecords: number;
  matchedRecords: number;
  skippedRecords: number;
  failedRecords: number;
  invalidEmailRecords: number;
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
  invalidEmailRecords: number;
};

type CheckpointPayload = {
  lastProcessedMongoId: string;
  updatedAt: string;
};

const MIGRATION_NAME = 'jobportal-candidates-migration';
const CANDIDATE_TABLE_NAME = 'jp_candidates';
const USER_TABLE_NAME = 'users';
const JOB_TABLE_NAME = 'jp_jobs';
const DEFAULT_BATCH_SIZE = 200;
const DEFAULT_SYSTEM_USER_EMAIL = 'jay.thakker@blobstation.com';

class InvalidEmailError extends Error {}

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
      'CANDIDATES_MIGRATION_CHECKPOINT_FILE',
      join(
        'scripts',
        'migrations',
        'jobportal',
        'migrate-candidates.checkpoint.json',
      ),
    ),
  );

  return {
    mongoUri: getRequiredEnv('MONGO_URI'),
    mongoDatabaseName: getRequiredEnv('MONGO_DB_NAME'),
    mongoCollectionName: getOptionalEnv('CANDIDATES_COLLECTION', 'candidates'),
    batchSize: parsePositiveIntegerEnv(
      'CANDIDATES_MIGRATION_BATCH_SIZE',
      DEFAULT_BATCH_SIZE,
    ),
    dryRun: parseBooleanEnv('CANDIDATES_MIGRATION_DRY_RUN', false),
    resume: parseBooleanEnv('CANDIDATES_MIGRATION_RESUME', false),
    checkpointFilePath,
    migrationTimestamp: new Date(),
    systemUserEmail: getOptionalEnv(
      'CANDIDATES_MIGRATION_SYSTEM_USER_EMAIL',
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

function normalizeEmail(value: unknown): string | undefined {
  const email = normalizeString(value)?.toLowerCase();
  if (!email) {
    return undefined;
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailPattern.test(email) ? email : undefined;
}

function parseContact(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) {
    return value.trim();
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(Math.trunc(value));
  }

  if (
    value &&
    typeof value === 'object' &&
    '$numberLong' in value &&
    typeof (value as { $numberLong?: unknown }).$numberLong === 'string'
  ) {
    const parsed = (value as { $numberLong: string }).$numberLong.trim();
    return parsed || undefined;
  }

  if (
    value &&
    typeof value === 'object' &&
    '$numberInt' in value &&
    typeof (value as { $numberInt?: unknown }).$numberInt === 'string'
  ) {
    const parsed = (value as { $numberInt: string }).$numberInt.trim();
    return parsed || undefined;
  }

  return undefined;
}

function parseLegacyText(value: unknown): string | null {
  if (typeof value === 'string') {
    const normalized = value.trim();
    return normalized ? normalized : null;
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : null;
  }

  if (
    value &&
    typeof value === 'object' &&
    '$numberLong' in value &&
    typeof (value as { $numberLong?: unknown }).$numberLong === 'string'
  ) {
    const parsed = (value as { $numberLong: string }).$numberLong.trim();
    return parsed || null;
  }

  if (
    value &&
    typeof value === 'object' &&
    '$numberInt' in value &&
    typeof (value as { $numberInt?: unknown }).$numberInt === 'string'
  ) {
    const parsed = (value as { $numberInt: string }).$numberInt.trim();
    return parsed || null;
  }

  if (
    value &&
    typeof value === 'object' &&
    '$numberDouble' in value &&
    typeof (value as { $numberDouble?: unknown }).$numberDouble === 'string'
  ) {
    const parsed = (value as { $numberDouble: string }).$numberDouble.trim();
    return parsed || null;
  }

  return normalizeString(value) ?? null;
}

function buildAdditionalInfo(document: UnknownMongoCandidate): string | null {
  const base = document.additionalInfo;

  if (base === undefined || base === null || base === '') {
    return null;
  }

  if (typeof base === 'string') {
    const trimmed = base.trim();
    if (!trimmed) {
      return null;
    }

    return trimmed;
  }

  if (typeof base === 'object') {
    return JSON.stringify(base);
  }

  return String(base);
}

function pickUserRef(value: unknown): string | undefined {
  const candidates = collectMongoIds(value);
  return candidates[0];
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
  await writeJsonFile(pathNormalize(checkpointPath), {
    lastProcessedMongoId,
    updatedAt: new Date().toISOString(),
  } satisfies CheckpointPayload);
}

function pathNormalize(path: string): string {
  return resolve(path);
}

async function ensureTargetSchema(dataSource: DataSource): Promise<void> {
  await dataSource.query(`
    ALTER TABLE "${CANDIDATE_TABLE_NAME}"
    ADD COLUMN IF NOT EXISTS "legacy_mongo_id" varchar
  `);

  await dataSource.query(`
    ALTER TABLE "${CANDIDATE_TABLE_NAME}"
    ALTER COLUMN "experience" TYPE character varying(255)
    USING "experience"::text
  `);

  await dataSource.query(`
    ALTER TABLE "${CANDIDATE_TABLE_NAME}"
    ALTER COLUMN "notice_period" TYPE character varying(255)
    USING CASE
      WHEN "notice_period" IS NULL THEN NULL
      ELSE "notice_period"::text
    END
  `);

  await dataSource.query(`
    ALTER TABLE "${CANDIDATE_TABLE_NAME}"
    ALTER COLUMN "current_ctc" TYPE character varying(255)
    USING CASE
      WHEN "current_ctc" IS NULL THEN NULL
      ELSE "current_ctc"::text
    END
  `);

  await dataSource.query(`
    ALTER TABLE "${CANDIDATE_TABLE_NAME}"
    ALTER COLUMN "expected_ctc" TYPE character varying(255)
    USING CASE
      WHEN "expected_ctc" IS NULL THEN NULL
      ELSE "expected_ctc"::text
    END
  `);

  await dataSource.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS "IDX_jp_candidates_legacy_mongo_id_unique"
    ON "${CANDIDATE_TABLE_NAME}" ("legacy_mongo_id")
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

  const superAdminRows = (await dataSource.query(`
    SELECT "id"
    FROM "${USER_TABLE_NAME}"
    WHERE "is_super_admin" = true
      AND "deleted_at" IS NULL
    ORDER BY "created_at" ASC
    LIMIT 1
  `)) as Array<{ id: string }>;

  if (superAdminRows[0]?.id) {
    return superAdminRows[0].id;
  }

  const fallbackRows = (await dataSource.query(`
    SELECT "id"
    FROM "${USER_TABLE_NAME}"
    WHERE "deleted_at" IS NULL
    ORDER BY "created_at" ASC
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

async function findJobsByLegacyMongoIds(
  dataSource: DataSource,
  mongoIds: string[],
): Promise<Map<string, ExistingJobMatch>> {
  if (mongoIds.length === 0) {
    return new Map();
  }

  const placeholders = mongoIds.map((_, index) => `$${index + 1}`).join(', ');
  const rows = (await dataSource.query(
    `
      SELECT "id", "legacy_mongo_id"
      FROM "${JOB_TABLE_NAME}"
      WHERE "legacy_mongo_id" IN (${placeholders})
    `,
    mongoIds,
  )) as ExistingJobMatch[];

  return new Map(
    rows
      .filter(
        (row): row is ExistingJobMatch & { legacy_mongo_id: string } =>
          typeof row.legacy_mongo_id === 'string' &&
          row.legacy_mongo_id.length > 0,
      )
      .map((row) => [row.legacy_mongo_id, row]),
  );
}

function prepareCandidateRecord(
  document: UnknownMongoCandidate,
  config: MigrationConfig,
  systemUserId: string | null,
  usersByMongoId: Map<string, ExistingUserMatch>,
  jobsByMongoId: Map<string, ExistingJobMatch>,
): PreparedCandidateRecord {
  const legacyMongoId = getMongoIdString(document._id);
  if (!legacyMongoId) {
    throw new Error('Mongo candidate is missing _id');
  }

  const email = normalizeEmail(document.email);
  if (!email) {
    throw new InvalidEmailError(
      `Mongo candidate ${legacyMongoId} has missing or invalid email`,
    );
  }

  const name = normalizeString(document.name);
  if (!name) {
    throw new Error(`Mongo candidate ${legacyMongoId} has empty name`);
  }

  const contact = parseContact(document.contact);
  if (!contact) {
    throw new Error(`Mongo candidate ${legacyMongoId} has empty contact`);
  }

  const updatedAt = parseDate(document.updatedAt, config.migrationTimestamp);
  const createdAt = parseDate(document.createdAt, config.migrationTimestamp);
  const createdByMongoRef = pickUserRef(document.createdBy);
  const updatedByMongoRef = pickUserRef(document.updatedBy);
  const createdBy = createdByMongoRef
    ? usersByMongoId.get(createdByMongoRef)?.id ?? systemUserId
    : systemUserId;
  const updatedBy = updatedByMongoRef
    ? usersByMongoId.get(updatedByMongoRef)?.id ?? systemUserId
    : systemUserId;
  const currentDesignationMongoRef = getMongoIdString(document.currentDesignation);
  const candidateAppliedFor = currentDesignationMongoRef
    ? jobsByMongoId.get(currentDesignationMongoRef)?.id ?? null
    : null;
  const role = normalizeString(document.role);
  const currentDesignation = normalizeString(document.currentDesignation);
  const previousPosition = role || (!candidateAppliedFor ? currentDesignation : undefined);

  return {
    legacyMongoId,
    name: truncate(name, 150),
    email: truncate(email, 255),
    contact: truncate(contact, 30),
    candidateAppliedFor,
    currentJobLocation: normalizeString(document.currentJobLocation)
      ? truncate(normalizeString(document.currentJobLocation)!, 150)
      : null,
    noticePeriod: parseLegacyText(document.noticePeriod)
      ? truncate(parseLegacyText(document.noticePeriod)!, 255)
      : null,
    currentOrganization: normalizeString(document.currentOrganization)
      ? truncate(normalizeString(document.currentOrganization)!, 255)
      : null,
    currentCTC: parseLegacyText(document.currentCTC)
      ? truncate(parseLegacyText(document.currentCTC)!, 255)
      : null,
    expectedCTC: parseLegacyText(document.expectedCTC)
      ? truncate(parseLegacyText(document.expectedCTC)!, 255)
      : null,
    experience: truncate(
      parseLegacyText(document.experience) ?? '0',
      255,
    ),
    filePath: normalizeString(document.filePath)
      ? truncate(normalizeString(document.filePath)!, 1000)
      : null,
    previousPosition: previousPosition
      ? truncate(previousPosition, 255)
      : null,
    leadSource: truncate(
      normalizeString(document.leadSource) ?? 'Legacy Job Portal',
      100,
    ),
    refName: normalizeString(document.refName)
      ? truncate(normalizeString(document.refName)!, 255)
      : null,
    status: normalizeString(document.status)
      ? truncate(normalizeString(document.status)!, 100)
      : null,
    subStatus: normalizeString(document.subStatus)
      ? truncate(normalizeString(document.subStatus)!, 100)
      : null,
    additionalInfo: buildAdditionalInfo(document),
    createdAt,
    updatedAt,
    createdBy,
    updatedBy,
  };
}

async function findExistingCandidatesByLegacyIds(
  queryRunner: QueryRunner,
  legacyMongoIds: string[],
): Promise<Map<string, ExistingCandidateMatch>> {
  if (legacyMongoIds.length === 0) {
    return new Map();
  }

  const placeholders = legacyMongoIds
    .map((_, index) => `$${index + 1}`)
    .join(', ');

  const rows = (await queryRunner.query(
    `
      SELECT "id", "legacy_mongo_id", "email"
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

async function insertCandidatesBatch(
  queryRunner: QueryRunner,
  candidates: PreparedCandidateRecord[],
): Promise<number> {
  if (candidates.length === 0) {
    return 0;
  }

  const values: unknown[] = [];
  const tuples: string[] = [];

  for (const candidate of candidates) {
    const parameterOffset = values.length;
    values.push(
      candidate.legacyMongoId,
      candidate.name,
      candidate.email,
      candidate.contact,
      candidate.candidateAppliedFor,
      candidate.leadSource,
      candidate.experience,
      candidate.filePath,
      candidate.currentJobLocation,
      candidate.noticePeriod,
      candidate.currentOrganization,
      candidate.currentCTC,
      candidate.expectedCTC,
      candidate.previousPosition,
      candidate.refName,
      candidate.status,
      candidate.subStatus,
      candidate.additionalInfo,
      candidate.createdAt,
      candidate.updatedAt,
      null,
      candidate.createdBy,
      candidate.updatedBy,
      null,
    );
    tuples.push(
      `($${parameterOffset + 1}, $${parameterOffset + 2}, $${parameterOffset + 3}, $${parameterOffset + 4}, $${parameterOffset + 5}, $${parameterOffset + 6}, $${parameterOffset + 7}, $${parameterOffset + 8}, $${parameterOffset + 9}, $${parameterOffset + 10}, $${parameterOffset + 11}, $${parameterOffset + 12}, $${parameterOffset + 13}, $${parameterOffset + 14}, $${parameterOffset + 15}, $${parameterOffset + 16}, $${parameterOffset + 17}, $${parameterOffset + 18}, $${parameterOffset + 19}, $${parameterOffset + 20}, $${parameterOffset + 21}, $${parameterOffset + 22}, $${parameterOffset + 23}, $${parameterOffset + 24})`,
    );
  }

  const result = (await queryRunner.query(
    `
      INSERT INTO "${CANDIDATE_TABLE_NAME}" (
        "legacy_mongo_id",
        "name",
        "email",
        "contact",
        "candidate_applied_for",
        "lead_source",
        "experience",
        "file_path",
        "current_job_location",
        "notice_period",
        "current_organization",
        "current_ctc",
        "expected_ctc",
        "previous_position",
        "ref_name",
        "status",
        "sub_status",
        "additional_info",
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
  batch: PreparedCandidateRecord[],
  config: MigrationConfig,
  counters: MigrationCounters,
): Promise<void> {
  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    const existingByLegacyId = await findExistingCandidatesByLegacyIds(
      queryRunner,
      batch.map((candidate) => candidate.legacyMongoId),
    );
    const newCandidates: PreparedCandidateRecord[] = [];

    for (const candidate of batch) {
      const existingLegacyMatch = existingByLegacyId.get(candidate.legacyMongoId);
      if (existingLegacyMatch) {
        counters.matchedRecords += 1;
        log('INFO', 'record_matched', {
          legacyMongoId: candidate.legacyMongoId,
          email: candidate.email,
          reason: 'Already exists by legacy_mongo_id',
        });
        continue;
      }

      newCandidates.push(candidate);
    }

    if (!config.dryRun && newCandidates.length > 0) {
      const insertedCount = await insertCandidatesBatch(queryRunner, newCandidates);
      counters.createdRecords += insertedCount;
    } else if (config.dryRun) {
      counters.createdRecords += newCandidates.length;
    }

    for (const candidate of newCandidates) {
      log('INFO', 'record_created', {
        legacyMongoId: candidate.legacyMongoId,
        email: candidate.email,
        reason: config.dryRun
          ? 'Dry run: record would be inserted'
          : 'Inserted into jp_candidates',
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
  batch: PreparedCandidateRecord[],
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

  for (const candidate of batch) {
    try {
      await persistBatch(dataSource, [candidate], config, counters);
    } catch (error) {
      counters.failedRecords += 1;
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown row persistence error';
      log('ERROR', 'record_failed', {
        legacyMongoId: candidate.legacyMongoId,
        email: candidate.email,
        error: errorMessage,
      });
    }
  }
}

async function flushBatch(
  dataSource: DataSource,
  batch: PreparedCandidateRecord[],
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
    invalidEmailRecords: counters.invalidEmailRecords,
    startedAt: startedAt.toISOString(),
    completedAt: completedAt.toISOString(),
    duration: formatDuration(startedAt, completedAt),
  };
}

function printConsoleSummary(summary: MigrationSummary): void {
  console.info('');
  console.info('Candidate migration summary');
  console.info('===========================');
  console.info(JSON.stringify(summary, null, 2));
}

async function migrateCandidates(): Promise<void> {
  bootstrapEnvironment();

  const config = buildConfig();
  const startedAt = new Date();
  const counters: MigrationCounters = {
    totalRecords: 0,
    createdRecords: 0,
    matchedRecords: 0,
    skippedRecords: 0,
    failedRecords: 0,
    invalidEmailRecords: 0,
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
      .collection<UnknownMongoCandidate>(config.mongoCollectionName);

    const lastProcessedMongoId = config.resume
      ? await readCheckpoint(config.checkpointFilePath)
      : null;

    if (lastProcessedMongoId) {
      log('INFO', 'resume_checkpoint_loaded', {
        checkpointFilePath: config.checkpointFilePath,
        lastProcessedMongoId,
      });
    }

    const allUserMongoIds = new Set<string>();
    const allCurrentDesignationMongoIds = new Set<string>();
    await collection
      .find({}, { projection: { createdBy: 1, updatedBy: 1, currentDesignation: 1 } })
      .forEach((document) => {
        for (const mongoId of collectMongoIds(document.createdBy)) {
          allUserMongoIds.add(mongoId);
        }
        for (const mongoId of collectMongoIds(document.updatedBy)) {
          allUserMongoIds.add(mongoId);
        }
        for (const mongoId of collectMongoIds(document.currentDesignation)) {
          allCurrentDesignationMongoIds.add(mongoId);
        }
      });

    const usersByMongoId = await findUsersByMongoIds(
      postgresDataSource,
      [...allUserMongoIds],
    );
    const jobsByMongoId = await findJobsByLegacyMongoIds(
      postgresDataSource,
      [...allCurrentDesignationMongoIds],
    );

    const cursor = collection.find(buildMongoFilter(lastProcessedMongoId), {
      batchSize: config.batchSize,
      sort: { _id: 1 },
    });

    let batch: PreparedCandidateRecord[] = [];
    let mostRecentMongoId: string | null = lastProcessedMongoId;

    for await (const document of cursor) {
      counters.totalRecords += 1;

      try {
        const prepared = prepareCandidateRecord(
          document,
          config,
          systemUserId,
          usersByMongoId,
          jobsByMongoId,
        );
        batch.push(prepared);
        mostRecentMongoId = prepared.legacyMongoId;
      } catch (error) {
        const legacyMongoId = getMongoIdString(document._id) ?? null;
        const name = normalizeString(document.name) ?? null;
        const errorMessage =
          error instanceof Error ? error.message : 'Unknown validation error';

        if (error instanceof InvalidEmailError) {
          counters.invalidEmailRecords += 1;
          log('WARN', 'record_invalid_email', {
            legacyMongoId,
            name,
            reason: errorMessage,
          });
        } else {
          counters.skippedRecords += 1;
          log('WARN', 'record_skipped', {
            legacyMongoId,
            name,
            reason: errorMessage,
          });
        }
      }

      if (batch.length >= config.batchSize) {
        await flushBatch(postgresDataSource, batch, config, counters);

        if (config.resume && mostRecentMongoId) {
          await writeCheckpoint(config.checkpointFilePath, mostRecentMongoId);
        }

        log('INFO', 'batch_processed', {
          totalRecords: counters.totalRecords,
          createdRecords: counters.createdRecords,
          matchedRecords: counters.matchedRecords,
          skippedRecords: counters.skippedRecords,
          failedRecords: counters.failedRecords,
          invalidEmailRecords: counters.invalidEmailRecords,
        });

        batch = [];
      }
    }

    if (batch.length > 0) {
      await flushBatch(postgresDataSource, batch, config, counters);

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

void migrateCandidates().catch(async (error: unknown) => {
  const errorMessage =
    error instanceof Error ? error.stack ?? error.message : String(error);
  log('ERROR', 'migration_failed_fatally', {
    error: errorMessage,
  });
  process.exitCode = 1;
});

// Manual execution example:
// ts-node scripts/migrations/jobportal/migrate-candidates.ts
