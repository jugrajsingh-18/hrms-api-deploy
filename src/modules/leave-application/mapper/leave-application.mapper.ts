import { LeaveApplicationDomain } from '../domain/leave-application.domain';
import { LeaveApplicationResponseDto } from '../dto/leave-application-response.dto';
import { LeaveApplicationEntity } from '../infrastructure/entities/leave-application.entity';

export class LeaveApplicationMapper {
  static toDomain(entity: LeaveApplicationEntity): LeaveApplicationDomain {
    return new LeaveApplicationDomain({
      id: entity.id,
      userId: entity.userId,
      leavePolicyId: entity.leavePolicyId,
      fromDate: entity.fromDate,
      toDate: entity.toDate,
      isHalfDay: entity.isHalfDay,
      halfDayType: entity.halfDayType,
      numberOfDays: Number(entity.numberOfDays),
      reason: entity.reason,
      documentUrl: entity.documentUrl,
      leavePolicySnapshot: entity.leavePolicySnapshot,
      status: entity.status,
      reviewedBy: entity.reviewedBy,
      reviewedAt: entity.reviewedAt,
      reviewerComments: entity.reviewerComments,
      cancellationReason: entity.cancellationReason,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      createdBy: entity.createdBy,
      updatedBy: entity.updatedBy,
      deletedAt: entity.deletedAt,
      deletedBy: entity.deletedBy,
    });
  }

  static toResponse(domain: LeaveApplicationDomain): LeaveApplicationResponseDto {
    const props = domain.toJSON();

    return {
      id: props.id,
      userId: props.userId,
      leavePolicyId: props.leavePolicyId,
      fromDate: props.fromDate,
      toDate: props.toDate,
      isHalfDay: props.isHalfDay,
      halfDayType: props.halfDayType,
      numberOfDays: props.numberOfDays,
      reason: props.reason,
      documentUrl: props.documentUrl,
      leavePolicySnapshot: props.leavePolicySnapshot,
      status: props.status,
      reviewedBy: props.reviewedBy,
      reviewedAt: props.reviewedAt,
      reviewerComments: props.reviewerComments,
      cancellationReason: props.cancellationReason,
      createdAt: props.createdAt ?? new Date(),
      updatedAt: props.updatedAt,
    };
  }

  static withRelations(entity: LeaveApplicationEntity): LeaveApplicationResponseDto {
    const response = this.toResponse(this.toDomain(entity));

    if (entity.user) {
      response.employee = {
        id: entity.user.id,
        fullName: `${entity.user.firstName} ${entity.user.lastName}`.trim(),
        employeeCode: entity.user.employeeCode,
        workEmail: entity.user.workEmail,
        departmentId: entity.user.departmentId,
      };
    }

    if (entity.leaveType) {
      response.leaveType = {
        id: entity.leaveType.id,
        name: entity.leaveType.name,
        code: entity.leaveType.code,
        colorHex: entity.leaveType.colorHex ?? undefined,
      };
    }

    if (entity.leavePolicy) {
      response.leavePolicy = {
        id: entity.leavePolicy.id,
        name: entity.leavePolicy.name,
        isPaid: entity.leavePolicy.isPaid,
        leavePolicyRules: entity.leavePolicy.leavePolicyRules.map(
          (rule) => rule as unknown as Record<string, unknown>,
        ),
        leaveEligibilityRules:
          (entity.leavePolicy.leaveEligibilityRules as
            | Record<string, unknown>
            | null
            | undefined) ?? null,
      };
    }

    if (entity.reviewer) {
      response.reviewer = {
        id: entity.reviewer.id,
        fullName: `${entity.reviewer.firstName} ${entity.reviewer.lastName}`.trim(),
        employeeCode: entity.reviewer.employeeCode,
      };
    }

    return response;
  }
}
