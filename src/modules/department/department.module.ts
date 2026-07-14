import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { RoleModule } from '../role/role.module';
import { UserModule } from '../user/user.module';
import { DepartmentController } from './controllers/department.controller';
import { DepartmentEntity } from './infrastructure/entities/department.entity';
import { DepartmentRepository } from './infrastructure/repositories/department.repository';
import { DepartmentService } from './services/department.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([DepartmentEntity]),
    AuditLogModule,
    RoleModule,
    UserModule,
  ],
  controllers: [DepartmentController],
  providers: [DepartmentService, DepartmentRepository],
  exports: [DepartmentService],
})
export class DepartmentModule {}
