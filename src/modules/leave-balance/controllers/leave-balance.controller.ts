import {
  Body,
  Controller,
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
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ApiCommonErrorResponses } from '../../../common/decorators/api-error-responses.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { LeaveManagementPermissions } from '../../../common/permissions/leave-management.permissions';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../../auth/strategies/jwt.strategy';
import { LeavePolicyRepository } from '../../leave-policy/infrastructure/repositories/leave-policy.repository';
import { AllocateLeaveBalanceDto } from '../dto/allocate-leave-balance.dto';
import { AdjustLeaveBalanceDto } from '../dto/adjust-leave-balance.dto';
import { AdjustLeaveBalanceResponseDto } from '../dto/adjust-leave-balance-response.dto';
import { AllocateUserLeaveBalancesDto } from '../dto/allocate-user-leave-balances.dto';
import { AllocateUserLeaveBalancesResponseDto } from '../dto/allocate-user-leave-balances-response.dto';
import { EmployeeBalanceSummaryResponseDto } from '../dto/employee-balance-summary-response.dto';
import { LeaveBalanceResponseDto } from '../dto/leave-balance-response.dto';
import { ListLeaveBalancesQueryDto } from '../dto/list-leave-balances-query.dto';
import { TriggerYearlyAllocationDto } from '../dto/trigger-yearly-allocation.dto';
import { TriggerExperienceSlabTransitionDto } from '../dto/trigger-experience-slab-transition.dto';
import { TriggerYearlyAllocationBatchResponseDto } from '../dto/yearly-allocation-job-response.dto';
import { PaginatedResult } from '../../../common/dto/paginated-response.dto';
import { LeaveBalanceService } from '../services/leave-balance.service';
import { YearlyLeaveBalanceAllocationService } from '../services/yearly-leave-balance-allocation.service';
import { ExperienceSlabTransitionService } from '../services/experience-slab-transition.service';

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@ApiTags('leave-balances')
@ApiBearerAuth()
@ApiCommonErrorResponses()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller()
export class LeaveBalanceController {
  constructor(
    private readonly leaveBalanceService: LeaveBalanceService,
    private readonly yearlyAllocationService: YearlyLeaveBalanceAllocationService,
    private readonly experienceSlabTransitionService: ExperienceSlabTransitionService,
    private readonly leavePolicyRepository: LeavePolicyRepository,
  ) {}

  @Get('leave-balances')
  @ApiOperation({
    summary: 'List leave balances',
    description:
      'Returns paginated leave balances. Use groupBy=employee for employee summaries. Access is scoped by role.',
  })
  @ApiOkResponse({
    description:
      'Flat balance list or employee summaries when groupBy=employee',
  })
  findAll(
    @Query() query: ListLeaveBalancesQueryDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<
    PaginatedResult<LeaveBalanceResponseDto | EmployeeBalanceSummaryResponseDto>
  > {
    return this.leaveBalanceService.findAll(query, request.user);
  }

  @Get('leave-balances/:id')
  @ApiOperation({ summary: 'Get leave balance by ID' })
  @ApiOkResponse({ type: LeaveBalanceResponseDto })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<LeaveBalanceResponseDto> {
    return this.leaveBalanceService.findById(id, request.user);
  }

  @Patch('leave-balances/:id/adjust')
  @RequirePermissions(LeaveManagementPermissions.LEAVE_BALANCE_ADJUST)
  @ApiOperation({
    summary: 'Adjust an employee leave balance',
    description:
      'Update allocated, carry-forward, and used days for a leave balance.',
  })
  @ApiOkResponse({ type: AdjustLeaveBalanceResponseDto })
  adjust(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdjustLeaveBalanceDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<AdjustLeaveBalanceResponseDto> {
    return this.leaveBalanceService.adjust(id, dto, request.user);
  }

  @Get('users/:userId/leave-balances')
  @ApiOperation({ summary: 'Get leave balances for a user' })
  @ApiOkResponse({ type: [LeaveBalanceResponseDto] })
  findByUserId(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Query('year') year: string | undefined,
    @Req() request: AuthenticatedRequest,
  ): Promise<LeaveBalanceResponseDto[]> {
    const parsedYear = year ? Number(year) : undefined;
    return this.leaveBalanceService.findByUserId(
      userId,
      Number.isNaN(parsedYear) ? undefined : parsedYear,
      request.user,
    );
  }

  @Post('leave-balances/allocate')
  @RequirePermissions(LeaveManagementPermissions.LEAVE_BALANCE_ALLOCATE)
  @ApiOperation({ summary: 'Allocate yearly leave balance for an employee' })
  @ApiCreatedResponse({ type: LeaveBalanceResponseDto })
  allocate(
    @Body() dto: AllocateLeaveBalanceDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<LeaveBalanceResponseDto> {
    return this.leaveBalanceService.allocate(dto, request.user);
  }

  @Post('users/:userId/leave-balances/allocate')
  @RequirePermissions(LeaveManagementPermissions.LEAVE_BALANCE_ALLOCATE)
  @ApiOperation({
    summary:
      'Allocate all applicable leave balances for an employee ( can use on employee onboarding)',
    description:
      'Creates leave balances for every active policy the employee is eligible for in the given year. Existing or ineligible policies are skipped.',
  })
  @ApiCreatedResponse({ type: AllocateUserLeaveBalancesResponseDto })
  allocateAllForUser(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: AllocateUserLeaveBalancesDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<AllocateUserLeaveBalancesResponseDto> {
    return this.leaveBalanceService.allocateAllForUser(
      userId,
      dto,
      request.user,
    );
  }

  @Post('leave-balances/jobs/yearly-allocation')
  @RequirePermissions(LeaveManagementPermissions.LEAVE_BALANCE_ALLOCATE)
  @ApiOperation({
    summary: 'Manually trigger yearly leave balance allocation',
    description:
      'Creates yearly leave balances for eligible employees. Use for failed or missed year-end scheduled runs.',
  })
  @ApiOkResponse({ type: TriggerYearlyAllocationBatchResponseDto })
  async triggerYearlyAllocation(
    @Body() dto: TriggerYearlyAllocationDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<TriggerYearlyAllocationBatchResponseDto> {
    const today = new Date();
    let policyIds: string[];

    if (dto.leavePolicyId) {
      policyIds = [dto.leavePolicyId];
    } else if (dto.forceAll) {
      const policies =
        await this.leavePolicyRepository.findAllActiveNonDeleted();
      policyIds = policies.map((policy) => policy.id);
    } else {
      const policies =
        await this.leavePolicyRepository.findActivePoliciesForYearEndAllocation(
          today,
        );
      policyIds = policies.map((policy) => policy.id);
    }

    const runs = [];
    for (const policyId of policyIds) {
      const run = await this.yearlyAllocationService.runForPolicy(policyId, {
        trigger: 'manual',
        targetYear: dto.targetYear,
        dryRun: dto.dryRun,
        actor: request.user,
        asOfDate: today,
      });
      runs.push(run);
    }

    return {
      runs,
      message: `Triggered yearly allocation for ${runs.length} policies`,
    };
  }

  @Post('leave-balances/jobs/experience-slab-transition')
  @RequirePermissions(LeaveManagementPermissions.LEAVE_BALANCE_ALLOCATE)
  @ApiOperation({
    summary: 'Manually trigger experience slab transition job',
    description:
      'Updates leave balances when employees cross into a higher experience slab during the current policy year.',
  })
  @ApiOkResponse({ type: TriggerYearlyAllocationBatchResponseDto })
  async triggerExperienceSlabTransition(
    @Body() dto: TriggerExperienceSlabTransitionDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<TriggerYearlyAllocationBatchResponseDto> {
    const today = new Date();
    let policyIds: string[];

    if (dto.leavePolicyId) {
      policyIds = [dto.leavePolicyId];
    } else if (dto.forceAll) {
      const policies =
        await this.leavePolicyRepository.findAllActiveNonDeleted();
      policyIds = policies.map((policy) => policy.id);
    } else {
      const policies =
        await this.leavePolicyRepository.findActivePoliciesForYearEndAllocation(
          today,
        );
      policyIds = policies.map((policy) => policy.id);
    }

    const runs = [];
    for (const policyId of policyIds) {
      const run = await this.experienceSlabTransitionService.runForPolicy(
        policyId,
        {
          trigger: 'manual',
          dryRun: dto.dryRun,
          actor: request.user,
          asOfDate: today,
        },
      );
      runs.push(run);
    }

    return {
      runs,
      message: `Triggered experience slab transition for ${runs.length} policies`,
    };
  }
}
