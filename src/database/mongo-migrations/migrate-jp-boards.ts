import 'reflect-metadata';
import { MongoClient, ObjectId } from 'mongodb';
import dataSource from '../../../data-source';

type MongoBoardDocument = {
  _id?: unknown;
  name?: unknown;
  isEnabled?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
  createdBy?: unknown;
  updatedBy?: unknown;
};

type MigrationReport = {
  created: number;
  matched: number;
  skipped: Array<{ legacyMongoId?: string; reason: string }>;
  failed: Array<{ legacyMongoId?: string; name?: string; reason: string }>;
};

type ExistingBoardRow = {
  id: string;
  legacy_mongo_id: string | null;
};

type InsertedBoardRow = {
  id: string;
};

const LEGACY_MONGO_URI =
  process.env.MONGO_URI ??
  process.env.JOB_PORTAL_MONGO_URI ??
  process.env.LEGACY_MONGO_URI;
const LEGACY_MONGO_DATABASE =
  process.env.MONGO_DB_NAME ??
  process.env.JOB_PORTAL_MONGO_DATABASE ??
  process.env.LEGACY_MONGO_DATABASE;
const LEGACY_MONGO_BOARDS_COLLECTION =
  process.env.BOARDS_COLLECTION ??
  process.env.JOB_PORTAL_MONGO_BOARDS_COLLECTION ??
  'boards';
const MIGRATION_SYSTEM_USER_ID =
  process.env.JP_MIGRATION_SYSTEM_USER_ID ??
  process.env.MIGRATION_SYSTEM_USER_ID;
const LEGACY_USER_MAP =
  process.env.JP_LEGACY_MONGO_USER_ID_MAP ??
  process.env.LEGACY_MONGO_USER_ID_MAP;

async function run(): Promise<void> {
  if (!LEGACY_MONGO_URI) {
    throw new Error('MONGO_URI is required for board migration');
  }

  const mongoDatabase = resolveMongoDatabaseName(
    LEGACY_MONGO_URI,
    LEGACY_MONGO_DATABASE,
  );
  const mongoClient = new MongoClient(LEGACY_MONGO_URI);
  const migrationTimestamp = new Date();
  const userIdMap = parseLegacyUserMap(LEGACY_USER_MAP);
  const report: MigrationReport = {
    created: 0,
    matched: 0,
    skipped: [],
    failed: [],
  };

  await dataSource.initialize();
  await assertLegacyColumnExists();
  const migrationUserId = await resolveMigrationUserId();

  await mongoClient.connect();

  try {
    const boards = mongoClient
      .db(mongoDatabase)
      .collection<MongoBoardDocument>(LEGACY_MONGO_BOARDS_COLLECTION)
      .find({});

    for await (const board of boards) {
      await migrateBoard(
        board,
        migrationTimestamp,
        migrationUserId,
        userIdMap,
        report,
      );
    }
  } finally {
    await mongoClient.close();
    await dataSource.destroy();
  }

  console.log(JSON.stringify(report, null, 2));
}

async function migrateBoard(
  board: MongoBoardDocument,
  migrationTimestamp: Date,
  migrationUserId: string,
  userIdMap: Map<string, string>,
  report: MigrationReport,
): Promise<void> {
  const legacyMongoId = stringifyMongoId(board._id);
  const name = typeof board.name === 'string' ? board.name.trim() : '';

  if (!legacyMongoId) {
    report.skipped.push({ reason: 'Missing Mongo _id' });
    return;
  }

  if (!name) {
    report.skipped.push({
      legacyMongoId,
      reason: 'Missing board name',
    });
    return;
  }

  if (name.length > 100) {
    report.skipped.push({
      legacyMongoId,
      reason: 'Board name exceeds jp_boards.name length limit',
    });
    return;
  }

  try {
    const existingByLegacy = await findBoardByLegacyMongoId(legacyMongoId);
    if (existingByLegacy) {
      report.matched += 1;
      return;
    }

    const existingByName = await findActiveBoardByName(name);
    if (existingByName) {
      if (
        existingByName.legacy_mongo_id &&
        existingByName.legacy_mongo_id !== legacyMongoId
      ) {
        report.failed.push({
          legacyMongoId,
          name,
          reason: `Active board name already belongs to legacy Mongo ID ${existingByName.legacy_mongo_id}`,
        });
        return;
      }

      await attachLegacyMongoIdToExistingBoard(
        existingByName.id,
        legacyMongoId,
        board,
        migrationTimestamp,
        migrationUserId,
        userIdMap,
      );
      report.matched += 1;
      return;
    }

    const inserted = await insertBoard(
      legacyMongoId,
      board,
      name,
      migrationTimestamp,
      migrationUserId,
      userIdMap,
    );

    if (inserted) {
      report.created += 1;
      return;
    }

    report.matched += 1;
  } catch (error) {
    report.failed.push({
      legacyMongoId,
      name,
      reason:
        error instanceof Error ? error.message : 'Unknown migration error',
    });
  }
}

function resolveMongoDatabaseName(
  uri: string,
  explicitDatabase?: string,
): string {
  if (explicitDatabase) {
    return explicitDatabase;
  }

  const parsedUri = new URL(uri);
  const databaseName = parsedUri.pathname.replace(/^\/+/, '');

  if (!databaseName) {
    throw new Error(
      'MONGO_DB_NAME is required when the Mongo URI does not include a database path',
    );
  }

  return decodeURIComponent(databaseName);
}

function parseLegacyUserMap(rawMap?: string): Map<string, string> {
  if (!rawMap) {
    return new Map();
  }

  const parsed = JSON.parse(rawMap) as Record<string, string>;
  return new Map(Object.entries(parsed));
}

async function assertLegacyColumnExists(): Promise<void> {
  const rows = await dataSource.query<{ exists: boolean }[]>(
    `
      SELECT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'jp_boards'
          AND column_name = 'legacy_mongo_id'
      ) AS "exists"
    `,
  );

  if (!rows[0]?.exists) {
    throw new Error(
      'jp_boards.legacy_mongo_id does not exist. Run npm run migration:run before importing boards.',
    );
  }
}

async function resolveMigrationUserId(): Promise<string> {
  if (MIGRATION_SYSTEM_USER_ID) {
    await assertUserExists(MIGRATION_SYSTEM_USER_ID);
    return MIGRATION_SYSTEM_USER_ID;
  }

  const rows = await dataSource.query<Array<{ id: string }>>(
    `
      SELECT "id"
      FROM "users"
      WHERE "deleted_at" IS NULL
      ORDER BY "is_super_admin" DESC, "created_at" ASC
      LIMIT 1
    `,
  );

  const userId = rows[0]?.id;
  if (!userId) {
    throw new Error(
      'A migration/system user is required. Set JP_MIGRATION_SYSTEM_USER_ID or seed at least one active user.',
    );
  }

  return userId;
}

async function assertUserExists(userId: string): Promise<void> {
  const rows = await dataSource.query<Array<{ exists: boolean }>>(
    `
      SELECT EXISTS (
        SELECT 1
        FROM "users"
        WHERE "id" = $1
          AND "deleted_at" IS NULL
      ) AS "exists"
    `,
    [userId],
  );

  if (!rows[0]?.exists) {
    throw new Error(
      `Configured migration/system user ${userId} does not exist or is deleted`,
    );
  }
}

async function findBoardByLegacyMongoId(
  legacyMongoId: string,
): Promise<ExistingBoardRow | null> {
  const rows = await dataSource.query<ExistingBoardRow[]>(
    `
      SELECT "id", "legacy_mongo_id"
      FROM "jp_boards"
      WHERE "legacy_mongo_id" = $1
      LIMIT 1
    `,
    [legacyMongoId],
  );

  return rows[0] ?? null;
}

async function findActiveBoardByName(
  name: string,
): Promise<ExistingBoardRow | null> {
  const rows = await dataSource.query<ExistingBoardRow[]>(
    `
      SELECT "id", "legacy_mongo_id"
      FROM "jp_boards"
      WHERE LOWER("name") = LOWER($1)
        AND "deleted_at" IS NULL
      LIMIT 1
    `,
    [name],
  );

  return rows[0] ?? null;
}

async function attachLegacyMongoIdToExistingBoard(
  boardId: string,
  legacyMongoId: string,
  board: MongoBoardDocument,
  migrationTimestamp: Date,
  migrationUserId: string,
  userIdMap: Map<string, string>,
): Promise<void> {
  await dataSource.query(
    `
      UPDATE "jp_boards"
      SET "legacy_mongo_id" = $1,
          "is_enabled" = $2,
          "created_at" = $3,
          "updated_at" = $4,
          "created_by" = $5,
          "updated_by" = $6
      WHERE "id" = $7
    `,
    [
      legacyMongoId,
      resolveIsEnabled(board.isEnabled),
      resolveDate(board.createdAt, migrationTimestamp),
      resolveDate(board.updatedAt, migrationTimestamp),
      resolveMappedUserId(board.createdBy, userIdMap) ?? migrationUserId,
      resolveMappedUserId(board.updatedBy, userIdMap) ?? migrationUserId,
      boardId,
    ],
  );
}

async function insertBoard(
  legacyMongoId: string,
  board: MongoBoardDocument,
  name: string,
  migrationTimestamp: Date,
  migrationUserId: string,
  userIdMap: Map<string, string>,
): Promise<InsertedBoardRow | null> {
  const rows = await dataSource.query<InsertedBoardRow[]>(
    `
      INSERT INTO "jp_boards" (
        "legacy_mongo_id",
        "name",
        "is_enabled",
        "assigned_candidate_count",
        "created_at",
        "updated_at",
        "created_by",
        "updated_by"
      )
      VALUES ($1, $2, $3, 0, $4, $5, $6, $7)
      ON CONFLICT ("legacy_mongo_id")
      WHERE "legacy_mongo_id" IS NOT NULL
      DO NOTHING
      RETURNING "id"
    `,
    [
      legacyMongoId,
      name,
      resolveIsEnabled(board.isEnabled),
      resolveDate(board.createdAt, migrationTimestamp),
      resolveDate(board.updatedAt, migrationTimestamp),
      resolveMappedUserId(board.createdBy, userIdMap) ?? migrationUserId,
      resolveMappedUserId(board.updatedBy, userIdMap) ?? migrationUserId,
    ],
  );

  return rows[0] ?? null;
}

function resolveIsEnabled(value: unknown): boolean {
  return typeof value === 'boolean' ? value : true;
}

function resolveDate(value: unknown, fallback: Date): Date {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }

  if (typeof value === 'string') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? fallback : date;
  }

  if (isDateWrapper(value)) {
    return resolveDate(value.$date, fallback);
  }

  return fallback;
}

function resolveMappedUserId(
  value: unknown,
  userIdMap: Map<string, string>,
): string | undefined {
  const legacyUserId = Array.isArray(value)
    ? stringifyMongoId(value[0])
    : stringifyMongoId(value);

  return legacyUserId ? userIdMap.get(legacyUserId) : undefined;
}

function stringifyMongoId(value: unknown): string | undefined {
  if (value instanceof ObjectId) {
    return value.toHexString();
  }

  if (typeof value === 'string' && value.trim()) {
    return value.trim();
  }

  if (isObjectIdWrapper(value)) {
    return value.$oid;
  }

  return undefined;
}

function isObjectIdWrapper(value: unknown): value is { $oid: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    '$oid' in value &&
    typeof (value as { $oid?: unknown }).$oid === 'string'
  );
}

function isDateWrapper(value: unknown): value is { $date: unknown } {
  return typeof value === 'object' && value !== null && '$date' in value;
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
