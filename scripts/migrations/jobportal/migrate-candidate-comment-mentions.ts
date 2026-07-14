import 'reflect-metadata';
import { config as loadEnvironment } from 'dotenv';
import { DataSource } from 'typeorm';
import { createDatabaseOptions } from '../../../src/config/database/typeorm.config';

type UserMentionMatch = {
  id: string;
  label: string;
  workEmail: string;
  username: string | null;
  lookupTokens: Set<string>;
};

type CandidateCommentRow = {
  id: string;
  comment: string;
};

type MigrationConfig = {
  dryRun: boolean;
  batchSize: number;
  onlyActiveComments: boolean;
};

type MigrationCounters = {
  scannedComments: number;
  updatedComments: number;
  skippedRichMentionComments: number;
  unchangedComments: number;
  matchedEmailMentions: number;
  matchedUsernameMentions: number;
  unmatchedEmailMentions: number;
  unmatchedUsernameMentions: number;
};

const COMMENT_TABLE_NAME = 'jp_candidate_comments';
const USER_TABLE_NAME = 'users';
const DEFAULT_BATCH_SIZE = 200;
const EMAIL_MENTION_PATTERN =
  /@([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/gi;
const MENTION_SPAN_PATTERN =
  /<span\b(?=[^>]*(?:data-type=["']mention["']|class=["'][^"']*\bmention\b[^"']*["']))[^>]*>[\s\S]*?<\/span>/gi;
const RICH_MENTION_PATTERN =
  /<span\b(?=[^>]*(?:data-type=["']mention["']|class=["'][^"']*\bmention\b[^"']*["']))[^>]*>[\s\S]*?<\/span>/i;
const HTML_TAG_PATTERN = /(<[^>]+>)/g;
const IGNORED_LOOKUP_TOKENS = new Set([
  'blobstation',
  'com',
  'gmail',
  'mail',
  'email',
]);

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
  return {
    dryRun: parseBooleanEnv('CANDIDATE_COMMENT_MENTIONS_DRY_RUN', false),
    batchSize: parsePositiveIntegerEnv(
      'CANDIDATE_COMMENT_MENTIONS_BATCH_SIZE',
      DEFAULT_BATCH_SIZE,
    ),
    onlyActiveComments: parseBooleanEnv(
      'CANDIDATE_COMMENT_MENTIONS_ONLY_ACTIVE',
      true,
    ),
  };
}

function getPostgresDataSource(): DataSource {
  return new DataSource(
    createDatabaseOptions((key, fallback) => process.env[key] ?? fallback),
  );
}

function normalizeLookupValue(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function getLookupTokens(value: string | null | undefined): string[] {
  if (!value) {
    return [];
  }

  return normalizeLookupValue(value)
    .split(/[^a-z0-9]+/i)
    .map((token) => token.trim())
    .filter(
      (token) =>
        token.length >= 3 &&
        !IGNORED_LOOKUP_TOKENS.has(token) &&
        !/^\d+$/.test(token),
    );
}

function getWorkEmailLookupValue(value: string): string {
  return normalizeLookupValue(value).split('@')[0] ?? value;
}

function buildUserLookupTokens(
  username: string | null,
  workEmail: string,
): Set<string> {
  return new Set([
    ...getLookupTokens(username),
    ...getLookupTokens(workEmail),
    ...getLookupTokens(getWorkEmailLookupValue(workEmail)),
  ]);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttribute(value: string): string {
  return escapeHtml(value);
}

function looksLikeHtml(value: string): boolean {
  return /<\/?[a-z][\s\S]*>/i.test(value);
}

function buildMentionHtml(user: UserMentionMatch): string {
  const label = escapeAttribute(user.label);

  return `<span class="mention" data-type="mention" data-id="${escapeAttribute(user.id)}" data-label="${label}" data-mention-suggestion-char="@">@${escapeHtml(user.label)}</span>`;
}

function findPartialUserMatch(
  mention: string,
  users: UserMentionMatch[],
): UserMentionMatch | undefined {
  const mentionTokens = getLookupTokens(mention);
  if (!mentionTokens.length) {
    return undefined;
  }

  let bestMatch: UserMentionMatch | undefined;
  let bestScore = 0;

  for (const user of users) {
    let score = 0;
    for (const mentionToken of mentionTokens) {
      if (user.lookupTokens.has(mentionToken)) {
        score += 3;
        continue;
      }

      for (const userToken of user.lookupTokens) {
        if (
          mentionToken.length >= 4 &&
          userToken.length >= 4 &&
          (mentionToken.includes(userToken) || userToken.includes(mentionToken))
        ) {
          score += 1;
          break;
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestMatch = user;
    }
  }

  return bestScore > 0 ? bestMatch : undefined;
}

function isIgnorableMentionCandidate(value: string): boolean {
  return getLookupTokens(value).length === 0;
}

function protectExistingMentionSpans(value: string): {
  protectedValue: string;
  protectedSpans: string[];
} {
  const protectedSpans: string[] = [];
  const protectedValue = value.replace(MENTION_SPAN_PATTERN, (span) => {
    const token = `%%MENTION_SPAN_${protectedSpans.length}%%`;
    protectedSpans.push(span);
    return token;
  });

  return { protectedValue, protectedSpans };
}

function restoreExistingMentionSpans(
  value: string,
  protectedSpans: string[],
): string {
  return protectedSpans.reduce(
    (result, span, index) => result.replace(`%%MENTION_SPAN_${index}%%`, span),
    value,
  );
}

function isUsernameBoundary(value: string | undefined): boolean {
  return !value || /[\s.,;:!?()[\]{}<>"'`]/.test(value);
}

function toCommentPreview(value: string): string {
  const preview = value.replace(/\s+/g, ' ').trim();
  return preview.length > 180 ? `${preview.slice(0, 180)}...` : preview;
}

function logUnmatchedMention(
  comment: CandidateCommentRow,
  mentionType: 'email' | 'username',
  mention: string,
): void {
  console.info(
    JSON.stringify({
      event: 'unmatched_mention',
      mentionType,
      mention,
      commentId: comment.id,
      comment: toCommentPreview(comment.comment),
    }),
  );
}

function hasRichMention(value: string): boolean {
  return RICH_MENTION_PATTERN.test(value);
}

function replaceUsernameMentions(
  value: string,
  usersByUsername: UserMentionMatch[],
  users: UserMentionMatch[],
  counters: MigrationCounters,
  comment: CandidateCommentRow,
): string {
  let output = '';
  let index = 0;

  while (index < value.length) {
    if (value[index] !== '@') {
      output += value[index];
      index += 1;
      continue;
    }

    const remaining = value.slice(index + 1);
    const matchedUser = usersByUsername.find((user) => {
      if (!user.username) {
        return false;
      }

      const candidate = remaining.slice(0, user.username.length);
      return (
        normalizeLookupValue(candidate) === normalizeLookupValue(user.username) &&
        isUsernameBoundary(remaining[user.username.length])
      );
    });

    if (matchedUser?.username) {
      output += buildMentionHtml(matchedUser);
      index += matchedUser.username.length + 1;
      counters.matchedUsernameMentions += 1;
      continue;
    }

    const unmatched = remaining.match(/^[^@\s<]+(?:\s+[^@\s<]+)?/)?.[0];
    if (unmatched) {
      if (isIgnorableMentionCandidate(unmatched)) {
        output += value[index];
        index += 1;
        continue;
      }

      const partialMatchedUser = findPartialUserMatch(unmatched, users);
      if (partialMatchedUser) {
        output += buildMentionHtml(partialMatchedUser);
        index += unmatched.length + 1;
        counters.matchedUsernameMentions += 1;
        continue;
      }

      counters.unmatchedUsernameMentions += 1;
      logUnmatchedMention(comment, 'username', unmatched);
    }

    output += value[index];
    index += 1;
  }

  return output;
}

function replaceTextMentions(
  value: string,
  usersByEmail: Map<string, UserMentionMatch>,
  usersByUsername: UserMentionMatch[],
  users: UserMentionMatch[],
  counters: MigrationCounters,
  comment: CandidateCommentRow,
): string {
  const generatedEmailMentionSpans: string[] = [];
  const withEmailMentions = value.replace(
    EMAIL_MENTION_PATTERN,
    (rawMention: string, email: string) => {
      const user =
        usersByEmail.get(normalizeLookupValue(email)) ??
        findPartialUserMatch(email, users);
      if (!user) {
        counters.unmatchedEmailMentions += 1;
        logUnmatchedMention(comment, 'email', email);
        return rawMention;
      }

      counters.matchedEmailMentions += 1;
      const token = `%%GENERATED_EMAIL_MENTION_${generatedEmailMentionSpans.length}%%`;
      generatedEmailMentionSpans.push(buildMentionHtml(user));
      return token;
    },
  );

  const withUsernameMentions = withEmailMentions
    .split(HTML_TAG_PATTERN)
    .map((part) =>
      part.startsWith('<') && part.endsWith('>')
        ? part
        : replaceUsernameMentions(
            part,
            usersByUsername,
            users,
            counters,
            comment,
          ),
    )
    .join('');

  return generatedEmailMentionSpans.reduce(
    (result, span, index) =>
      result.replace(`%%GENERATED_EMAIL_MENTION_${index}%%`, span),
    withUsernameMentions,
  );
}

function replaceMentionsInHtml(
  value: string,
  usersByEmail: Map<string, UserMentionMatch>,
  usersByUsername: UserMentionMatch[],
  users: UserMentionMatch[],
  counters: MigrationCounters,
  comment: CandidateCommentRow,
): string {
  const { protectedValue, protectedSpans } = protectExistingMentionSpans(value);
  const replaced = protectedValue
    .split(HTML_TAG_PATTERN)
    .map((part) =>
      part.startsWith('<') && part.endsWith('>')
        ? part
        : replaceTextMentions(
            part,
            usersByEmail,
            usersByUsername,
            users,
            counters,
            comment,
          ),
    )
    .join('');

  return restoreExistingMentionSpans(replaced, protectedSpans);
}

function convertPlainTextToHtml(value: string): string {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join('');
}

function replaceMentionsInComment(
  comment: CandidateCommentRow,
  usersByEmail: Map<string, UserMentionMatch>,
  usersByUsername: UserMentionMatch[],
  users: UserMentionMatch[],
  counters: MigrationCounters,
): string {
  const html = looksLikeHtml(comment.comment)
    ? comment.comment
    : convertPlainTextToHtml(comment.comment);

  return replaceMentionsInHtml(
    html,
    usersByEmail,
    usersByUsername,
    users,
    counters,
    comment,
  );
}

async function loadUsers(
  dataSource: DataSource,
): Promise<{
  usersByEmail: Map<string, UserMentionMatch>;
  usersByUsername: UserMentionMatch[];
  users: UserMentionMatch[];
}> {
  const rows = (await dataSource.query(`
    SELECT "id", "work_email", "username", "first_name", "last_name"
    FROM "${USER_TABLE_NAME}"
  `)) as Array<{
    id: string;
    work_email: string;
    username: string | null;
    first_name: string;
    last_name: string;
  }>;

  const users = rows.map((row) => ({
    id: row.id,
    label: `${row.first_name} ${row.last_name}`.trim(),
    workEmail: row.work_email,
    username: row.username,
    lookupTokens: buildUserLookupTokens(row.username, row.work_email),
  }));

  const usersByEmail = new Map(
    users.map((user) => [normalizeLookupValue(user.workEmail), user]),
  );
  const usersByUsername = users
    .filter((user) => Boolean(user.username?.trim()))
    .sort((left, right) => (right.username?.length ?? 0) - (left.username?.length ?? 0));

  return { usersByEmail, usersByUsername, users };
}

async function loadCommentsBatch(
  dataSource: DataSource,
  lastSeenId: string | null,
  config: MigrationConfig,
): Promise<CandidateCommentRow[]> {
  const params: unknown[] = [];
  const filters = ['"comment" LIKE \'%@%\''];

  if (lastSeenId) {
    params.push(lastSeenId);
    filters.push(`"id" > $${params.length}`);
  }

  if (config.onlyActiveComments) {
    filters.push('"deleted_at" IS NULL');
  }

  params.push(config.batchSize);

  return (await dataSource.query(
    `
      SELECT "id", "comment"
      FROM "${COMMENT_TABLE_NAME}"
      WHERE ${filters.join(' AND ')}
      ORDER BY "id" ASC
      LIMIT $${params.length}
    `,
    params,
  )) as CandidateCommentRow[];
}

async function updateComments(
  dataSource: DataSource,
  comments: CandidateCommentRow[],
): Promise<void> {
  for (const comment of comments) {
    await dataSource.query(
      `
        UPDATE "${COMMENT_TABLE_NAME}"
        SET "comment" = $1,
            "updated_at" = NOW()
        WHERE "id" = $2
      `,
      [comment.comment, comment.id],
    );
  }
}

function printSummary(counters: MigrationCounters, dryRun: boolean): void {
  console.info('');
  console.info('Candidate comment mention migration summary');
  console.info('===========================================');
  console.info(JSON.stringify({ dryRun, ...counters }, null, 2));
}

async function migrateCandidateCommentMentions(): Promise<void> {
  bootstrapEnvironment();

  const config = buildConfig();
  const dataSource = getPostgresDataSource();
  const counters: MigrationCounters = {
    scannedComments: 0,
    updatedComments: 0,
    skippedRichMentionComments: 0,
    unchangedComments: 0,
    matchedEmailMentions: 0,
    matchedUsernameMentions: 0,
    unmatchedEmailMentions: 0,
    unmatchedUsernameMentions: 0,
  };

  try {
    await dataSource.initialize();
    const { usersByEmail, usersByUsername, users } = await loadUsers(dataSource);
    let lastSeenId: string | null = null;

    while (true) {
      const comments = await loadCommentsBatch(dataSource, lastSeenId, config);
      if (!comments.length) {
        break;
      }

      const changedComments: CandidateCommentRow[] = [];

      for (const comment of comments) {
        counters.scannedComments += 1;
        lastSeenId = comment.id;

        if (hasRichMention(comment.comment)) {
          counters.skippedRichMentionComments += 1;
          continue;
        }

        const replacedComment = replaceMentionsInComment(
          comment,
          usersByEmail,
          usersByUsername,
          users,
          counters,
        );

        if (replacedComment === comment.comment) {
          counters.unchangedComments += 1;
          continue;
        }

        changedComments.push({
          id: comment.id,
          comment: replacedComment,
        });
      }

      counters.updatedComments += changedComments.length;

      if (!config.dryRun && changedComments.length) {
        await updateComments(dataSource, changedComments);
      }
    }

    printSummary(counters, config.dryRun);
  } finally {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
  }
}

void migrateCandidateCommentMentions().catch((error: unknown) => {
  console.error(error instanceof Error ? error.stack ?? error.message : String(error));
  process.exitCode = 1;
});

// Apply updates:
// npm run migrate:candidate-comment-mentions:jobportal
//
// Dry-run:
// CANDIDATE_COMMENT_MENTIONS_DRY_RUN=true npm run migrate:candidate-comment-mentions:jobportal
