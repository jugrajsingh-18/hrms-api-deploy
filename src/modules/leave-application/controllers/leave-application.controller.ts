import {
  Body,
  Controller,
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
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ApiCommonErrorResponses } from '../../../common/decorators/api-error-responses.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { ResponseMessage } from '../../../common/decorators/response-message.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { LeaveManagementPermissions } from '../../../common/permissions/leave-management.permissions';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../../auth/strategies/jwt.strategy';
import { ApproveLeaveApplicationDto } from '../dto/approve-leave-application.dto';
import { CancelLeaveApplicationDto } from '../dto/cancel-leave-application.dto';
import { CreateLeaveApplicationDto } from '../dto/create-leave-application.dto';
import { ListLeaveApplicationsQueryDto } from '../dto/list-leave-applications-query.dto';
import { LeaveApplicationResponseDto } from '../dto/leave-application-response.dto';
import { RejectLeaveApplicationDto } from '../dto/reject-leave-application.dto';
import { UpdateLeaveApplicationDto } from '../dto/update-leave-application.dto';
import { LeaveApplicationService } from '../services/leave-application.service';
import { PaginatedResult } from '../../../common/dto/paginated-response.dto';

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@ApiTags('leave-applications')
@ApiBearerAuth()
@ApiCommonErrorResponses()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller()
export class LeaveApplicationController {
  constructor(private readonly service: LeaveApplicationService) {}

  @Post('leave-applications')
  @RequirePermissions(LeaveManagementPermissions.LEAVE_APPLICATION_CREATE)
  @ResponseMessage('Leave application submitted successfully')
  @ApiOperation({ summary: 'Create leave application' })
  @ApiCreatedResponse({ type: LeaveApplicationResponseDto })
  create(
    @Body() dto: CreateLeaveApplicationDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<LeaveApplicationResponseDto> {
    return this.service.create(dto, request.user);
  }

  @Get('leave-applications')
  @ResponseMessage('Leave applications fetched successfully')
  @ApiOperation({ summary: 'List leave applications' })
  @ApiOkResponse({ description: 'Paginated list of leave applications' })
  findAll(
    @Query() query: ListLeaveApplicationsQueryDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<
    PaginatedResult<LeaveApplicationResponseDto> & {
      statusCounts: Record<'pending' | 'approved' | 'rejected' | 'cancelled', number>;
    }
  > {
    return this.service.findAll(query, request.user);
  }

  @Get('leave-applications/:id')
  @ResponseMessage('Leave application fetched successfully')
  @ApiOperation({ summary: 'Get leave application by ID' })
  @ApiOkResponse({ type: LeaveApplicationResponseDto })
  findById(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<LeaveApplicationResponseDto> {
    return this.service.findById(id, request.user);
  }

  @Patch('leave-applications/:id')
  @RequirePermissions(LeaveManagementPermissions.LEAVE_APPLICATION_UPDATE)
  @ResponseMessage('Leave application updated successfully')
  @ApiOperation({
    summary: 'Update leave application',
    description:
      'Allows the application owner to update a pending leave application. Revalidates policy, balance, notice period, overlap, and documents.',
  })
  @ApiOkResponse({ type: LeaveApplicationResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLeaveApplicationDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<LeaveApplicationResponseDto> {
    return this.service.update(id, dto, request.user);
  }

  @Post('leave-applications/:id/cancel')
  @RequirePermissions(LeaveManagementPermissions.LEAVE_APPLICATION_CANCEL)
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Leave application cancelled successfully')
  @ApiOperation({
    summary: 'Cancel leave application',
    description:
      'Cancels a pending or eligible approved leave application. Restores leave balance when cancelling approved leave.',
  })
  @ApiOkResponse({ type: LeaveApplicationResponseDto })
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelLeaveApplicationDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<LeaveApplicationResponseDto> {
    return this.service.cancel(id, dto, request.user);
  }

  @Post('leave-applications/:id/approve')
  @RequirePermissions(LeaveManagementPermissions.LEAVE_APPLICATION_APPROVE)
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Leave application approved successfully')
  @ApiOperation({
    summary: 'Approve leave application',
    description:
      'Approves a pending leave application and deducts leave balance in a single transaction.',
  })
  @ApiOkResponse({ type: LeaveApplicationResponseDto })
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveLeaveApplicationDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<LeaveApplicationResponseDto> {
    return this.service.approve(id, dto, request.user);
  }

  @Post('leave-applications/:id/reject')
  @RequirePermissions(LeaveManagementPermissions.LEAVE_APPLICATION_APPROVE)
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Leave application rejected successfully')
  @ApiOperation({
    summary: 'Reject leave application',
    description:
      'Rejects a pending leave application without deducting leave balance.',
  })
  @ApiOkResponse({ type: LeaveApplicationResponseDto })
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectLeaveApplicationDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<LeaveApplicationResponseDto> {
    return this.service.reject(id, dto, request.user);
  }
}
