import fs from 'fs';
import path from 'path';

const ENV_FILE_BY_NODE_ENV: Record<string, string[]> = {
  dev: ['.env.dev', '.env'],
  development: ['.env.dev', '.env'],
  local: ['.env.local', '.env'],
  prod: ['.env.prod', '.env'],
  production: ['.env.prod', '.env'],
};

export const getEnvFilePath = (nodeEnv = process.env.NODE_ENV): string => {
  const normalizedNodeEnv = nodeEnv?.trim().toLowerCase() || 'dev';
  const envFileNames = [
    ...(ENV_FILE_BY_NODE_ENV[normalizedNodeEnv] ?? [
      `.env.${normalizedNodeEnv}`,
      '.env',
    ]),
  ];
  const resolvedEnvFilePath = envFileNames
    .map((envFileName) => path.resolve(process.cwd(), envFileName))
    .find((envFilePath) => fs.existsSync(envFilePath));

  return resolvedEnvFilePath ?? path.resolve(process.cwd(), '.env');
};
