import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';
import { getEnvFilePath } from './src/config/env/env-file-path';
import { createDatabaseOptions } from './src/config/database/typeorm.config';
 
loadEnv({ path: getEnvFilePath() });
 
export default new DataSource(
  createDatabaseOptions((key, fallback) => process.env[key] ?? fallback),
);
 
 
 