import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ApiCommonErrorResponses } from '../../../common/decorators/api-error-responses.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { ResponseMessage } from '../../../common/decorators/response-message.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { NotificationPermissions } from '../../../common/permissions/notification.permissions';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../../auth/strategies/jwt.strategy';
import { CreateNotificationTemplateDto } from '../dto/create-notification-template.dto';
import { ListNotificationTemplatesQueryDto } from '../dto/list-notification-templates-query.dto';
import { NotificationTemplateResponseDto } from '../dto/notification-template-response.dto';
import { PaginatedNotificationTemplateResponseDto } from '../dto/paginated-notification-template-response.dto';
import { UpdateNotificationTemplateDto } from '../dto/update-notification-template.dto';
import { NotificationTemplateService } from '../services/notification-template.service';

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@ApiTags('notification-templates')
@ApiBearerAuth()
@ApiCommonErrorResponses()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('notification-templates')
export class NotificationTemplateController {
  constructor(
    private readonly notificationTemplateService: NotificationTemplateService,
  ) {}

  @Post()
  @RequirePermissions(NotificationPermissions.TEMPLATE_CREATE)
  @ResponseMessage('Notification template created successfully')
  @ApiCreatedResponse({ type: NotificationTemplateResponseDto })
  async create(
    @Body() dto: CreateNotificationTemplateDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<NotificationTemplateResponseDto> {
    return this.notificationTemplateService.create(dto, request.user);
  }

  @Get()
  @RequirePermissions(NotificationPermissions.TEMPLATE_READ)
  @ResponseMessage('Notification templates fetched successfully')
  @ApiOkResponse({ type: PaginatedNotificationTemplateResponseDto })
  async findAll(
    @Query() query: ListNotificationTemplatesQueryDto,
  ): Promise<PaginatedNotificationTemplateResponseDto> {
    return this.notificationTemplateService.findAll(query);
  }

  @Get(':id')
  @RequirePermissions(NotificationPermissions.TEMPLATE_READ)
  @ResponseMessage('Notification template fetched successfully')
  @ApiOkResponse({ type: NotificationTemplateResponseDto })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<NotificationTemplateResponseDto> {
    return this.notificationTemplateService.findById(id);
  }

  @Patch(':id')
  @RequirePermissions(NotificationPermissions.TEMPLATE_UPDATE)
  @ResponseMessage('Notification template updated successfully')
  @ApiOkResponse({ type: NotificationTemplateResponseDto })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateNotificationTemplateDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<NotificationTemplateResponseDto> {
    return this.notificationTemplateService.update(id, dto, request.user);
  }

  @Delete(':id')
  @RequirePermissions(NotificationPermissions.TEMPLATE_DELETE)
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Notification template deleted successfully')
  @ApiOkResponse({
    schema: {
      example: {
        message: 'Notification template deleted successfully',
        data: {},
      },
    },
  })
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    await this.notificationTemplateService.delete(id, request.user);
  }
}
