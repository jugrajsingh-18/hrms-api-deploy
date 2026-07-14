import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import * as bcrypt from 'bcrypt';
import { config as loadEnvironment } from 'dotenv';
import { MongoClient } from 'mongodb';
import { DataSource } from 'typeorm';
import { createDatabaseOptions } from '../../../src/config/database/typeorm.config';

type UnknownMongoUser = {
  _id?: unknown;
  username?: unknown;
  password?: unknown;
  email?: unknown;
  role?: unknown;
  isDeleted?: unknown;
  assignedBoards?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
  __v?: unknown;
};

type UserTableColumn = {
  column_name: string;
  data_type: string;
  udt_name: string;
};

type AssignedBoardsBinding = {
  value: unknown;
  insertExpression: (parameterIndex: number) => string;
  updateExpression: (parameterIndex: number) => string;
};

type MutationPart = {
  column: string;
  value: unknown;
  insertExpression: (parameterIndex: number) => string;
  updateExpression: (parameterIndex: number) => string;
};

type MigrationStats = {
  scanned: number;
  inserted: number;
  updated: number;
  skipped: number;
  failed: number;
  boardsSkipped: number;
  zohoInserted: number;
};

type PreparedUserRecord = {
  mongoRefId: string | null;
  username: string | null;
  firstName: string;
  lastName: string;
  workEmail: string;
  passwordHash: string;
  employmentStatus: 'active' | 'deactivate';
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  assignedBoards?: AssignedBoardsBinding;
  zohoParts: MutationPart[];
};

function scalarPart(column: string, value: unknown): MutationPart {
  return {
    column,
    value,
    insertExpression: (parameterIndex: number) => `$${parameterIndex}`,
    updateExpression: (parameterIndex: number) => `$${parameterIndex}`,
  };
}

function jsonbPart(column: string, value: unknown): MutationPart {
  return {
    column,
    value: JSON.stringify(value),
    insertExpression: (parameterIndex: number) => `CAST($${parameterIndex} AS jsonb)`,
    updateExpression: (parameterIndex: number) => `CAST($${parameterIndex} AS jsonb)`,
  };
}

function buildZohoParts(zoho: ZohoRecord): MutationPart[] {
  const parts: MutationPart[] = [];
  const addScalar = (column: string, value: string | undefined): void => {
    if (value !== undefined) {
      parts.push(scalarPart(column, value));
    }
  };

  addScalar('employee_code', zoho.employeeCode);
  addScalar('gender', zoho.gender);
  addScalar('marital_status', zoho.maritalStatus);
  addScalar('date_of_birth', zoho.dateOfBirth);
  addScalar('joining_date', zoho.joiningDate);
  addScalar('last_working_day', zoho.dateOfExit);
  addScalar('employment_type', zoho.employmentType);
  addScalar('source_of_hire', zoho.sourceOfHire);
  addScalar('work_location', zoho.workLocation);
  addScalar('personal_email', zoho.personalEmail);
  addScalar('personal_phone', zoho.personalPhone);

  const personalDetails = buildPersonalDetails(zoho);
  if (personalDetails) {
    parts.push(jsonbPart('personal_details', personalDetails));
  }
  if (zoho.workExperience.length > 0) {
    parts.push(jsonbPart('work_experience', { items: zoho.workExperience }));
  }
  if (zoho.education.length > 0) {
    parts.push(jsonbPart('education_details', { items: zoho.education }));
  }
  if (zoho.dependents.length > 0) {
    parts.push(jsonbPart('dependent', { items: zoho.dependents }));
  }

  return parts;
}

type ExistingUserMatch = {
  id: string;
  mongo_ref_id: string | null;
  work_email: string;
};

const USER_TABLE_NAME = 'users';
const BATCH_SIZE = 250;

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

  for (const path of [...new Set(envFilePaths)]) {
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

function truncate(value: string, maxLength: number): string {
  return value.length > maxLength ? value.slice(0, maxLength) : value;
}

function normalizeString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function normalizeEmail(value: unknown): string | undefined {
  const email = normalizeString(value);
  return email?.toLowerCase();
}

function deriveDisplayName(
  username: unknown,
  email: unknown,
): { username: string | null; firstName: string; lastName: string } {
  const rawUsername = normalizeString(username);
  const fallbackNameSource = normalizeEmail(email)?.split('@')[0];
  const baseName =
    rawUsername ??
    fallbackNameSource?.replace(/[._-]+/g, ' ').replace(/\s+/g, ' ').trim() ??
    'Unknown User';

  const tokens = baseName.split(/\s+/).filter(Boolean);
  const firstName = truncate(tokens[0] ?? 'Unknown', 100);
  const lastName = truncate(tokens.slice(1).join(' '), 100);

  return {
    username: rawUsername ?? baseName,
    firstName,
    lastName,
  };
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

function toBoolean(value: unknown): boolean {
  return value === true;
}

// ---------------------------------------------------------------------------
// Zoho CSV enrichment
// ---------------------------------------------------------------------------

type ZohoWorkExperience = {
  company?: string;
  jobTitle?: string;
  fromDate?: string;
  toDate?: string;
  description?: string;
  relevance?: string;
};

type ZohoEducation = {
  school?: string;
  degree?: string;
  fieldOfStudy?: string;
  dateOfCompletion?: string;
};

type ZohoDependent = {
  name?: string;
  relationship?: string;
  dateOfBirth?: string;
};

type ZohoRecord = {
  employeeCode?: string;
  firstName?: string;
  lastName?: string;
  workEmail: string;
  gender?: string;
  maritalStatus?: string;
  dateOfBirth?: string;
  joiningDate?: string;
  dateOfExit?: string;
  employmentStatus: 'active' | 'deactivate';
  employmentType?: string;
  sourceOfHire?: string;
  workLocation?: string;
  personalEmail?: string;
  personalPhone?: string;
  workPhone?: string;
  address?: string;
  age?: string;
  nickName?: string;
  aboutMe?: string;
  department?: string;
  title?: string;
  zohoLinkId?: string;
  workExperience: ZohoWorkExperience[];
  education: ZohoEducation[];
  dependents: ZohoDependent[];
};

// Fixed 0-based column positions in the Zoho "Employee View" export.
const ZOHO = {
  zohoLinkId: 0,
  employeeId: 1,
  firstName: 2,
  lastName: 3,
  email: 4,
  department: 5,
  title: 6,
  joining: 8,
  workLocation: 9,
  workPhone: 10,
  otherEmail: 12,
  birthDate: 14,
  mobilePhone: 15,
  address: 16,
  empStatus: 17,
  empType: 18,
  sourceOfHire: 19,
  marital: 20,
  aboutMe: 22,
  nickName: 24,
  dateOfExit: 27,
  gender: 28,
  age: 29,
  prevCompany: 45,
  jobTitle: 46,
  fromDate: 47,
  toDate: 48,
  weDescription: 49,
  relevance: 50,
  school: 51,
  degree: 52,
  fieldOfStudy: 53,
  completion: 54,
  depName: 57,
  depRelationship: 58,
  depDob: 59,
} as const;

const ZOHO_MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

// RFC-4180-ish parser: handles quoted fields, "" escapes and embedded newlines.
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const source = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];

    if (inQuotes) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function cell(row: string[], index: number): string {
  return (row[index] ?? '').trim();
}

// Parses "06-Jul-26" / "02-Jan-68" into an ISO date string (YYYY-MM-DD).
// Two-digit years <= 30 map to 2000s, otherwise 1900s.
function parseZohoDate(value: string): string | undefined {
  const raw = value.trim();
  if (!raw) {
    return undefined;
  }

  const match = /^(\d{1,2})-([A-Za-z]{3})-(\d{2,4})$/.exec(raw);
  if (!match) {
    return undefined;
  }

  const day = Number(match[1]);
  const month = ZOHO_MONTHS[match[2].toLowerCase()];
  let year = Number(match[3]);
  if (!month || Number.isNaN(day) || Number.isNaN(year)) {
    return undefined;
  }

  if (year < 100) {
    year += year <= 30 ? 2000 : 1900;
  }

  return `${year.toString().padStart(4, '0')}-${month
    .toString()
    .padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
}

function optional(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function loadZohoRecords(csvPath: string): Map<string, ZohoRecord> {
  const rows = parseCsv(readFileSync(csvPath, 'utf8'));
  const headerIndex = rows.findIndex((row) =>
    row.some((column) => column.trim() === 'EmployeeID'),
  );

  if (headerIndex === -1) {
    throw new Error(
      `Could not find the Zoho header row (with "EmployeeID") in ${csvPath}`,
    );
  }

  const records = new Map<string, ZohoRecord>();
  let current: ZohoRecord | null = null;

  const pushSubEntries = (record: ZohoRecord, row: string[]): void => {
    const company = optional(cell(row, ZOHO.prevCompany));
    const jobTitle = optional(cell(row, ZOHO.jobTitle));
    if (company || jobTitle) {
      record.workExperience.push({
        company,
        jobTitle,
        fromDate: parseZohoDate(cell(row, ZOHO.fromDate)),
        toDate: parseZohoDate(cell(row, ZOHO.toDate)),
        description: optional(cell(row, ZOHO.weDescription)),
        relevance: optional(cell(row, ZOHO.relevance)),
      });
    }

    const school = optional(cell(row, ZOHO.school));
    const degree = optional(cell(row, ZOHO.degree));
    if (school || degree) {
      record.education.push({
        school,
        degree,
        fieldOfStudy: optional(cell(row, ZOHO.fieldOfStudy)),
        dateOfCompletion: optional(cell(row, ZOHO.completion)),
      });
    }

    const depName = optional(cell(row, ZOHO.depName));
    if (depName) {
      record.dependents.push({
        name: depName,
        relationship: optional(cell(row, ZOHO.depRelationship)),
        dateOfBirth: parseZohoDate(cell(row, ZOHO.depDob)),
      });
    }
  };

  for (let i = headerIndex + 1; i < rows.length; i += 1) {
    const row = rows[i];
    const employeeId = cell(row, ZOHO.employeeId);
    const email = cell(row, ZOHO.email).toLowerCase();

    if (employeeId && email) {
      const status = cell(row, ZOHO.empStatus).toLowerCase();
      current = {
        employeeCode: employeeId,
        firstName: optional(cell(row, ZOHO.firstName)),
        lastName: optional(cell(row, ZOHO.lastName)),
        workEmail: email,
        gender: optional(cell(row, ZOHO.gender))?.toLowerCase(),
        maritalStatus: optional(cell(row, ZOHO.marital))?.toLowerCase(),
        dateOfBirth: parseZohoDate(cell(row, ZOHO.birthDate)),
        joiningDate: parseZohoDate(cell(row, ZOHO.joining)),
        dateOfExit: parseZohoDate(cell(row, ZOHO.dateOfExit)),
        employmentStatus: status === 'active' ? 'active' : 'deactivate',
        employmentType: optional(cell(row, ZOHO.empType))?.toLowerCase(),
        sourceOfHire: optional(cell(row, ZOHO.sourceOfHire)),
        workLocation: optional(cell(row, ZOHO.workLocation)),
        personalEmail: optional(cell(row, ZOHO.otherEmail))?.toLowerCase(),
        personalPhone: optional(cell(row, ZOHO.mobilePhone)),
        workPhone: optional(cell(row, ZOHO.workPhone)),
        address: optional(cell(row, ZOHO.address)),
        age: optional(cell(row, ZOHO.age)),
        nickName: optional(cell(row, ZOHO.nickName)),
        aboutMe: optional(cell(row, ZOHO.aboutMe)),
        department: optional(cell(row, ZOHO.department)),
        title: optional(cell(row, ZOHO.title)),
        zohoLinkId: optional(cell(row, ZOHO.zohoLinkId)),
        workExperience: [],
        education: [],
        dependents: [],
      };
      pushSubEntries(current, row);
      records.set(email, current);
    } else if (current) {
      pushSubEntries(current, row);
    }
  }

  return records;
}

function buildPersonalDetails(zoho: ZohoRecord): Record<string, unknown> | null {
  const details: Record<string, unknown> = {
    address: zoho.address,
    age: zoho.age,
    nick_name: zoho.nickName,
    about_me: zoho.aboutMe,
    department: zoho.department,
    title: zoho.title,
    work_phone: zoho.workPhone,
    zoho_link_id: zoho.zohoLinkId,
  };

  for (const key of Object.keys(details)) {
    if (details[key] === undefined) {
      delete details[key];
    }
  }

  return Object.keys(details).length > 0 ? details : null;
}

function prepareAssignedBoardsBinding(
  assignedBoards: unknown,
  column?: UserTableColumn,
): AssignedBoardsBinding | undefined {
  if (!column) {
    return undefined;
  }

  const dataType = column.data_type.toLowerCase();
  const udtName = column.udt_name.toLowerCase();

  if (dataType === 'jsonb') {
    return {
      value: JSON.stringify(assignedBoards ?? null),
      insertExpression: (parameterIndex) => `CAST($${parameterIndex} AS jsonb)`,
      updateExpression: (parameterIndex) => `CAST($${parameterIndex} AS jsonb)`,
    };
  }

  if (dataType === 'json') {
    return {
      value: JSON.stringify(assignedBoards ?? null),
      insertExpression: (parameterIndex) => `CAST($${parameterIndex} AS json)`,
      updateExpression: (parameterIndex) => `CAST($${parameterIndex} AS json)`,
    };
  }

  if (dataType === 'array' || udtName === '_text') {
    const values = Array.isArray(assignedBoards)
      ? assignedBoards.map((value) => String(value))
      : assignedBoards == null
        ? []
        : [String(assignedBoards)];

    return {
      value: values,
      insertExpression: (parameterIndex) => `CAST($${parameterIndex} AS text[])`,
      updateExpression: (parameterIndex) => `CAST($${parameterIndex} AS text[])`,
    };
  }

  if (
    dataType === 'character varying' ||
    dataType === 'text' ||
    dataType === 'varchar'
  ) {
    return {
      value: assignedBoards == null ? null : JSON.stringify(assignedBoards),
      insertExpression: (parameterIndex) => `$${parameterIndex}`,
      updateExpression: (parameterIndex) => `$${parameterIndex}`,
    };
  }

  return undefined;
}

function prepareUserRecord(
  document: UnknownMongoUser,
  assignedBoardsColumn?: UserTableColumn,
  zohoByEmail?: Map<string, ZohoRecord>,
): PreparedUserRecord {
  const mongoRefId = String(document._id ?? '').trim();
  if (!mongoRefId) {
    throw new Error('Mongo user is missing _id');
  }

  const workEmail = normalizeEmail(document.email);
  if (!workEmail) {
    throw new Error(`Mongo user ${mongoRefId} is missing email`);
  }

  const passwordHash = normalizeString(document.password);
  if (!passwordHash) {
    throw new Error(`Mongo user ${mongoRefId} is missing password hash`);
  }

  const now = new Date();
  const updatedAt = parseDate(document.updatedAt, now);
  const createdAt = parseDate(document.createdAt, updatedAt);
  const isDeleted = toBoolean(document.isDeleted);
  const names = deriveDisplayName(document.username, document.email);
  const assignedBoards = prepareAssignedBoardsBinding(
    document.assignedBoards,
    assignedBoardsColumn,
  );

  const zoho = zohoByEmail?.get(workEmail);

  // Zoho holds the authoritative name and employment status when matched.
  const firstName = zoho?.firstName
    ? truncate(zoho.firstName, 100)
    : names.firstName;
  const lastName = zoho?.lastName
    ? truncate(zoho.lastName, 100)
    : names.lastName || '-';
  const employmentStatus = zoho
    ? zoho.employmentStatus
    : isDeleted
      ? 'deactivate'
      : 'active';

  return {
    mongoRefId,
    username: names.username,
    firstName,
    lastName,
    workEmail,
    passwordHash,
    employmentStatus,
    createdAt,
    updatedAt,
    deletedAt: isDeleted ? updatedAt : null,
    assignedBoards,
    zohoParts: zoho ? buildZohoParts(zoho) : [],
  };
}

// Builds a user record for a Zoho employee that has no Mongo counterpart.
// mongo_ref_id is left empty (null) and a default password hash is applied.
function prepareZohoOnlyRecord(
  zoho: ZohoRecord,
  passwordHash: string,
): PreparedUserRecord {
  const now = new Date();
  const firstName = truncate(zoho.firstName ?? 'Unknown', 100);
  const lastName = truncate(zoho.lastName ?? '-', 100) || '-';

  return {
    mongoRefId: null,
    username: `${firstName} ${lastName}`.trim(),
    firstName,
    lastName,
    workEmail: zoho.workEmail,
    passwordHash,
    employmentStatus: zoho.employmentStatus,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    assignedBoards: undefined,
    zohoParts: buildZohoParts(zoho),
  };
}

function getPostgresDataSource(): DataSource {
  return new DataSource(
    createDatabaseOptions((key, fallback) => process.env[key] ?? fallback),
  );
}

async function getUserTableColumns(
  dataSource: DataSource,
): Promise<Map<string, UserTableColumn>> {
  const rows = await dataSource.query(
    `
      SELECT column_name, data_type, udt_name
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1
    `,
    [USER_TABLE_NAME],
  );

  return new Map(
    (rows as UserTableColumn[]).map((row) => [row.column_name, row]),
  );
}

async function findExistingUser(
  dataSource: DataSource,
  preparedUser: PreparedUserRecord,
): Promise<ExistingUserMatch | null> {
  const mongoRefMatches = (await dataSource.query(
    `
      SELECT id, mongo_ref_id, work_email
      FROM "users"
      WHERE "mongo_ref_id" = $1
      LIMIT 1
    `,
    [preparedUser.mongoRefId],
  )) as ExistingUserMatch[];

  if (mongoRefMatches.length > 0) {
    return mongoRefMatches[0];
  }

  const emailMatches = (await dataSource.query(
    `
      SELECT id, mongo_ref_id, work_email
      FROM "users"
      WHERE "work_email" = $1
      LIMIT 2
    `,
    [preparedUser.workEmail],
  )) as ExistingUserMatch[];

  if (emailMatches.length > 1) {
    throw new Error(
      `Multiple PostgreSQL users found for work_email ${preparedUser.workEmail}`,
    );
  }

  return emailMatches[0] ?? null;
}

function buildMutationParts(preparedUser: PreparedUserRecord): MutationPart[] {
  const parts: MutationPart[] = [
    {
      column: 'mongo_ref_id',
      value: preparedUser.mongoRefId,
      insertExpression: (parameterIndex: number) => `$${parameterIndex}`,
      updateExpression: (parameterIndex: number) => `$${parameterIndex}`,
    },
    {
      column: 'username',
      value: preparedUser.username,
      insertExpression: (parameterIndex: number) => `$${parameterIndex}`,
      updateExpression: (parameterIndex: number) => `$${parameterIndex}`,
    },
    {
      column: 'first_name',
      value: preparedUser.firstName,
      insertExpression: (parameterIndex: number) => `$${parameterIndex}`,
      updateExpression: (parameterIndex: number) => `$${parameterIndex}`,
    },
    {
      column: 'last_name',
      value: preparedUser.lastName,
      insertExpression: (parameterIndex: number) => `$${parameterIndex}`,
      updateExpression: (parameterIndex: number) => `$${parameterIndex}`,
    },
    {
      column: 'work_email',
      value: preparedUser.workEmail,
      insertExpression: (parameterIndex: number) => `$${parameterIndex}`,
      updateExpression: (parameterIndex: number) => `$${parameterIndex}`,
    },
    {
      column: 'password_hash',
      value: preparedUser.passwordHash,
      insertExpression: (parameterIndex: number) => `$${parameterIndex}`,
      updateExpression: (parameterIndex: number) => `$${parameterIndex}`,
    },
    {
      column: 'employment_status',
      value: preparedUser.employmentStatus,
      insertExpression: (parameterIndex: number) => `$${parameterIndex}`,
      updateExpression: (parameterIndex: number) => `$${parameterIndex}`,
    },
    {
      column: 'created_at',
      value: preparedUser.createdAt,
      insertExpression: (parameterIndex: number) => `$${parameterIndex}`,
      updateExpression: (parameterIndex: number) => `$${parameterIndex}`,
    },
    {
      column: 'updated_at',
      value: preparedUser.updatedAt,
      insertExpression: (parameterIndex: number) => `$${parameterIndex}`,
      updateExpression: (parameterIndex: number) => `$${parameterIndex}`,
    },
    {
      column: 'deleted_at',
      value: preparedUser.deletedAt,
      insertExpression: (parameterIndex: number) => `$${parameterIndex}`,
      updateExpression: (parameterIndex: number) => `$${parameterIndex}`,
    },
  ];

  if (preparedUser.assignedBoards) {
    parts.push({
      column: 'assigned_boards',
      value: preparedUser.assignedBoards.value,
      insertExpression: preparedUser.assignedBoards.insertExpression,
      updateExpression: preparedUser.assignedBoards.updateExpression,
    });
  }

  parts.push(...preparedUser.zohoParts);

  return parts;
}

async function insertUser(
  dataSource: DataSource,
  preparedUser: PreparedUserRecord,
): Promise<void> {
  const parts = buildMutationParts(preparedUser);
  const columns = parts.map((part) => `"${part.column}"`).join(', ');
  const values = parts.map((part) => part.value);
  const placeholders = parts
    .map((part, index) => part.insertExpression(index + 1))
    .join(', ');

  await dataSource.query(
    `INSERT INTO "users" (${columns}) VALUES (${placeholders})`,
    values,
  );
}

async function updateUser(
  dataSource: DataSource,
  existingUserId: string,
  preparedUser: PreparedUserRecord,
): Promise<void> {
  const parts = buildMutationParts(preparedUser);
  const values = [existingUserId, ...parts.map((part) => part.value)];
  const assignments = parts
    .map(
      (part, index) =>
        `"${part.column}" = ${part.updateExpression(index + 2)}`,
    )
    .join(', ');

  await dataSource.query(
    `UPDATE "users" SET ${assignments} WHERE "id" = $1`,
    values,
  );
}

async function migrateUsers(): Promise<void> {
  bootstrapEnvironment();

  const mongoUri = getRequiredEnv('MONGO_URI');
  const mongoDatabaseName = getRequiredEnv('MONGO_DB_NAME');
  const usersCollectionName = getRequiredEnv('USERS_COLLECTION');

  // Zoho enrichment CSV: pass as `argv[2]` or set ZOHO_CSV_PATH; optional.
  const zohoCsvPath =
    process.argv[2]?.trim() || process.env.ZOHO_CSV_PATH?.trim();
  const zohoByEmail = zohoCsvPath
    ? loadZohoRecords(zohoCsvPath)
    : new Map<string, ZohoRecord>();
  if (zohoCsvPath) {
    console.info(
      `[users-migration] loaded ${zohoByEmail.size} Zoho employee records from ${zohoCsvPath}`,
    );
  } else {
    console.warn(
      '[users-migration] no Zoho CSV provided (argv[2] / ZOHO_CSV_PATH); running without enrichment.',
    );
  }

  const mongoClient = new MongoClient(mongoUri);
  const postgresDataSource = getPostgresDataSource();
  const stats: MigrationStats = {
    scanned: 0,
    inserted: 0,
    updated: 0,
    skipped: 0,
    failed: 0,
    boardsSkipped: 0,
    zohoInserted: 0,
  };

  const processedEmails = new Set<string>();

  try {
    await postgresDataSource.initialize();

    const userTableColumns = await getUserTableColumns(postgresDataSource);
    if (!userTableColumns.has('mongo_ref_id')) {
      throw new Error(
        'users.mongo_ref_id column is missing. Run the PostgreSQL migration before executing this script.',
      );
    }

    const assignedBoardsColumn = userTableColumns.get('assigned_boards');
    const canPersistAssignedBoards =
      assignedBoardsColumn !== undefined &&
      prepareAssignedBoardsBinding([], assignedBoardsColumn) !== undefined;

    if (!canPersistAssignedBoards) {
      console.warn(
        '[users-migration] assignedBoards will be skipped because users.assigned_boards is missing or unsupported.',
      );
    }

    await mongoClient.connect();
    const usersCollection = mongoClient
      .db(mongoDatabaseName)
      .collection<UnknownMongoUser>(usersCollectionName);

    const cursor = usersCollection.find({}, { batchSize: BATCH_SIZE });

    for await (const document of cursor) {
      stats.scanned += 1;

      try {
        const preparedUser = prepareUserRecord(
          document,
          canPersistAssignedBoards ? assignedBoardsColumn : undefined,
          zohoByEmail,
        );

        if (!canPersistAssignedBoards && document.assignedBoards !== undefined) {
          stats.boardsSkipped += 1;
        }

        const existingUser = await findExistingUser(
          postgresDataSource,
          preparedUser,
        );

        if (
          existingUser?.mongo_ref_id &&
          existingUser.mongo_ref_id !== preparedUser.mongoRefId
        ) {
          stats.skipped += 1;
          console.warn(
            `[users-migration] skipped mongo_ref_id=${preparedUser.mongoRefId} because work_email=${preparedUser.workEmail} is already linked to mongo_ref_id=${existingUser.mongo_ref_id}.`,
          );
          continue;
        }

        if (existingUser) {
          await updateUser(postgresDataSource, existingUser.id, preparedUser);
          stats.updated += 1;
          processedEmails.add(preparedUser.workEmail);
          continue;
        }

        await insertUser(postgresDataSource, preparedUser);
        stats.inserted += 1;
        processedEmails.add(preparedUser.workEmail);
      } catch (error) {
        stats.failed += 1;
        const errorMessage =
          error instanceof Error ? error.message : 'Unknown migration error';
        console.error(
          `[users-migration] failed for mongo_ref_id=${String(document._id ?? 'unknown')}: ${errorMessage}`,
        );
      }
    }

    // Second pass: insert Zoho employees that have no Mongo/Postgres user yet.
    // These get mongo_ref_id = NULL and a default password hash.
    if (zohoByEmail.size > 0) {
      const defaultPassword =
        process.env.ZOHO_DEFAULT_PASSWORD?.trim() || 'Blob@12345';
      const defaultPasswordHash = await bcrypt.hash(defaultPassword, 10);

      for (const zoho of zohoByEmail.values()) {
        if (processedEmails.has(zoho.workEmail)) {
          continue;
        }

        try {
          const preparedUser = prepareZohoOnlyRecord(zoho, defaultPasswordHash);
          const existingUser = await findExistingUser(
            postgresDataSource,
            preparedUser,
          );

          if (existingUser) {
            // Already present (e.g. earlier run) -> enrich, keep its mongo_ref_id.
            preparedUser.mongoRefId = existingUser.mongo_ref_id;
            await updateUser(postgresDataSource, existingUser.id, preparedUser);
            stats.updated += 1;
          } else {
            await insertUser(postgresDataSource, preparedUser);
            stats.zohoInserted += 1;
          }

          processedEmails.add(zoho.workEmail);
        } catch (error) {
          stats.failed += 1;
          const errorMessage =
            error instanceof Error ? error.message : 'Unknown migration error';
          console.error(
            `[users-migration] failed for zoho work_email=${zoho.workEmail}: ${errorMessage}`,
          );
        }
      }
    }
  } finally {
    await Promise.allSettled([
      mongoClient.close(),
      postgresDataSource.isInitialized
        ? postgresDataSource.destroy()
        : Promise.resolve(),
    ]);

    console.info('[users-migration] completed');
    console.info(`[users-migration] scanned: ${stats.scanned}`);
    console.info(`[users-migration] inserted: ${stats.inserted}`);
    console.info(
      `[users-migration] inserted (Zoho-only, no mongo_ref_id): ${stats.zohoInserted}`,
    );
    console.info(`[users-migration] updated: ${stats.updated}`);
    console.info(`[users-migration] skipped: ${stats.skipped}`);
    console.info(`[users-migration] failed: ${stats.failed}`);
    console.info(
      `[users-migration] assignedBoards not migrated: ${stats.boardsSkipped}`,
    );
  }
}

void migrateUsers().catch((error: unknown) => {
  const errorMessage =
    error instanceof Error ? error.stack ?? error.message : String(error);
  console.error(`[users-migration] fatal error: ${errorMessage}`);
  process.exitCode = 1;
});

// command to run the migration: npm run migrate:users:jobportal or cmd /c npm.cmd run migrate:users:jobportal