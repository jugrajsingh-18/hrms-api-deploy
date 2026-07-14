import { DepartmentDomain } from '../domain/department.domain';
import { CreateDepartmentDto } from '../dto/create-department.dto';
import { DepartmentResponseDto } from '../dto/department-response.dto';
import { UpdateDepartmentDto } from '../dto/update-department.dto';
import { DepartmentEntity } from '../infrastructure/entities/department.entity';

export class DepartmentMapper {
  static fromDto(dto: CreateDepartmentDto): DepartmentDomain {
    return new DepartmentDomain({
      name: dto.name,
      parentDepartmentId: dto.parentDepartmentId,
      headEmployeeId: dto.headEmployeeId,
    });
  }

  static toDomain(entity: DepartmentEntity): DepartmentDomain {
    return new DepartmentDomain({
      id: entity.id,
      name: entity.name,
      parentDepartmentId: entity.parentDepartmentId ?? undefined,
      headEmployeeId: entity.headEmployeeId ?? undefined,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt ?? undefined,
      createdBy: entity.createdBy,
      updatedBy: entity.updatedBy,
      deletedBy: entity.deletedBy,
    });
  }

  static toEntity(domain: DepartmentDomain): DepartmentEntity {
    const entity = new DepartmentEntity();
    entity.id = domain.id ?? entity.id;
    entity.name = domain.name;
    entity.parentDepartmentId = domain.parentDepartmentId;
    entity.headEmployeeId = domain.headEmployeeId;
    entity.createdBy = domain.createdBy;
    entity.updatedBy = domain.updatedBy;
    return entity;
  }

  static toUpdateEntity(
    dto: UpdateDepartmentDto,
    updatedBy?: string,
  ): Partial<DepartmentEntity> {
    const entity: Partial<DepartmentEntity> = {};
    if (dto.name !== undefined) entity.name = dto.name;
    if (dto.parentDepartmentId !== undefined) {
      entity.parentDepartmentId = dto.parentDepartmentId;
    }
    if (dto.headEmployeeId !== undefined) {
      entity.headEmployeeId = dto.headEmployeeId;
    }
    if (updatedBy !== undefined) entity.updatedBy = updatedBy;
    return entity;
  }

  static toResponse(domain: DepartmentDomain): DepartmentResponseDto {
    return {
      id: domain.id ?? '',
      name: domain.name,
      parentDepartmentId: domain.parentDepartmentId,
      headEmployeeId: domain.headEmployeeId,
      createdAt: domain.createdAt ?? new Date(),
      updatedAt: domain.updatedAt,
      createdBy: domain.createdBy,
      updatedBy: domain.updatedBy,
    };
  }
}
