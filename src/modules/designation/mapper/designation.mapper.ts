import { DesignationDomain } from '../domain/designation.domain';
import { CreateDesignationDto } from '../dto/create-designation.dto';
import { DesignationResponseDto } from '../dto/designation-response.dto';
import { UpdateDesignationDto } from '../dto/update-designation.dto';
import { DesignationEntity } from '../infrastructure/entities/designation.entity';

export class DesignationMapper {
  static fromDto(dto: CreateDesignationDto): DesignationDomain {
    return new DesignationDomain({
      name: dto.name,
      departmentId: dto.departmentId,
    });
  }

  static toDomain(entity: DesignationEntity): DesignationDomain {
    return new DesignationDomain({
      id: entity.id,
      name: entity.name,
      departmentId: entity.departmentId,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt ?? undefined,
      createdBy: entity.createdBy,
      updatedBy: entity.updatedBy,
      deletedBy: entity.deletedBy,
    });
  }

  static toEntity(domain: DesignationDomain): DesignationEntity {
    const entity = new DesignationEntity();
    entity.id = domain.id ?? entity.id;
    entity.name = domain.name;
    entity.departmentId = domain.departmentId;
    entity.createdBy = domain.createdBy;
    entity.updatedBy = domain.updatedBy;
    return entity;
  }

  static toUpdateEntity(
    dto: UpdateDesignationDto,
    updatedBy?: string,
  ): Partial<DesignationEntity> {
    const entity: Partial<DesignationEntity> = {};
    if (dto.name !== undefined) entity.name = dto.name;
    if (dto.departmentId !== undefined) entity.departmentId = dto.departmentId;
    if (updatedBy !== undefined) entity.updatedBy = updatedBy;
    return entity;
  }

  static toResponse(domain: DesignationDomain): DesignationResponseDto {
    return {
      id: domain.id ?? '',
      name: domain.name,
      departmentId: domain.departmentId,
      createdAt: domain.createdAt ?? new Date(),
      updatedAt: domain.updatedAt,
      createdBy: domain.createdBy,
      updatedBy: domain.updatedBy,
    };
  }
}
