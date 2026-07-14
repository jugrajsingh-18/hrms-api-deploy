import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { throwAppError } from '../../../common/errors/app-error';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { UserDomain } from '../domain/user.domain';
import { UserRepository } from '../infrastructure/repositories/user.repository';
import { UserMapper } from '../mapper/user.mapper';

@Injectable()
export class SuperAdminSeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SuperAdminSeederService.name);

  constructor(
    private readonly userRepository: UserRepository,
    private readonly configService: ConfigService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const usersTableExists = await this.userRepository.usersTableExists();
    if (!usersTableExists) {
      this.logger.error(
        'Cannot seed super admin because the users table does not exist. Run migrations before starting the API.',
      );
      throwAppError(
        ErrorCode.SUPER_ADMIN_SEED_USERS_TABLE_MISSING,
        'Cannot seed super admin because the users table does not exist. Run npm run migration:run before starting the API.',
      );
    }

    const existingSuperAdmin = await this.userRepository.findSuperAdmin();
    if (existingSuperAdmin) {
      return;
    }

    const existingJay = await this.userRepository.findByWorkEmail(
      'jay.thakkar@blobstation.com',
    );
    const employeeCodeOwner = await this.userRepository.findByEmployeeCode(
      'employeecode000',
    );

    if (employeeCodeOwner && employeeCodeOwner.id !== existingJay?.id) {
      throwAppError(
        ErrorCode.SUPER_ADMIN_SEED_EMPLOYEE_CODE_CONFLICT,
        'Cannot seed super admin because employee code employeecode000 is already used',
        { employeeCode: 'employeecode000' },
      );
    }

    if (existingJay) {
      await this.userRepository.update(existingJay.id, {
        firstName: 'Jay',
        lastName: 'Thakkar',
        employeeCode: existingJay.employeeCode ?? 'employeecode000',
        employmentStatus: existingJay.employmentStatus ?? 'active',
        employmentType: existingJay.employmentType ?? 'full_time',
        isSuperAdmin: true,
        sourceOfHire: existingJay.sourceOfHire ?? 'founder',
        workExperience: existingJay.workExperience ?? { designation: 'CEO' },
      });
      this.logger.log('Promoted Jay Thakkar as seeded super admin');
      return;
    }

    const password = this.configService.get<string>(
      'SUPER_ADMIN_PASSWORD',
      'Jay@12345',
    );
    const passwordHash = await bcrypt.hash(password, 12);
    const superAdmin = new UserDomain({
      username: 'jay.thakkar',
      workEmail: 'jay.thakkar@blobstation.com',
      employeeCode: 'employeecode000',
      firstName: 'Jay',
      lastName: 'Thakkar',
      passwordHash,
      isSuperAdmin: true,
      sourceOfHire: 'founder',
      employmentType: 'full_time',
      employmentStatus: 'active',
      workExperience: { designation: 'CEO' },
    });

    await this.userRepository.create(UserMapper.toEntity(superAdmin));
    this.logger.log('Seeded Jay Thakkar as super admin');
  }
}
