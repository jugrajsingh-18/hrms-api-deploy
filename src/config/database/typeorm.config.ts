import { join } from 'path';
import { DataSourceOptions } from 'typeorm';
import { AuditLogEntity } from '../../modules/audit-log/infrastructure/entities/audit-log.entity';
import { UserSessionEntity } from '../../modules/auth/infrastructure/entities/user-session.entity';
import { CandidateAssignmentEntity } from '../../modules/job-portal/candidates/infrastructure/entities/candidate-assignment.entity';
import { CandidateEntity } from '../../modules/job-portal/candidates/infrastructure/entities/candidate.entity';
import { CandidateSecureAccessEntity } from '../../modules/job-portal/candidates/infrastructure/entities/candidate-secure-access.entity';
import { JobOpeningEntity } from '../../modules/job-portal/job-openings/infrastructure/entities/job-opening.entity';
import { RoleEntity } from '../../modules/role/infrastructure/entities/role.entity';
import { RoleUserPermissionEntity } from '../../modules/role/infrastructure/entities/role-user-permission.entity';
import { UserEntity } from '../../modules/user/infrastructure/entities/user.entity';

export type DatabaseConfigValueReader = (
  key: string,
  fallback: string,
) => string;

export function createDatabaseOptions(
  getValue: DatabaseConfigValueReader,
): DataSourceOptions {
  const fileExtension = __filename.endsWith('.js') ? 'js' : 'ts';

  return {
    type: 'postgres',
    host: getValue('DB_HOST', 'localhost'),
    port: Number(getValue('DB_PORT', '5433')),
    username: getValue('DB_USERNAME', 'postgres'),
    password: getValue('DB_PASSWORD', 'postgres'),
    database: getValue('DB_DATABASE', 'hrms'),
    entities: [
      UserEntity,
      RoleEntity,
      RoleUserPermissionEntity,
      AuditLogEntity,
      UserSessionEntity,
      JobOpeningEntity,
      CandidateEntity,
      CandidateAssignmentEntity,
      CandidateSecureAccessEntity,
      join(__dirname, `../../**/*.entity.${fileExtension}`),
    ],
    migrations: [
      join(__dirname, `../../database/migrations/*.${fileExtension}`),
    ],
    synchronize: false,
  };
}
