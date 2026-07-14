import {
  EmployeeBalanceSummaryDomain,
  LeaveBalanceDomain,
} from '../domain/leave-balance.domain';
import { AllocateLeaveBalanceDto } from '../dto/allocate-leave-balance.dto';
import {
  LeaveBalanceResponseDto,
} from '../dto/leave-balance-response.dto';
import { EmployeeBalanceSummaryResponseDto } from '../dto/employee-balance-summary-response.dto';
import { LeaveBalanceEntity } from '../infrastructure/entities/leave-balance.entity';
import { UserEntity } from '../../user/infrastructure/entities/user.entity';
import { LeavePolicyEntity } from '../../leave-policy/infrastructure/entities/leave-policy.entity';
import { LeaveTypeEntity } from '../../leave-type/infrastructure/entities/leave-type.entity';

const toNumber = (value: number | string | undefined): number =>
  value === undefined ? 0 : Number(value);

export class LeaveBalanceMapper {
  static fromAllocateDto(
    dto: AllocateLeaveBalanceDto,
    allocatedDays: number,
    carryForwardDays: number,
    createdBy?: string,
  ): LeaveBalanceDomain {
    return new LeaveBalanceDomain({
      userId: dto.userId,
      leavePolicyId: dto.leavePolicyId,
      year: dto.year,
      allocatedDays,
      carryForwardDays,
      usedDays: 0,
      createdBy,
    });
  }

  static toDomain(entity: LeaveBalanceEntity): LeaveBalanceDomain {
    const user = entity.user;
    const policy = entity.leavePolicy;
    const leaveType = entity.leaveType ?? policy?.leaveType;

    return new LeaveBalanceDomain({
      id: entity.id,
      userId: entity.userId,
      leavePolicyId: entity.leavePolicyId,
      year: entity.year,
      allocatedDays: toNumber(entity.allocatedDays),
      carryForwardDays: toNumber(entity.carryForwardDays),
      usedDays: toNumber(entity.usedDays),
      remainingDays: toNumber(entity.remainingDays),
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt ?? undefined,
      createdBy: entity.createdBy,
      updatedBy: entity.updatedBy,
      employee: user
        ? {
            id: user.id,
            fullName: `${user.firstName} ${user.lastName}`.trim(),
            employeeCode: user.employeeCode,
            departmentId: user.departmentId,
          }
        : undefined,
      leavePolicy: policy
        ? {
            id: policy.id,
            name: policy.name,
            leaveTypeId: policy.leaveTypeId,
          }
        : undefined,
      leaveType: leaveType
        ? {
            id: leaveType.id,
            name: leaveType.name,
            code: leaveType.code,
            colorHex: leaveType.colorHex ?? undefined,
          }
        : undefined,
    });
  }

  static toEntity(domain: LeaveBalanceDomain): LeaveBalanceEntity {
    const entity = new LeaveBalanceEntity();
    entity.id = domain.id ?? entity.id;
    entity.userId = domain.userId;
    entity.leavePolicyId = domain.leavePolicyId;
    entity.year = domain.year;
    entity.allocatedDays = domain.allocatedDays;
    entity.carryForwardDays = domain.carryForwardDays;
    entity.usedDays = domain.usedDays;
    entity.createdBy = domain.createdBy;
    entity.updatedBy = domain.updatedBy;
    return entity;
  }

  static toResponse(domain: LeaveBalanceDomain): LeaveBalanceResponseDto {
    return {
      id: domain.id ?? '',
      userId: domain.userId,
      leavePolicyId: domain.leavePolicyId,
      year: domain.year,
      allocatedDays: domain.allocatedDays,
      carryForwardDays: domain.carryForwardDays,
      usedDays: domain.usedDays,
      remainingDays: domain.remainingDays ?? 0,
      createdAt: domain.createdAt ?? new Date(),
      updatedAt: domain.updatedAt,
      createdBy: domain.createdBy,
      updatedBy: domain.updatedBy,
      employee: domain.employee,
      leaveType: domain.leaveType,
      leavePolicy: domain.leavePolicy,
    };
  }

  static toEmployeeSummaryResponse(
    domain: EmployeeBalanceSummaryDomain,
  ): EmployeeBalanceSummaryResponseDto {
    return {
      userId: domain.userId,
      fullName: domain.fullName,
      employeeCode: domain.employeeCode,
      departmentId: domain.departmentId,
      year: domain.year,
      totalRemainingDays: domain.totalRemainingDays,
      leaveTypeCount: domain.leaveTypeCount,
    };
  }

  static mapUserSnapshot(user: UserEntity): LeaveBalanceDomain['employee'] {
    return {
      id: user.id,
      fullName: `${user.firstName} ${user.lastName}`.trim(),
      employeeCode: user.employeeCode,
      departmentId: user.departmentId,
    };
  }

  static mapPolicySnapshots(
    policy: LeavePolicyEntity,
    leaveType?: LeaveTypeEntity,
  ): {
    leavePolicy: LeaveBalanceDomain['leavePolicy'];
    leaveType: LeaveBalanceDomain['leaveType'];
  } {
    const resolvedLeaveType = leaveType ?? policy.leaveType;
    return {
      leavePolicy: {
        id: policy.id,
        name: policy.name,
        leaveTypeId: policy.leaveTypeId,
      },
      leaveType: resolvedLeaveType
        ? {
            id: resolvedLeaveType.id,
            name: resolvedLeaveType.name,
            code: resolvedLeaveType.code,
            colorHex: resolvedLeaveType.colorHex ?? undefined,
          }
        : undefined,
    };
  }
}
