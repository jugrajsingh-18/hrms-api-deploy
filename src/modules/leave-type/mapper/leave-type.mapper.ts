import { LeaveTypeDomain } from '../domain/leave-type.domain';
import { CreateLeaveTypeDto } from '../dto/create-leave-type.dto';
import { LeaveTypeResponseDto } from '../dto/leave-type-response.dto';
import { UpdateLeaveTypeDto } from '../dto/update-leave-type.dto';
import { LeaveTypeEntity } from '../infrastructure/entities/leave-type.entity';

export class LeaveTypeMapper {
  static fromDto(dto: CreateLeaveTypeDto): LeaveTypeDomain {
    return new LeaveTypeDomain({
      name: dto.name,
      code: dto.code,
      isActive: dto.isActive ?? true,
      colorHex: dto.colorHex,
    });
  }

  static toDomain(entity: LeaveTypeEntity): LeaveTypeDomain {
    return new LeaveTypeDomain({
      id: entity.id,
      name: entity.name,
      code: entity.code,
      isActive: entity.isActive,
      colorHex: entity.colorHex ?? undefined,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt ?? undefined,
      createdBy: entity.createdBy,
      updatedBy: entity.updatedBy,
      deletedBy: entity.deletedBy,
    });
  }

  static toEntity(domain: LeaveTypeDomain): LeaveTypeEntity {
    const entity = new LeaveTypeEntity();
    entity.id = domain.id ?? entity.id;
    entity.name = domain.name;
    entity.code = domain.code;
    entity.isActive = domain.isActive;
    entity.colorHex = domain.colorHex;
    entity.createdBy = domain.createdBy;
    entity.updatedBy = domain.updatedBy;
    return entity;
  }

  static toUpdateEntity(
    dto: UpdateLeaveTypeDto,
    updatedBy?: string,
  ): Partial<LeaveTypeEntity> {
    const entity: Partial<LeaveTypeEntity> = {};

    if (dto.name !== undefined) entity.name = dto.name;
    if (dto.code !== undefined) entity.code = dto.code;
    if (dto.isActive !== undefined) entity.isActive = dto.isActive;
    if (dto.colorHex !== undefined) {
      entity.colorHex = dto.colorHex === '' ? null : dto.colorHex;
    }
    if (updatedBy !== undefined) entity.updatedBy = updatedBy;

    return entity;
  }

  static toResponse(domain: LeaveTypeDomain): LeaveTypeResponseDto {
    return {
      id: domain.id ?? '',
      name: domain.name,
      code: domain.code,
      isActive: domain.isActive,
      colorHex: domain.colorHex,
      createdAt: domain.createdAt ?? new Date(),
      updatedAt: domain.updatedAt,
      createdBy: domain.createdBy,
      updatedBy: domain.updatedBy,
    };
  }
}
