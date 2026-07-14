import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ApiCommonErrorResponses } from '../../../common/decorators/api-error-responses.decorator';
import { ResponseMessage } from '../../../common/decorators/response-message.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../../auth/strategies/jwt.strategy';
import { ListNotificationsQueryDto } from '../dto/list-notifications-query.dto';
import { NotificationListResponseDto } from '../dto/notification-list-response.dto';
import { NotificationMarkAllReadResponseDto } from '../dto/notification-mark-all-read-response.dto';
import { NotificationMarkResponseDto } from '../dto/notification-mark-response.dto';
import { NotificationService } from '../services/notification.service';

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@ApiTags('notifications')
@ApiBearerAuth()
@ApiCommonErrorResponses()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get('user/:userId')
  @ResponseMessage('Notifications fetched successfully')
  @ApiParam({
    name: 'userId',
    type: String,
    format: 'uuid',
    example: '3cbc0e4e-8072-4096-a015-59125e976400',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({ name: 'isRead', required: false, type: Boolean, example: false })
  @ApiQuery({
    name: 'type',
    required: false,
    type: String,
    example: 'JOB_PORTAL_CANDIDATE_ASSIGNED',
  })
  @ApiQuery({
    name: 'fromDate',
    required: false,
    type: String,
    example: '2026-06-09T00:00:00.000Z',
  })
  @ApiQuery({
    name: 'toDate',
    required: false,
    type: String,
    example: '2026-07-09T23:59:59.999Z',
  })
  @ApiOkResponse({ type: NotificationListResponseDto })
  async findByUserId(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Query() query: ListNotificationsQueryDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<NotificationListResponseDto> {
    return this.notificationService.findByUserId(
      userId,
      query,
      request.user,
    );
  }

  @Patch(':id/read')
  @ResponseMessage('Notification marked as read successfully')
  @ApiOkResponse({ type: NotificationMarkResponseDto })
  async markRead(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<NotificationMarkResponseDto> {
    return this.notificationService.markRead(id, request.user);
  }

  @Patch(':id/unread')
  @ResponseMessage('Notification marked as unread successfully')
  @ApiOkResponse({ type: NotificationMarkResponseDto })
  async markUnread(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<NotificationMarkResponseDto> {
    return this.notificationService.markUnread(id, request.user);
  }

  @Patch(':userId/all/read')
  @ResponseMessage('All notifications marked as read successfully')
  @ApiOkResponse({ type: NotificationMarkAllReadResponseDto })
  async markAllRead(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<NotificationMarkAllReadResponseDto> {
    return this.notificationService.markAllRead(userId, request.user);
  }
}
