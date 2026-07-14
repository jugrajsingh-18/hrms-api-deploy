import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogModule } from '../../audit-log/audit-log.module';
import { AuthModule } from '../../auth/auth.module';
import { NotificationModule } from '../../notification/notification.module';
import { RoleModule } from '../../role/role.module';
import { UserModule } from '../../user/user.module';
import { BoardAssigneeEntity } from '../boards/assignees/infrastructure/entities/board-assignee.entity';
import { BoardEntity } from '../boards/infrastructure/entities/board.entity';
import { BoardRepository } from '../boards/infrastructure/repositories/board.repository';
import { JobOpeningsModule } from '../job-openings/job-openings.module';
import { CandidateCommentsModule } from './comments/candidate-comments.module';
import { CandidateController } from './controllers/candidate.controller';
import { CandidateHistoryModule } from './history/candidate-history.module';
import { CandidateAssignmentEntity } from './infrastructure/entities/candidate-assignment.entity';
import { CandidateEntity } from './infrastructure/entities/candidate.entity';
import { CandidateSecureAccessEntity } from './infrastructure/entities/candidate-secure-access.entity';
import { CandidateRepository } from './infrastructure/repositories/candidate.repository';
import { CandidateService } from './services/candidate.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CandidateEntity,
      CandidateAssignmentEntity,
      CandidateSecureAccessEntity,
      BoardEntity,
      BoardAssigneeEntity,
    ]),
    AuditLogModule,
    AuthModule,
    NotificationModule,
    RoleModule,
    UserModule,
    JobOpeningsModule,
    CandidateCommentsModule,
    CandidateHistoryModule,
  ],
  controllers: [CandidateController],
  providers: [CandidateService, CandidateRepository, BoardRepository],
})
export class JobPortalCandidatesModule {}
