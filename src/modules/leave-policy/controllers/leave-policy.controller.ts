import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Get,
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
  ApiNoContentResponse,
  ApiOperation,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ApiCommonErrorResponses } from '../../../common/decorators/api-error-responses.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { LeaveManagementPermissions } from '../../../common/permissions/leave-management.permissions';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../../auth/strategies/jwt.strategy';
import { CreateLeavePolicyDto } from '../dto/create-leave-policy.dto';
import { LeavePolicyResponseDto } from '../dto/leave-policy-response.dto';
import { UpdateLeavePolicyDto } from '../dto/update-leave-policy.dto';
import { UpdateLeavePolicyStatusDto } from '../dto/update-leave-policy-status.dto';
import { ListLeavePoliciesQueryDto } from '../dto/list-leave-policies-query.dto';
import { PaginatedLeavePolicyResponseDto } from '../dto/paginated-leave-policy-response.dto';
import { LeavePolicyApplicationService } from '../../leave-balance/services/leave-policy-application.service';
import { ApplyLeavePolicyDto } from '../dto/apply-leave-policy.dto';
import { ApplyLeavePolicyResponseDto } from '../dto/apply-leave-policy-response.dto';
import { LeavePolicyService } from '../services/leave-policy.service';

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@ApiTags('leave-policies')
@ApiBearerAuth()
@ApiCommonErrorResponses()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('leave-policies')
export class LeavePolicyController {
  constructor(
    private readonly leavePolicyService: LeavePolicyService,
    private readonly leavePolicyApplicationService: LeavePolicyApplicationService,
  ) {}

  @Get()
  @RequirePermissions(LeaveManagementPermissions.LEAVE_POLICY_READ)
  @ApiOperation({
    summary: 'List leave policies',
    description:
      'Returns a paginated list of leave policies. Supports filters: leaveTypeId (Leave Type), search (Policy Name), effectiveFrom/effectiveTo (Period From/To, containment), and isActive (Status). Omit leaveTypeId and isActive to include all values.',
  })
  @ApiOkResponse({ type: PaginatedLeavePolicyResponseDto })
  findAll(
    @Query() query: ListLeavePoliciesQueryDto,
  ): Promise<PaginatedLeavePolicyResponseDto> {
    return this.leavePolicyService.findAll(query);
  }

  @Get(':id')
  @RequirePermissions(LeaveManagementPermissions.LEAVE_POLICY_READ)
  @ApiOkResponse({ type: LeavePolicyResponseDto })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<LeavePolicyResponseDto> {
    return this.leavePolicyService.findById(id);
  }

  @Post()
  @RequirePermissions(LeaveManagementPermissions.LEAVE_POLICY_CREATE)
  @ApiCreatedResponse({ type: LeavePolicyResponseDto })
  create(
    @Body() createLeavePolicyDto: CreateLeavePolicyDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<LeavePolicyResponseDto> {
    return this.leavePolicyService.create(createLeavePolicyDto, request.user);
  }

  @Post(':id/apply')
  @RequirePermissions(LeaveManagementPermissions.LEAVE_POLICY_UPDATE)
  @ApiOperation({
    summary: 'Apply leave policy changes to employees',
    description:
      'Recalculates leave balances for all employees assigned to this policy for the given year using the saved policy quota rules.',
  })
  @ApiOkResponse({ type: ApplyLeavePolicyResponseDto })
  applyToEmployees(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() applyLeavePolicyDto: ApplyLeavePolicyDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<ApplyLeavePolicyResponseDto> {
    return this.leavePolicyApplicationService.applyToEmployees(
      id,
      applyLeavePolicyDto,
      request.user,
    );
  }

  @Patch(':id/status')
  @RequirePermissions(LeaveManagementPermissions.LEAVE_POLICY_UPDATE_STATUS)
  @ApiOperation({
    summary: 'Update leave policy status',
    description:
      'Activates or deactivates a leave policy. Activation validates configuration, effective period, and automatically deactivates other active policies for the same leave type. Deactivation keeps existing applications and balances accessible.',
  })
  @ApiOkResponse({ type: LeavePolicyResponseDto })
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateStatusDto: UpdateLeavePolicyStatusDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<LeavePolicyResponseDto> {
    return this.leavePolicyService.updateStatus(
      id,
      updateStatusDto,
      request.user,
    );
  }

  @Patch(':id')
  @RequirePermissions(LeaveManagementPermissions.LEAVE_POLICY_UPDATE)
  @ApiOkResponse({ type: LeavePolicyResponseDto })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateLeavePolicyDto: UpdateLeavePolicyDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<LeavePolicyResponseDto> {
    return this.leavePolicyService.update(
      id,
      updateLeavePolicyDto,
      request.user,
    );
  }

  @Delete(':id')
  @RequirePermissions(LeaveManagementPermissions.LEAVE_POLICY_DELETE)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    return this.leavePolicyService.delete(id, request.user);
  }
}
