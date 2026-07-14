import { JobOpeningDomain } from '../domain/job-opening.domain';
import { CreateJobOpeningDto } from '../dto/create-job-opening.dto';
import { JobOpeningResponseDto } from '../dto/job-opening-response.dto';
import { UpdateJobOpeningDto } from '../dto/update-job-opening.dto';
import { JobOpeningEntity } from '../infrastructure/entities/job-opening.entity';

export class JobOpeningMapper {
  static fromDto(dto: CreateJobOpeningDto): JobOpeningDomain {
    return new JobOpeningDomain({
      name: dto.name,
      description: dto.description,
      isOpen: dto.isOpen,
    });
  }

  static toDomain(entity: JobOpeningEntity): JobOpeningDomain {
    return new JobOpeningDomain({
      id: entity.id,
      name: entity.name,
      description: entity.description,
      isOpen: entity.isOpen,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt,
      createdBy: entity.createdBy,
      updatedBy: entity.updatedBy,
      deletedBy: entity.deletedBy,
    });
  }

  static toEntity(domain: JobOpeningDomain): JobOpeningEntity {
    const entity = new JobOpeningEntity();
    entity.id = domain.id ?? entity.id;
    entity.name = domain.name;
    entity.description = domain.description;
    entity.isOpen = domain.isOpen;
    entity.createdBy = domain.createdBy;
    entity.updatedBy = domain.updatedBy;
    entity.deletedBy = domain.deletedBy;
    return entity;
  }

  static toResponse(domain: JobOpeningDomain): JobOpeningResponseDto {
    return {
      id: domain.id ?? '',
      name: domain.name,
      description: domain.description,
      isOpen: domain.isOpen,
      createdAt: domain.createdAt ?? new Date(),
      updatedAt: domain.updatedAt ?? new Date(),
      createdBy: domain.createdBy,
      updatedBy: domain.updatedBy,
      deletedBy: domain.deletedBy,
    };
  }

  static toUpdateEntity(
    dto: UpdateJobOpeningDto,
    updatedBy: string,
  ): Partial<JobOpeningEntity> {
    const entity: Partial<JobOpeningEntity> = {
      updatedAt: new Date(),
      updatedBy,
    };

    if (dto.name !== undefined) {
      entity.name = dto.name;
    }

    if (dto.description !== undefined) {
      entity.description = dto.description;
    }

    if (dto.isOpen !== undefined) {
      entity.isOpen = dto.isOpen;
    }

    return entity;
  }
}
