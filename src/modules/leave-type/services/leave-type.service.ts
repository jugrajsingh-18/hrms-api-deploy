import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import {
  buildPaginatedResult,
  PaginatedResult,
} from '../../../common/dto/paginated-response.dto';
import { throwAppError } from '../../../common/errors/app-error';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { handleModuleError } from '../../../common/utils/handle-module-error.util';
import { AuditAction } from '../../audit-log/domain/audit-log.domain';
import {
  AuditActor,
  AuditLogService,
} from '../../audit-log/services/audit-log.service';
import { findMatchingSlab } from '../../leave-balance/utils/allocation-calculator.util';
import {
  calculateExperienceMonths,
  meetsBenefitMinServiceMonths,
} from '../../leave-balance/utils/experience-calculator.util';
import { EligibilityEvaluator } from '../../leave-balance/utils/eligibility-evaluator.util';
import { AuthenticatedUser } from '../../auth/strategies/jwt.strategy';
import { UserRepository } from '../../user/infrastructure/repositories/user.repository';
import { UserService } from '../../user/services/user.service';
import { LeaveTypeDomain } from '../domain/leave-type.domain';
import { ApplicableLeaveTypeResponseDto } from '../dto/applicable-leave-type-response.dto';
import { CreateLeaveTypeDto } from '../dto/create-leave-type.dto';
import { LeaveTypeResponseDto } from '../dto/leave-type-response.dto';
import { ListLeaveTypesQueryDto } from '../dto/list-leave-types-query.dto';
import { UpdateLeaveTypeDto } from '../dto/update-leave-type.dto';
import { LeaveTypeRepository } from '../infrastructure/repositories/leave-type.repository';
import { ApplicableLeaveTypeMapper } from '../mapper/applicable-leave-type.mapper';
import { LeaveTypeMapper } from '../mapper/leave-type.mapper';
import { LeavePolicyRepository } from '../../leave-policy/infrastructure/repositories/leave-policy.repository';
import { LeaveTypeAccessService } from './leave-type-access.service';

@Injectable()
export class LeaveTypeService {
  private readonly logger = new Logger(LeaveTypeService.name);

  constructor(
    private readonly leaveTypeRepository: LeaveTypeRepository,
    private readonly leavePolicyRepository: LeavePolicyRepository,
    private readonly auditLogService: AuditLogService,
    private readonly userService: UserService,
    private readonly userRepository: UserRepository,
    private readonly leaveTypeAccessService: LeaveTypeAccessService,
  ) {}

  async create(
    createLeaveTypeDto: CreateLeaveTypeDto,
    actor?: AuditActor,
  ): Promise<LeaveTypeResponseDto> {
    try {
      this.logger.log(
        `Creating leave type name="${createLeaveTypeDto.name}" code="${createLeaveTypeDto.code}" actorId="${actor?.id ?? 'system'}"`,
      );
      await this.ensureNameIsAvailable(createLeaveTypeDto.name);
      await this.ensureCodeIsAvailable(createLeaveTypeDto.code);
      if (createLeaveTypeDto.colorHex) {
        await this.ensureColorHexIsAvailable(createLeaveTypeDto.colorHex);
      }

      const domain = LeaveTypeMapper.fromDto(createLeaveTypeDto);
      domain.createdBy = actor?.id;
      const entity = LeaveTypeMapper.toEntity(domain);
      const savedEntity = await this.leaveTypeRepository.create(entity);

      const response = await this.toResponseWithAuditNames(
        LeaveTypeMapper.toDomain(savedEntity),
      );
      await this.auditLogService.recordChange({
        actor,
        module: 'leave_management',
        entityType: 'leave_type',
        entityId: response.id,
        action: AuditAction.CREATE,
        after: response,
      });

      this.logger.log(
        `Leave type created id="${response.id}" actorId="${actor?.id ?? 'system'}"`,
      );
      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Create leave type');
    }
  }

  async findAll(
    query: ListLeaveTypesQueryDto,
  ): Promise<PaginatedResult<LeaveTypeResponseDto>> {
    try {
      const page = query.page ?? 1;
      const limit = query.limit ?? 10;
      const search = query.search?.trim() || undefined;
      this.logger.log(
        `Listing leave types page=${page} limit=${limit} includeInactive=${query.includeInactive ?? false} search="${search ?? ''}"`,
      );

      const { items, total } = await this.leaveTypeRepository.findAllPaginated({
        page,
        limit,
        search,
        includeInactive: query.includeInactive,
        isActive: query.isActive,
        created: query.created,
        sortBy: query.sortBy,
        sortOrder: query.sortOrder,
      });

      const leaveTypes = items.map((entity) =>
        LeaveTypeMapper.toDomain(entity),
      );
      const auditActorNames = await this.findAuditActorNames(leaveTypes);
      const data = leaveTypes.map((leaveType) =>
        this.toResponse(leaveType, auditActorNames),
      );

      return buildPaginatedResult(data, total, page, limit);
    } catch (error) {
      handleModuleError(error, this.logger, 'List leave types');
    }
  }

  async findById(id: string): Promise<LeaveTypeResponseDto> {
    try {
      this.logger.log(`Fetching leave type id="${id}"`);
      const leaveType = await this.findDomainByIdOrThrow(id);
      return this.toResponseWithAuditNames(leaveType);
    } catch (error) {
      handleModuleError(error, this.logger, 'Get leave type');
    }
  }

  async findApplicableForUser(
    userId: string,
    actor: AuthenticatedUser,
  ): Promise<ApplicableLeaveTypeResponseDto[]> {
    try {
      await this.leaveTypeAccessService.assertCanAccessUser(actor, userId);

      const user = await this.userRepository.findById(userId);
      if (!user) {
        this.logger.warn(`User not found for applicable leave types userId="${userId}"`);
        throwAppError(ErrorCode.USER_NOT_FOUND, 'User not found', { userId });
      }

      const today = new Date();
      const [leaveTypes, policies] = await Promise.all([
        this.leaveTypeRepository.findAllActiveNonDeleted(),
        this.leavePolicyRepository.findActivePoliciesEffectiveOn(today),
      ]);

      const policiesByLeaveTypeId = policies.reduce<
        Map<string, typeof policies>
      >((acc, policy) => {
        const existing = acc.get(policy.leaveTypeId) ?? [];
        existing.push(policy);
        acc.set(policy.leaveTypeId, existing);
        return acc;
      }, new Map());

      let evaluatedPolicyCount = 0;
      let matchedPolicyCount = 0;
      const experienceMonths = calculateExperienceMonths(user, today);
      const results: ApplicableLeaveTypeResponseDto[] = [];

      for (const leaveType of leaveTypes) {
        const typePolicies = policiesByLeaveTypeId.get(leaveType.id) ?? [];
        const applicablePolicies: ReturnType<
          typeof ApplicableLeaveTypeMapper.toPolicyResponse
        >[] = [];

        for (const policy of typePolicies) {
          evaluatedPolicyCount += 1;

          try {
            const isEligible = EligibilityEvaluator.evaluate(
              policy.leaveEligibilityRules,
              user,
            );

            if (!isEligible) {
              this.logger.debug(
                `Policy ineligible policyId="${policy.id}" userId="${userId}"`,
              );
              continue;
            }

            const hasMinService = meetsBenefitMinServiceMonths(
              policy.benefitMinServiceMonths,
              user,
              today,
            );
            if (!hasMinService) {
              this.logger.debug(
                `Policy skipped for minimum service policyId="${policy.id}" userId="${userId}" requiredMonths="${policy.benefitMinServiceMonths ?? 'none'}"`,
              );
              continue;
            }

            matchedPolicyCount += 1;
            const slab = findMatchingSlab(
              policy.leavePolicyRules,
              experienceMonths,
            );
            const quotaDays = slab?.annual_quota ?? 0;

            applicablePolicies.push(
              ApplicableLeaveTypeMapper.toPolicyResponse(policy, quotaDays),
            );
          } catch (error) {
            this.logger.warn(
              `Eligibility evaluation failed policyId="${policy.id}" userId="${userId}" error="${error instanceof Error ? error.message : String(error)}"`,
            );
          }
        }

        if (applicablePolicies.length > 0) {
          results.push(
            ApplicableLeaveTypeMapper.toResponse(leaveType, applicablePolicies),
          );
        }
      }

      this.logger.log(
        `Applicable leave types resolved userId="${userId}" evaluatedPolicies=${evaluatedPolicyCount} matchedPolicies=${matchedPolicyCount} leaveTypes=${results.length}`,
      );

      return results;
    } catch (error) {
      handleModuleError(error, this.logger, 'Get applicable leave types');
    }
  }

  async update(
    id: string,
    updateLeaveTypeDto: UpdateLeaveTypeDto,
    actor?: AuditActor,
  ): Promise<LeaveTypeResponseDto> {
    try {
      this.logger.log(
        `Updating leave type id="${id}" actorId="${actor?.id ?? 'system'}"`,
      );
      const hasUpdates =
        updateLeaveTypeDto.name !== undefined ||
        updateLeaveTypeDto.code !== undefined ||
        updateLeaveTypeDto.isActive !== undefined ||
        updateLeaveTypeDto.colorHex !== undefined;
      if (!hasUpdates) {
        throw new BadRequestException('At least one field must be provided');
      }

      const existingLeaveType = await this.findDomainByIdOrThrow(id);

      if (updateLeaveTypeDto.name !== undefined) {
        await this.ensureNameIsAvailable(updateLeaveTypeDto.name, id);
      }

      if (updateLeaveTypeDto.code !== undefined) {
        await this.ensureCodeIsAvailable(updateLeaveTypeDto.code, id);
      }

      if (updateLeaveTypeDto.colorHex) {
        await this.ensureColorHexIsAvailable(updateLeaveTypeDto.colorHex, id);
      }

      await this.leaveTypeRepository.update(id, {
        ...LeaveTypeMapper.toUpdateEntity(updateLeaveTypeDto, actor?.id),
        updatedAt: new Date(),
      });

      const updatedLeaveType = await this.findDomainByIdOrThrow(id);
      const response = await this.toResponseWithAuditNames(updatedLeaveType);
      await this.auditLogService.recordChange({
        actor,
        module: 'leave_management',
        entityType: 'leave_type',
        entityId: id,
        action: AuditAction.UPDATE,
        before: LeaveTypeMapper.toResponse(existingLeaveType),
        after: response,
      });

      this.logger.log(
        `Leave type updated id="${id}" actorId="${actor?.id ?? 'system'}"`,
      );
      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Update leave type');
    }
  }

  async delete(id: string, actor: AuditActor): Promise<void> {
    try {
      this.logger.log(`Deleting leave type id="${id}" actorId="${actor.id}"`);
      const leaveType = await this.findDomainByIdOrThrow(id);

      const hasActivePoliciesForLeaveType =
        await this.leavePolicyRepository.hasActivePoliciesForLeaveType(id);

      if (hasActivePoliciesForLeaveType) {
        throwAppError(
          ErrorCode.LEAVE_TYPE_HAS_ACTIVE_POLICIES,
          'Leave type cannot be deleted while linked leave policies are still active',
          { leaveTypeId: id },
        );
      }

      await this.leaveTypeRepository.softDelete(id, actor.id);
      await this.auditLogService.recordChange({
        actor,
        module: 'leave_management',
        entityType: 'leave_type',
        entityId: id,
        action: AuditAction.DELETE,
        before: LeaveTypeMapper.toResponse(leaveType),
      });
      this.logger.log(`Leave type deleted id="${id}" actorId="${actor.id}"`);
    } catch (error) {
      handleModuleError(error, this.logger, 'Delete leave type');
    }
  }

  async findDomainByIdOrThrow(id: string): Promise<LeaveTypeDomain> {
    const entity = await this.leaveTypeRepository.findById(id);
    if (!entity) {
      this.logger.warn(`Leave type not found id="${id}"`);
      throwAppError(ErrorCode.LEAVE_TYPE_NOT_FOUND, 'Leave type not found', {
        leaveTypeId: id,
      });
    }

    return LeaveTypeMapper.toDomain(entity);
  }

  private async toResponseWithAuditNames(
    leaveType: LeaveTypeDomain,
  ): Promise<LeaveTypeResponseDto> {
    const auditActorNames = await this.findAuditActorNames([leaveType]);
    return this.toResponse(leaveType, auditActorNames);
  }

  private async findAuditActorNames(
    leaveTypes: LeaveTypeDomain[],
  ): Promise<Record<string, string>> {
    const actorIds = leaveTypes.flatMap((leaveType) => [
      leaveType.createdBy,
      leaveType.updatedBy,
    ]);

    return this.userService.findDisplayNamesByIds(
      actorIds.filter((actorId): actorId is string => Boolean(actorId)),
    );
  }

  private toResponse(
    leaveType: LeaveTypeDomain,
    auditActorNames: Record<string, string>,
  ): LeaveTypeResponseDto {
    const response = LeaveTypeMapper.toResponse(leaveType);

    return {
      ...response,
      createdByName: response.createdBy
        ? auditActorNames[response.createdBy]
        : undefined,
      updatedByName: response.updatedBy
        ? auditActorNames[response.updatedBy]
        : undefined,
    };
  }

  private async ensureNameIsAvailable(
    name: string,
    currentLeaveTypeId?: string,
  ): Promise<void> {
    const existingLeaveType = await this.leaveTypeRepository.findByName(name);
    if (existingLeaveType && existingLeaveType.id !== currentLeaveTypeId) {
      this.logger.warn(
        `Leave type name conflict name="${name}" existingId="${existingLeaveType.id}"`,
      );
      throwAppError(
        ErrorCode.LEAVE_TYPE_NAME_ALREADY_EXISTS,
        'A leave type with this name already exists',
        { name },
      );
    }
  }

  private async ensureCodeIsAvailable(
    code: string,
    currentLeaveTypeId?: string,
  ): Promise<void> {
    const existingLeaveType = await this.leaveTypeRepository.findByCode(code);
    if (existingLeaveType && existingLeaveType.id !== currentLeaveTypeId) {
      this.logger.warn(
        `Leave type code conflict code="${code}" existingId="${existingLeaveType.id}"`,
      );
      throwAppError(
        ErrorCode.LEAVE_TYPE_CODE_ALREADY_EXISTS,
        'A leave type with this code already exists',
        { code },
      );
    }
  }

  private async ensureColorHexIsAvailable(
    colorHex: string,
    currentLeaveTypeId?: string,
  ): Promise<void> {
    const existingLeaveType =
      await this.leaveTypeRepository.findByColorHex(colorHex);
    if (existingLeaveType && existingLeaveType.id !== currentLeaveTypeId) {
      this.logger.warn(
        `Leave type color hex conflict colorHex="${colorHex}" existingId="${existingLeaveType.id}"`,
      );
      throwAppError(
        ErrorCode.LEAVE_TYPE_COLOR_HEX_ALREADY_EXISTS,
        'A leave type with this color hex already exists',
        { colorHex },
      );
    }
  }
}
