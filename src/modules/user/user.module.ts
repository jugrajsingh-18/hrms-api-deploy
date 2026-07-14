import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { RoleModule } from '../role/role.module';
import { UserController } from './controllers/user.controller';
import { UserEntity } from './infrastructure/entities/user.entity';
import { UserRepository } from './infrastructure/repositories/user.repository';
import { SuperAdminSeederService } from './services/super-admin-seeder.service';
import { UserService } from './services/user.service';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity]), AuditLogModule, RoleModule],
  controllers: [UserController],
  providers: [UserService, UserRepository, SuperAdminSeederService],
  exports: [UserService, UserRepository],
})
export class UserModule {}
