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
import { ApplicableLeaveTypeResponseDto } from '../dto/applicable-leave-type-response.dto';
import { CreateLeaveTypeDto } from '../dto/create-leave-type.dto';
import { LeaveTypeResponseDto } from '../dto/leave-type-response.dto';
import { ListLeaveTypesQueryDto } from '../dto/list-leave-types-query.dto';
import { PaginatedLeaveTypeResponseDto } from '../dto/paginated-leave-type-response.dto';
import { UpdateLeaveTypeDto } from '../dto/update-leave-type.dto';
import { LeaveTypeService } from '../services/leave-type.service';

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@ApiTags('leave-types')
@ApiBearerAuth()
@ApiCommonErrorResponses()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('leave-types')
export class LeaveTypeController {
  constructor(private readonly leaveTypeService: LeaveTypeService) {}

  @Get('applicable/:userId')
  @ResponseMessage('Applicable leave types fetched successfully')
  @ApiOperation({
    summary: 'Get applicable leave types for a user',
    description:
      'Returns active leave types where at least one active policy is applicable to the user based on eligibility rules. Users can fetch their own; leave admins can fetch for any user.',
  })
  @ApiOkResponse({ type: [ApplicableLeaveTypeResponseDto] })
  async findApplicable(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<ApplicableLeaveTypeResponseDto[]> {
    return this.leaveTypeService.findApplicableForUser(userId, request.user);
  }

  @Get()
  @RequirePermissions(LeaveManagementPermissions.LEAVE_TYPE_READ)
  @ResponseMessage('Leave types fetched successfully')
  @ApiOkResponse({ type: PaginatedLeaveTypeResponseDto })
  async findAll(
    @Query() query: ListLeaveTypesQueryDto,
  ): Promise<PaginatedLeaveTypeResponseDto> {
    return this.leaveTypeService.findAll(query);
  }

  @Get(':id')
  @RequirePermissions(LeaveManagementPermissions.LEAVE_TYPE_READ)
  @ResponseMessage('Leave type fetched successfully')
  @ApiOkResponse({ type: LeaveTypeResponseDto })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<LeaveTypeResponseDto> {
    return this.leaveTypeService.findById(id);
  }

  @Post()
  @RequirePermissions(LeaveManagementPermissions.LEAVE_TYPE_CREATE)
  @ResponseMessage('Leave type created successfully')
  @ApiCreatedResponse({ type: LeaveTypeResponseDto })
  async create(
    @Body() createLeaveTypeDto: CreateLeaveTypeDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<LeaveTypeResponseDto> {
    return this.leaveTypeService.create(createLeaveTypeDto, request.user);
  }

  @Patch(':id')
  @RequirePermissions(LeaveManagementPermissions.LEAVE_TYPE_UPDATE)
  @ResponseMessage('Leave type updated successfully')
  @ApiOkResponse({ type: LeaveTypeResponseDto })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateLeaveTypeDto: UpdateLeaveTypeDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<LeaveTypeResponseDto> {
    return this.leaveTypeService.update(id, updateLeaveTypeDto, request.user);
  }

  @Delete(':id')
  @RequirePermissions(LeaveManagementPermissions.LEAVE_TYPE_DELETE)
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Leave type deleted successfully')
  @ApiOkResponse({
    schema: {
      example: { message: 'Leave type deleted successfully', data: {} },
    },
  })
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    await this.leaveTypeService.delete(id, request.user);
  }
}
