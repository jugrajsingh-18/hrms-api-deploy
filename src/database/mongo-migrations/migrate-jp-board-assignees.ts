import 'reflect-metadata';
import { MongoClient, ObjectId } from 'mongodb';
import dataSource from '../../../data-source';

type MongoBoardAssignee = {
  userId?: unknown;
  hasSecureAccess?: unknown;
};

type MongoBoardDocument = {
  _id?: unknown;
  assigneeId?: unknown;
  assignees?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
  createdBy?: unknown;
  updatedBy?: unknown;
};

type ParsedAssignee = {
  legacyUserId: string;
  hasSecureAccess: boolean;
};

type MigrationReport = {
  migrated: number;
  duplicate: number;
  skipped: Array<{
    legacyBoardId?: string;
    legacyUserId?: string;
    reason: string;
  }>;
  failed: Array<{
    legacyBoardId?: string;
    legacyUserId?: string;
    reason: string;
  }>;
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
    throw new Error('MONGO_URI is required for board assignee migration');
  }

  const mongoDatabase = resolveMongoDatabaseName(
    LEGACY_MONGO_URI,
    LEGACY_MONGO_DATABASE,
  );
  const mongoClient = new MongoClient(LEGACY_MONGO_URI);
  const migrationTimestamp = new Date();
  const legacyUserMap = parseLegacyUserMap(LEGACY_USER_MAP);
  const report: MigrationReport = {
    migrated: 0,
    duplicate: 0,
    skipped: [],
    failed: [],
  };

  await dataSource.initialize();
  await assertRequiredColumnsExist();
  const migrationUserId = await resolveMigrationUserId();
  const boardIdByLegacyMongoId = await loadBoardIdByLegacyMongoId();
  const userIdByMongoRef = await loadUserIdByMongoRef();

  await mongoClient.connect();

  try {
    const boards = mongoClient
      .db(mongoDatabase)
      .collection<MongoBoardDocument>(LEGACY_MONGO_BOARDS_COLLECTION)
      .find({});

    for await (const board of boards) {
      await migrateBoardAssignees(
        board,
        migrationTimestamp,
        migrationUserId,
        boardIdByLegacyMongoId,
        userIdByMongoRef,
        legacyUserMap,
        report,
      );
    }
  } finally {
    await mongoClient.close();
    await dataSource.destroy();
  }

  console.log(JSON.stringify(report, null, 2));
}

async function migrateBoardAssignees(
  board: MongoBoardDocument,
  migrationTimestamp: Date,
  migrationUserId: string,
  boardIdByLegacyMongoId: Map<string, string>,
  userIdByMongoRef: Map<string, string>,
  legacyUserMap: Map<string, string>,
  report: MigrationReport,
): Promise<void> {
  const legacyBoardId = stringifyMongoId(board._id);
  if (!legacyBoardId) {
    report.skipped.push({ reason: 'Missing Mongo board _id' });
    return;
  }

  const assignees = extractAssignees(board);
  if (assignees.length === 0) {
    return;
  }

  const boardId = boardIdByLegacyMongoId.get(legacyBoardId);
  if (!boardId) {
    for (const assignee of assignees) {
      report.skipped.push({
        legacyBoardId,
        legacyUserId: assignee.legacyUserId,
        reason: 'Board not found in jp_boards',
      });
    }
    return;
  }

  const assignedAt = resolveDate(
    board.updatedAt ?? board.createdAt,
    migrationTimestamp,
  );
  const assignedBy =
    resolveMappedUserId(board.updatedBy, userIdByMongoRef, legacyUserMap) ??
    resolveMappedUserId(board.createdBy, userIdByMongoRef, legacyUserMap) ??
    migrationUserId;

  for (const assignee of assignees) {
    const userId = resolveHrmsUserId(
      assignee.legacyUserId,
      userIdByMongoRef,
      legacyUserMap,
    );

    if (!userId) {
      report.skipped.push({
        legacyBoardId,
        legacyUserId: assignee.legacyUserId,
        reason: 'User not found in users.mongo_ref_id',
      });
      continue;
    }

    try {
      const inserted = await insertBoardAssignee({
        boardId,
        userId,
        hasSecureAccess: assignee.hasSecureAccess,
        assignedAt,
        assignedBy,
      });

      if (inserted) {
        report.migrated += 1;
      } else {
        report.duplicate += 1;
      }
    } catch (error) {
      report.failed.push({
        legacyBoardId,
        legacyUserId: assignee.legacyUserId,
        reason:
          error instanceof Error ? error.message : 'Unknown migration error',
      });
    }
  }
}

function extractAssignees(board: MongoBoardDocument): ParsedAssignee[] {
  const assigneeMap = new Map<string, ParsedAssignee>();

  if (Array.isArray(board.assigneeId)) {
    for (const assigneeId of board.assigneeId) {
      const legacyUserId = stringifyMongoId(assigneeId);
      if (!legacyUserId) {
        continue;
      }

      assigneeMap.set(legacyUserId, {
        legacyUserId,
        hasSecureAccess: false,
      });
    }
  }

  if (Array.isArray(board.assignees)) {
    for (const entry of board.assignees) {
      if (typeof entry !== 'object' || entry === null) {
        continue;
      }

      const assignee = entry as MongoBoardAssignee;
      const legacyUserId = stringifyMongoId(assignee.userId);
      if (!legacyUserId) {
        continue;
      }

      assigneeMap.set(legacyUserId, {
        legacyUserId,
        hasSecureAccess: resolveHasSecureAccess(assignee.hasSecureAccess),
      });
    }
  }

  return [...assigneeMap.values()];
}

async function insertBoardAssignee(input: {
  boardId: string;
  userId: string;
  hasSecureAccess: boolean;
  assignedAt: Date;
  assignedBy: string;
}): Promise<boolean> {
  const rows = await dataSource.query<Array<{ board_id: string }>>(
    `
      INSERT INTO "jp_board_assignees" (
        "board_id",
        "user_id",
        "has_secure_access",
        "assigned_at",
        "assigned_by"
      )
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT ("board_id", "user_id")
      DO NOTHING
      RETURNING "board_id"
    `,
    [
      input.boardId,
      input.userId,
      input.hasSecureAccess,
      input.assignedAt,
      input.assignedBy,
    ],
  );

  return rows.length > 0;
}

async function loadBoardIdByLegacyMongoId(): Promise<Map<string, string>> {
  const rows = await dataSource.query<
    Array<{ id: string; legacy_mongo_id: string }>
  >(
    `
      SELECT "id", "legacy_mongo_id"
      FROM "jp_boards"
      WHERE "legacy_mongo_id" IS NOT NULL
    `,
  );

  return new Map(
    rows.map((row) => [row.legacy_mongo_id, row.id]),
  );
}

async function loadUserIdByMongoRef(): Promise<Map<string, string>> {
  const rows = await dataSource.query<
    Array<{ id: string; mongo_ref_id: string }>
  >(
    `
      SELECT "id", "mongo_ref_id"
      FROM "users"
      WHERE "mongo_ref_id" IS NOT NULL
        AND "deleted_at" IS NULL
    `,
  );

  return new Map(rows.map((row) => [row.mongo_ref_id, row.id]));
}

function resolveHrmsUserId(
  legacyUserId: string,
  userIdByMongoRef: Map<string, string>,
  legacyUserMap: Map<string, string>,
): string | undefined {
  return (
    userIdByMongoRef.get(legacyUserId) ?? legacyUserMap.get(legacyUserId)
  );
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

async function assertRequiredColumnsExist(): Promise<void> {
  const rows = await dataSource.query<
    Array<{
      has_board_legacy_column: boolean;
      has_user_mongo_ref_column: boolean;
      has_assignees_table: boolean;
    }>
  >(
    `
      SELECT
        EXISTS (
          SELECT 1
          FROM information_schema.columns
          WHERE table_name = 'jp_boards'
            AND column_name = 'legacy_mongo_id'
        ) AS "has_board_legacy_column",
        EXISTS (
          SELECT 1
          FROM information_schema.columns
          WHERE table_name = 'users'
            AND column_name = 'mongo_ref_id'
        ) AS "has_user_mongo_ref_column",
        EXISTS (
          SELECT 1
          FROM information_schema.tables
          WHERE table_name = 'jp_board_assignees'
        ) AS "has_assignees_table"
    `,
  );

  const result = rows[0];
  if (!result?.has_board_legacy_column) {
    throw new Error(
      'jp_boards.legacy_mongo_id does not exist. Run npm run migration:run before importing board assignees.',
    );
  }

  if (!result.has_user_mongo_ref_column) {
    throw new Error(
      'users.mongo_ref_id does not exist. Run npm run migration:run before importing board assignees.',
    );
  }

  if (!result.has_assignees_table) {
    throw new Error(
      'jp_board_assignees table does not exist. Run npm run migration:run before importing board assignees.',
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

function resolveHasSecureAccess(value: unknown): boolean {
  return typeof value === 'boolean' ? value : false;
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
  userIdByMongoRef: Map<string, string>,
  legacyUserMap: Map<string, string>,
): string | undefined {
  const legacyUserId = Array.isArray(value)
    ? stringifyMongoId(value[0])
    : stringifyMongoId(value);

  if (!legacyUserId) {
    return undefined;
  }

  return resolveHrmsUserId(legacyUserId, userIdByMongoRef, legacyUserMap);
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
