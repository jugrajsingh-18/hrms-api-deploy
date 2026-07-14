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
  boards?: unknown;
  assignee?: unknown;
};

type ExistingCandidateMatch = {
  id: string;
  legacy_mongo_id: string | null;
};

type ExistingBoardMatch = {
  id: string;
  legacy_mongo_id: string | null;
};

type ExistingUserMatch = {
  id: string;
  mongo_ref_id: string | null;
};

type PreparedCandidateAssignees = {
  candidateLegacyMongoId: string;
  boardLegacyMongoIds: string[];
  assigneeLegacyMongoIds: string[];
  assignedAt: Date;
  assignedBy: string | null;
};

type CandidateAssigneeAssignmentRow = {
  candidateId: string;
  userId: string;
  boardId: string;
  assignedAt: Date;
  assignedBy: string | null;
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
  candidatesWithAssignees: number;
  candidatesWithoutAssignees: number;
  totalAssignments: number;
  insertedAssignments: number;
  duplicateAssignments: number;
  missingCandidateMappings: number;
  missingBoardMappings: number;
  missingAssigneeMappings: number;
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

const MIGRATION_NAME = 'jobportal-candidate-assignments-migration';
const CANDIDATE_TABLE_NAME = 'jp_candidates';
const BOARD_TABLE_NAME = 'jp_boards';
const TARGET_TABLE_NAME = 'jp_candidate_assignments';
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
      'CANDIDATE_ASSIGNEES_MIGRATION_CHECKPOINT_FILE',
      join(
        'scripts',
        'migrations',
        'jobportal',
        'migrate-candidate-assignees.checkpoint.json',
      ),
    ),
  );

  return {
    mongoUri: getRequiredEnv('MONGO_URI'),
    mongoDatabaseName: getRequiredEnv('MONGO_DB_NAME'),
    mongoCollectionName: getOptionalEnv('CANDIDATES_COLLECTION', 'candidates'),
    batchSize: parsePositiveIntegerEnv(
      'CANDIDATE_ASSIGNEES_MIGRATION_BATCH_SIZE',
      DEFAULT_BATCH_SIZE,
    ),
    dryRun: parseBooleanEnv('CANDIDATE_ASSIGNEES_MIGRATION_DRY_RUN', false),
    resume: parseBooleanEnv('CANDIDATE_ASSIGNEES_MIGRATION_RESUME', false),
    checkpointFilePath,
    migrationTimestamp: new Date(),
    systemUserEmail: getOptionalEnv(
      'CANDIDATE_ASSIGNEES_MIGRATION_SYSTEM_USER_EMAIL',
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

function extractBoardMongoIds(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const boardIds = value.flatMap((entry) => {
    if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
      const boardEntry = entry as Record<string, unknown>;
      return [
        getMongoIdString(boardEntry._id),
        getMongoIdString(boardEntry.id),
        getMongoIdString(boardEntry.boardId),
        getMongoIdString(boardEntry.board),
      ].filter((boardId): boardId is string => Boolean(boardId));
    }

    return collectMongoIds(entry);
  });

  return [...new Set(boardIds)];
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

async function findBoardsByLegacyIds(
  dataSource: DataSource,
  legacyMongoIds: string[],
): Promise<Map<string, ExistingBoardMatch>> {
  if (legacyMongoIds.length === 0) {
    return new Map();
  }

  const placeholders = legacyMongoIds.map((_, index) => `$${index + 1}`).join(', ');
  const rows = (await dataSource.query(
    `
      SELECT "id", "legacy_mongo_id"
      FROM "${BOARD_TABLE_NAME}"
      WHERE "legacy_mongo_id" IN (${placeholders})
    `,
    legacyMongoIds,
  )) as ExistingBoardMatch[];

  return new Map(
    rows
      .filter(
        (row): row is ExistingBoardMatch & { legacy_mongo_id: string } =>
          typeof row.legacy_mongo_id === 'string' && row.legacy_mongo_id.length > 0,
      )
      .map((row) => [row.legacy_mongo_id, row]),
  );
}

async function hasTable(
  dataSource: DataSource,
  tableName: string,
): Promise<boolean> {
  const [result] = await dataSource.query(
    'SELECT to_regclass($1) AS table_name',
    [`public.${tableName}`],
  );

  return Boolean(result?.table_name);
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

function prepareCandidateAssignees(
  document: UnknownMongoCandidate,
  config: MigrationConfig,
  systemUserId: string | null,
  usersByMongoId: Map<string, ExistingUserMatch>,
): PreparedCandidateAssignees | null {
  const candidateLegacyMongoId = getMongoIdString(document._id);
  if (!candidateLegacyMongoId) {
    throw new Error('Mongo candidate is missing _id');
  }

  const assigneeLegacyMongoIds = [...new Set(collectMongoIds(document.assignee))];
  if (assigneeLegacyMongoIds.length === 0) {
    return null;
  }

  const updatedByMongoRef = collectMongoIds(document.updatedBy)[0];
  const assignedBy = updatedByMongoRef
    ? usersByMongoId.get(updatedByMongoRef)?.id ?? systemUserId
    : systemUserId;

  return {
    candidateLegacyMongoId,
    boardLegacyMongoIds: extractBoardMongoIds(document.boards),
    assigneeLegacyMongoIds,
    assignedAt: parseDate(document.updatedAt, config.migrationTimestamp),
    assignedBy,
  };
}

async function insertAssignments(
  dataSource: DataSource,
  assignments: CandidateAssigneeAssignmentRow[],
): Promise<number> {
  if (assignments.length === 0) {
    return 0;
  }

  const values: unknown[] = [];
  const tuples: string[] = [];

  for (const assignment of assignments) {
    const offset = values.length;
    values.push(
      assignment.candidateId,
      assignment.userId,
      assignment.boardId,
      assignment.assignedAt,
      assignment.assignedBy,
    );
    tuples.push(
      `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5})`,
    );
  }

  const result = (await dataSource.query(
    `
      INSERT INTO "${TARGET_TABLE_NAME}" (
        "candidate_id",
        "user_id",
        "board_id",
        "assigned_at",
        "assigned_by"
      )
      VALUES ${tuples.join(', ')}
      ON CONFLICT ("candidate_id", "user_id", "board_id") DO NOTHING
      RETURNING "candidate_id", "user_id", "board_id"
    `,
    values,
  )) as Array<{ candidate_id: string; user_id: string; board_id: string }>;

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
  console.info('Candidate assignment migration summary');
  console.info('=====================================');
  console.info(JSON.stringify(summary, null, 2));
}

async function migrateCandidateAssignees(): Promise<void> {
  bootstrapEnvironment();

  const config = buildConfig();
  const startedAt = new Date();
  const counters: MigrationCounters = {
    totalCandidates: 0,
    candidatesWithAssignees: 0,
    candidatesWithoutAssignees: 0,
    totalAssignments: 0,
    insertedAssignments: 0,
    duplicateAssignments: 0,
    missingCandidateMappings: 0,
    missingBoardMappings: 0,
    missingAssigneeMappings: 0,
    failedCandidates: 0,
  };

  const mongoClient = new MongoClient(config.mongoUri);
  const postgresDataSource = getPostgresDataSource();

  log('INFO', 'migration_started', {
    dryRun: config.dryRun,
    resume: config.resume,
    batchSize: config.batchSize,
    mongoCollectionName: config.mongoCollectionName,
    assumption:
      'Assignments are written into jp_candidate_assignments using the first valid resolved board for each candidate, matching current API behavior.',
  });

  try {
    await postgresDataSource.initialize();
    const boardsTableExists = await hasTable(postgresDataSource, BOARD_TABLE_NAME);

    const systemUserId = await resolveSystemUserId(
      postgresDataSource,
      config.systemUserEmail,
    );

    if (!boardsTableExists) {
      log('WARN', 'board_table_missing', {
        tableName: BOARD_TABLE_NAME,
        reason:
          'Board mappings cannot be resolved because jp_boards does not exist in this database. Candidate assignments requiring board resolution will be skipped.',
      });
    }

    await mongoClient.connect();
    const collection = mongoClient
      .db(config.mongoDatabaseName)
      .collection<UnknownMongoCandidate>(config.mongoCollectionName);

    const lastProcessedMongoId = config.resume
      ? await readCheckpoint(config.checkpointFilePath)
      : null;

    const allUserMongoIds = new Set<string>();
    await collection
      .find({}, { projection: { updatedBy: 1, assignee: 1 } })
      .forEach((document) => {
        for (const mongoId of collectMongoIds(document.updatedBy)) {
          allUserMongoIds.add(mongoId);
        }
        for (const mongoId of collectMongoIds(document.assignee)) {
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

    let batch: PreparedCandidateAssignees[] = [];
    let mostRecentMongoId: string | null = lastProcessedMongoId;

    const flushBatch = async (): Promise<void> => {
      if (batch.length === 0) {
        return;
      }

      const candidateMap = await findCandidatesByLegacyIds(
        postgresDataSource,
        batch.map((item) => item.candidateLegacyMongoId),
      );
      const boardMap = boardsTableExists
        ? await findBoardsByLegacyIds(
            postgresDataSource,
            [...new Set(batch.flatMap((item) => item.boardLegacyMongoIds))],
          )
        : new Map<string, ExistingBoardMatch>();

      const assignmentMap = new Map<string, CandidateAssigneeAssignmentRow>();

      for (const candidate of batch) {
        const candidateMatch = candidateMap.get(candidate.candidateLegacyMongoId);

        if (!candidateMatch) {
          counters.missingCandidateMappings += candidate.assigneeLegacyMongoIds.length;
          for (const assigneeLegacyMongoId of candidate.assigneeLegacyMongoIds) {
            log('WARN', 'assignment_skipped_missing_candidate_mapping', {
              candidateLegacyMongoId: candidate.candidateLegacyMongoId,
              assigneeLegacyMongoId,
            });
          }
          continue;
        }

        const primaryBoardId = candidate.boardLegacyMongoIds
          .map((boardLegacyMongoId) => boardMap.get(boardLegacyMongoId)?.id)
          .find((boardId): boardId is string => Boolean(boardId));

        if (!primaryBoardId) {
          counters.missingBoardMappings += candidate.assigneeLegacyMongoIds.length;
          for (const assigneeLegacyMongoId of candidate.assigneeLegacyMongoIds) {
            log('WARN', 'assignment_skipped_missing_primary_board_mapping', {
              candidateLegacyMongoId: candidate.candidateLegacyMongoId,
              candidateId: candidateMatch.id,
              assigneeLegacyMongoId,
              boardLegacyMongoIds: candidate.boardLegacyMongoIds,
            });
          }
          continue;
        }

        for (const assigneeLegacyMongoId of candidate.assigneeLegacyMongoIds) {
          const assigneeMatch = usersByMongoId.get(assigneeLegacyMongoId);
          if (!assigneeMatch) {
            counters.missingAssigneeMappings += 1;
            log('WARN', 'assignment_skipped_missing_assignee_mapping', {
              candidateLegacyMongoId: candidate.candidateLegacyMongoId,
              candidateId: candidateMatch.id,
              assigneeLegacyMongoId,
              boardId: primaryBoardId,
            });
            continue;
          }

          const dedupeKey = `${candidateMatch.id}:${assigneeMatch.id}:${primaryBoardId}`;
          if (!assignmentMap.has(dedupeKey)) {
            assignmentMap.set(dedupeKey, {
              candidateId: candidateMatch.id,
              userId: assigneeMatch.id,
              boardId: primaryBoardId,
              assignedAt: candidate.assignedAt,
              assignedBy: candidate.assignedBy,
            });
          }
        }
      }

      const assignments = [...assignmentMap.values()];
      counters.totalAssignments += assignments.length;

      if (!config.dryRun) {
        const inserted = await insertAssignments(postgresDataSource, assignments);
        counters.insertedAssignments += inserted;
        counters.duplicateAssignments += assignments.length - inserted;
      } else {
        counters.insertedAssignments += assignments.length;
      }

      batch = [];
    };

    for await (const document of cursor) {
      counters.totalCandidates += 1;

      try {
        const prepared = prepareCandidateAssignees(
          document,
          config,
          systemUserId,
          usersByMongoId,
        );

        const candidateLegacyMongoId = getMongoIdString(document._id) ?? null;
        mostRecentMongoId = candidateLegacyMongoId;

        if (!prepared) {
          counters.candidatesWithoutAssignees += 1;
        } else {
          counters.candidatesWithAssignees += 1;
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

void migrateCandidateAssignees().catch((error: unknown) => {
  const errorMessage =
    error instanceof Error ? error.stack ?? error.message : String(error);
  log('ERROR', 'migration_failed_fatally', {
    error: errorMessage,
  });
  process.exitCode = 1;
});
