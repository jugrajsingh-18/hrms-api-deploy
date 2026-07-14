import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { RoleModule } from '../role/role.module';
import { NotificationModule } from '../notification/notification.module';
import { UserModule } from '../user/user.module';
import { BoardAssigneeEntity } from './boards/assignees/infrastructure/entities/board-assignee.entity';
import { BoardAssigneeRepository } from './boards/assignees/infrastructure/repositories/board-assignee.repository';
import { BoardAssigneeService } from './boards/assignees/services/board-assignee.service';
import { BoardController } from './boards/controllers/board.controller';
import { BoardEntity } from './boards/infrastructure/entities/board.entity';
import { BoardRepository } from './boards/infrastructure/repositories/board.repository';
import { BoardService } from './boards/services/board.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([BoardEntity, BoardAssigneeEntity]),
    AuditLogModule,
    RoleModule,
    NotificationModule,
    UserModule,
  ],
  controllers: [BoardController],
  providers: [
    BoardService,
    BoardRepository,
    BoardAssigneeService,
    BoardAssigneeRepository,
  ],
})
export class JobPortalModule {}
