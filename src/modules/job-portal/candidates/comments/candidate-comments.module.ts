import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogModule } from '../../../audit-log/audit-log.module';
import { AuthModule } from '../../../auth/auth.module';
import { RoleModule } from '../../../role/role.module';
import { UserModule } from '../../../user/user.module';
import { BoardEntity } from '../../boards/infrastructure/entities/board.entity';
import { CandidateHistoryModule } from '../history/candidate-history.module';
import { CandidateAssignmentEntity } from '../infrastructure/entities/candidate-assignment.entity';
import { CandidateEntity } from '../infrastructure/entities/candidate.entity';
import { CandidateSecureAccessEntity } from '../infrastructure/entities/candidate-secure-access.entity';
import { CandidateRepository } from '../infrastructure/repositories/candidate.repository';
import { CandidateCommentsController } from './controllers/candidate-comments.controller';
import { CandidateCommentEntity } from './infrastructure/entities/candidate-comment.entity';
import { CandidateCommentRepository } from './infrastructure/repositories/candidate-comment.repository';
import { CandidateCommentsService } from './services/candidate-comments.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CandidateEntity,
      CandidateAssignmentEntity,
      CandidateSecureAccessEntity,
      CandidateCommentEntity,
      BoardEntity,
    ]),
    AuditLogModule,
    AuthModule,
    RoleModule,
    UserModule,
    CandidateHistoryModule,
  ],
  controllers: [CandidateCommentsController],
  providers: [
    CandidateCommentsService,
    CandidateCommentRepository,
    CandidateRepository,
  ],
  exports: [CandidateCommentRepository],
})
export class CandidateCommentsModule {}
