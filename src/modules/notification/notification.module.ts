import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { RoleModule } from '../role/role.module';
import { UserModule } from '../user/user.module';
import { NotificationController } from './controllers/notification.controller';
import { NotificationTemplateController } from './controllers/notification-template.controller';
import { EventQueueEntity } from './infrastructure/entities/event-queue.entity';
import { NotificationQueueEntity } from './infrastructure/entities/notification-queue.entity';
import { NotificationTemplateEntity } from './infrastructure/entities/notification-template.entity';
import { EventQueueRepository } from './infrastructure/repositories/event-queue.repository';
import { NotificationQueueRepository } from './infrastructure/repositories/notification-queue.repository';
import { NotificationTemplateRepository } from './infrastructure/repositories/notification-template.repository';
import { BoardAssigneeAddedNotificationService } from './services/board-assignee-added-notification.service';
import { CandidateAssignedNotificationService } from './services/candidate-assigned-notification.service';
import { CandidateStageUpdatedNotificationService } from './services/candidate-stage-updated-notification.service';
import { CommentMentionedNotificationService } from './services/comment-mentioned-notification.service';
import { EventQueueProcessorService } from './services/event-queue-processor.service';
import { LeaveBalanceUpdatedNotificationService } from './services/leave-balance-updated-notification.service';
import { MicrosoftTeamsNotificationService } from './services/microsoft-teams-notification.service';
import { NotificationEventService } from './services/notification-event.service';
import { NotificationJobRunnerService } from './services/notification-job-runner.service';
import { NotificationQueueProcessorService } from './services/notification-queue-processor.service';
import { NotificationService } from './services/notification.service';
import { NotificationTemplateService } from './services/notification-template.service';
import { SecureAccessGrantedNotificationService } from './services/secure-access-granted-notification.service';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([
      EventQueueEntity,
      NotificationQueueEntity,
      NotificationTemplateEntity,
    ]),
    AuditLogModule,
    RoleModule,
    UserModule,
  ],
  controllers: [NotificationTemplateController, NotificationController],
  providers: [
    EventQueueRepository,
    NotificationQueueRepository,
    NotificationTemplateRepository,
    NotificationService,
    NotificationTemplateService,
    NotificationEventService,
    CandidateAssignedNotificationService,
    CommentMentionedNotificationService,
    SecureAccessGrantedNotificationService,
    CandidateStageUpdatedNotificationService,
    BoardAssigneeAddedNotificationService,
    LeaveBalanceUpdatedNotificationService,
    EventQueueProcessorService,
    NotificationQueueProcessorService,
    MicrosoftTeamsNotificationService,
    NotificationJobRunnerService,
  ],
  exports: [NotificationEventService],
})
export class NotificationModule {}
