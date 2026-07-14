type Environment = Record<string, string | undefined>;

type ValidatedEnvironment = {
  CORS_ORIGINS: string;
  DB_DATABASE: string;
  DB_HOST: string;
  DB_PASSWORD: string;
  DB_PORT: string;
  DB_SYNCHRONIZE: 'false';
  DB_USERNAME: string;
  JWT_EXPIRES_IN: string;
  JWT_SECRET: string;
  LEAVE_ALLOCATION_BATCH_SIZE: string;
  LEAVE_ALLOCATION_CRON: string;
  LEAVE_ALLOCATION_JOB_ENABLED: string;
  EXPERIENCE_SLAB_BATCH_SIZE: string;
  EXPERIENCE_SLAB_CRON: string;
  EXPERIENCE_SLAB_JOB_ENABLED: string;
  LOKI_HOST?: string;
  NODE_ENV: string;
  NOTIFICATION_JOBS_ENABLED?: string;
  EVENT_QUEUE_BATCH_SIZE?: string;
  EVENT_QUEUE_MAX_RETRY?: string;
  EVENT_QUEUE_PROCESSOR_INTERVAL_MS?: string;
  HRMS_WEB_APP_URL?: string;
  NOTIFICATION_QUEUE_BATCH_SIZE?: string;
  NOTIFICATION_QUEUE_MAX_RETRY?: string;
  NOTIFICATION_QUEUE_PROCESSOR_INTERVAL_MS?: string;
  PORT: string;
  SUPER_ADMIN_PASSWORD: string;
  TEAMS_NOTIFICATION_URL?: string;
};

const REQUIRED_KEYS = [
  'CORS_ORIGINS',
  'PORT',
  'DB_HOST',
  'DB_PORT',
  'DB_USERNAME',
  'DB_PASSWORD',
  'DB_DATABASE',
  'DB_SYNCHRONIZE',
  'JWT_SECRET',
  'JWT_EXPIRES_IN',
  'SUPER_ADMIN_PASSWORD',
] as const;

export function validateEnvironment(config: Environment): ValidatedEnvironment {
  const missingKeys = REQUIRED_KEYS.filter((key) => !config[key]);

  if (missingKeys.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missingKeys.join(', ')}`,
    );
  }

  validateNumber('PORT', config.PORT);
  validateNumber('DB_PORT', config.DB_PORT);

  if (config.DB_SYNCHRONIZE !== 'false') {
    throw new Error('DB_SYNCHRONIZE must be false; use migrations instead');
  }

  if (config.NODE_ENV === 'production' && config.JWT_SECRET === 'change-me') {
    throw new Error('JWT_SECRET must be changed in production');
  }

  const batchSize = config.LEAVE_ALLOCATION_BATCH_SIZE ?? '100';
  validateNumber('LEAVE_ALLOCATION_BATCH_SIZE', batchSize);

  const jobEnabled = config.LEAVE_ALLOCATION_JOB_ENABLED ?? 'true';
  if (!['true', 'false'].includes(jobEnabled.toLowerCase())) {
    throw new Error('LEAVE_ALLOCATION_JOB_ENABLED must be true or false');
  }

  const experienceSlabBatchSize = config.EXPERIENCE_SLAB_BATCH_SIZE ?? '100';
  validateNumber('EXPERIENCE_SLAB_BATCH_SIZE', experienceSlabBatchSize);

  const experienceSlabJobEnabled = config.EXPERIENCE_SLAB_JOB_ENABLED ?? 'true';
  if (!['true', 'false'].includes(experienceSlabJobEnabled.toLowerCase())) {
    throw new Error('EXPERIENCE_SLAB_JOB_ENABLED must be true or false');
  }

  return {
    CORS_ORIGINS: getRequired(config, 'CORS_ORIGINS'),
    DB_DATABASE: getRequired(config, 'DB_DATABASE'),
    DB_HOST: getRequired(config, 'DB_HOST'),
    DB_PASSWORD: getRequired(config, 'DB_PASSWORD'),
    DB_PORT: getRequired(config, 'DB_PORT'),
    DB_SYNCHRONIZE: 'false',
    DB_USERNAME: getRequired(config, 'DB_USERNAME'),
    JWT_EXPIRES_IN: getRequired(config, 'JWT_EXPIRES_IN'),
    JWT_SECRET: getRequired(config, 'JWT_SECRET'),
    LEAVE_ALLOCATION_BATCH_SIZE: batchSize,
    LEAVE_ALLOCATION_CRON: config.LEAVE_ALLOCATION_CRON ?? '0 17 31 12 *',
    LEAVE_ALLOCATION_JOB_ENABLED: jobEnabled,
    EXPERIENCE_SLAB_BATCH_SIZE: experienceSlabBatchSize,
    EXPERIENCE_SLAB_CRON: config.EXPERIENCE_SLAB_CRON ?? '0 1 * * *',
    EXPERIENCE_SLAB_JOB_ENABLED: experienceSlabJobEnabled,
    EVENT_QUEUE_BATCH_SIZE: config.EVENT_QUEUE_BATCH_SIZE,
    EVENT_QUEUE_MAX_RETRY: config.EVENT_QUEUE_MAX_RETRY,
    EVENT_QUEUE_PROCESSOR_INTERVAL_MS: config.EVENT_QUEUE_PROCESSOR_INTERVAL_MS,
    HRMS_WEB_APP_URL: config.HRMS_WEB_APP_URL,
    LOKI_HOST: config.LOKI_HOST,
    NODE_ENV: config.NODE_ENV ?? 'development',
    NOTIFICATION_JOBS_ENABLED: config.NOTIFICATION_JOBS_ENABLED,
    NOTIFICATION_QUEUE_BATCH_SIZE: config.NOTIFICATION_QUEUE_BATCH_SIZE,
    NOTIFICATION_QUEUE_MAX_RETRY: config.NOTIFICATION_QUEUE_MAX_RETRY,
    NOTIFICATION_QUEUE_PROCESSOR_INTERVAL_MS:
      config.NOTIFICATION_QUEUE_PROCESSOR_INTERVAL_MS,
    PORT: getRequired(config, 'PORT'),
    SUPER_ADMIN_PASSWORD: getRequired(config, 'SUPER_ADMIN_PASSWORD'),
    TEAMS_NOTIFICATION_URL: config.TEAMS_NOTIFICATION_URL,
  };
}

function getRequired(
  config: Environment,
  key: (typeof REQUIRED_KEYS)[number],
): string {
  return config[key] ?? '';
}

function validateNumber(key: string, value: string | undefined): void {
  const numberValue = Number(value);
  if (!Number.isInteger(numberValue) || numberValue <= 0) {
    throw new Error(`${key} must be a positive integer`);
  }
}
