import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogModule } from '../../../audit-log/audit-log.module';
import { AuthModule } from '../../../auth/auth.module';
import { RoleModule } from '../../../role/role.module';
import { UserModule } from '../../../user/user.module';
import { BoardEntity } from '../../boards/infrastructure/entities/board.entity';
import { JobOpeningsModule } from '../../job-openings/job-openings.module';
import { CandidateAssignmentEntity } from '../infrastructure/entities/candidate-assignment.entity';
import { CandidateEntity } from '../infrastructure/entities/candidate.entity';
import { CandidateSecureAccessEntity } from '../infrastructure/entities/candidate-secure-access.entity';
import { CandidateRepository } from '../infrastructure/repositories/candidate.repository';
import { CandidateHistoryController } from './controllers/candidate-history.controller';
import { CandidateHistoryEntity } from './infrastructure/entities/candidate-history.entity';
import { CandidateHistoryRepository } from './infrastructure/repositories/candidate-history.repository';
import { CandidateHistoryService } from './services/candidate-history.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CandidateEntity,
      CandidateAssignmentEntity,
      CandidateSecureAccessEntity,
      CandidateHistoryEntity,
      BoardEntity,
    ]),
    AuditLogModule,
    AuthModule,
    RoleModule,
    UserModule,
    JobOpeningsModule,
  ],
  controllers: [CandidateHistoryController],
  providers: [
    CandidateHistoryService,
    CandidateHistoryRepository,
    CandidateRepository,
  ],
  exports: [CandidateHistoryService, CandidateHistoryRepository],
})
export class CandidateHistoryModule {}
