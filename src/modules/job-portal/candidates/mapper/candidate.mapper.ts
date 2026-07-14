import { CandidateDomain } from '../domain/candidate.domain';
import { CreateCandidateDto } from '../dto/create-candidate.dto';
import { UpdateCandidateDto } from '../dto/update-candidate.dto';
import {
  CandidateStatus,
  CandidateSubStatus,
} from '../domain/candidate-status.enum';
import {
  CandidateNamedReferenceDto,
  CandidateResponseDto,
} from '../dto/candidate-response.dto';
import { CandidateAggregate } from '../infrastructure/repositories/candidate.repository';
import { CandidateEntity } from '../infrastructure/entities/candidate.entity';

const normalizeString = (value?: string): string | undefined => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
};

const toNamedReferences = (ids: string[]): CandidateNamedReferenceDto[] =>
  ids.map((id) => ({ id }));

export class CandidateMapper {
  static fromDto(dto: CreateCandidateDto): CandidateDomain {
    return new CandidateDomain({
      name: dto.name.trim(),
      email: dto.email.trim().toLowerCase(),
      contact: dto.contact.trim(),
      candidateAppliedFor: dto.candidateAppliedFor,
      leadSource: normalizeString(dto.leadSource),
      experience: dto.experience,
      filePath: normalizeString(dto.filePath),
      currentJobLocation: normalizeString(dto.currentJobLocation),
      noticePeriod: dto.noticePeriod,
      currentOrganization: normalizeString(dto.currentOrganization),
      currentCTC: dto.currentCTC,
      expectedCTC: dto.expectedCTC,
      previousPosition: normalizeString(dto.previousPosition),
      refName: normalizeString(dto.refName),
      status: CandidateStatus.TODO,
      subStatus: CandidateSubStatus.TODO,
      additionalInfo: normalizeString(dto.additionalInfo),
      assigneeIds: dto.assigneeIds ?? [],
      candidateAccessUserIds: dto.candidateAccessUserIds ?? [],
      boardIds: dto.boardIds?.map((boardId) => boardId.trim()).filter(Boolean) ?? [],
    });
  }

  static toEntity(domain: CandidateDomain): CandidateEntity {
    const entity = new CandidateEntity();
    entity.id = domain.id ?? entity.id;
    entity.name = domain.name;
    entity.email = domain.email;
    entity.contact = domain.contact;
    entity.candidateAppliedFor = domain.candidateAppliedFor;
    entity.leadSource = domain.leadSource;
    entity.experience = domain.experience;
    entity.filePath = domain.filePath;
    entity.currentJobLocation = domain.currentJobLocation;
    entity.noticePeriod = domain.noticePeriod;
    entity.currentOrganization = domain.currentOrganization;
    entity.currentCTC = domain.currentCTC;
    entity.expectedCTC = domain.expectedCTC;
    entity.previousPosition = domain.previousPosition;
    entity.refName = domain.refName;
    entity.status = domain.status;
    entity.subStatus = domain.subStatus;
    entity.additionalInfo = domain.additionalInfo;
    entity.createdBy = domain.createdBy;
    entity.updatedBy = domain.updatedBy;
    entity.deletedBy = domain.deletedBy;
    return entity;
  }

  static toDomain(aggregate: CandidateAggregate): CandidateDomain {
    return new CandidateDomain({
      id: aggregate.candidate.id,
      name: aggregate.candidate.name,
      email: aggregate.candidate.email,
      contact: aggregate.candidate.contact,
      candidateAppliedFor: aggregate.candidate.candidateAppliedFor,
      leadSource: aggregate.candidate.leadSource,
      experience: aggregate.candidate.experience,
      filePath: aggregate.candidate.filePath,
      currentJobLocation: aggregate.candidate.currentJobLocation,
      noticePeriod: aggregate.candidate.noticePeriod,
      currentOrganization: aggregate.candidate.currentOrganization,
      currentCTC: aggregate.candidate.currentCTC,
      expectedCTC: aggregate.candidate.expectedCTC,
      previousPosition: aggregate.candidate.previousPosition,
      refName: aggregate.candidate.refName,
      status: aggregate.candidate.status,
      subStatus: aggregate.candidate.subStatus,
      additionalInfo: aggregate.candidate.additionalInfo,
      boardIds: aggregate.boardIds,
      assigneeIds: aggregate.assigneeIds,
      candidateAccessUserIds: aggregate.candidateAccessUserIds,
      createdAt: aggregate.candidate.createdAt,
      updatedAt: aggregate.candidate.updatedAt,
      deletedAt: aggregate.candidate.deletedAt,
      createdBy: aggregate.candidate.createdBy,
      updatedBy: aggregate.candidate.updatedBy,
      deletedBy: aggregate.candidate.deletedBy,
    });
  }

  static toAggregate(entity: CandidateEntity): CandidateAggregate {
    return {
      candidate: entity,
      boardIds: [],
      assigneeIds: [],
      candidateAccessUserIds: [],
    };
  }

  static toUpdateEntity(
    dto: UpdateCandidateDto,
    updatedBy: string,
  ): Partial<CandidateEntity> {
    const partial: Partial<CandidateEntity> = {
      updatedBy,
    };

    if (dto.name !== undefined) partial.name = normalizeString(dto.name ?? undefined);
    if (dto.email !== undefined) {
      partial.email = dto.email === null ? undefined : dto.email.trim().toLowerCase();
    }
    if (dto.contact !== undefined) {
      partial.contact = normalizeString(dto.contact ?? undefined);
    }
    if (dto.candidateAppliedFor !== undefined) {
      (partial as Record<string, unknown>).candidateAppliedFor =
        dto.candidateAppliedFor === null ? null : dto.candidateAppliedFor;
    }
    if (dto.leadSource !== undefined) {
      partial.leadSource = normalizeString(dto.leadSource ?? undefined);
    }
    if (dto.experience !== undefined) partial.experience = dto.experience ?? undefined;
    if (dto.filePath !== undefined) {
      (partial as Record<string, unknown>).filePath =
        dto.filePath === null ? null : normalizeString(dto.filePath);
    }
    if (dto.currentJobLocation !== undefined) {
      (partial as Record<string, unknown>).currentJobLocation =
        dto.currentJobLocation === null
          ? null
          : normalizeString(dto.currentJobLocation);
    }
    if (dto.noticePeriod !== undefined) {
      (partial as Record<string, unknown>).noticePeriod =
        dto.noticePeriod === null ? null : dto.noticePeriod;
    }
    if (dto.currentOrganization !== undefined) {
      (partial as Record<string, unknown>).currentOrganization =
        dto.currentOrganization === null
          ? null
          : normalizeString(dto.currentOrganization);
    }
    if (dto.currentCTC !== undefined) {
      (partial as Record<string, unknown>).currentCTC =
        dto.currentCTC === null ? null : dto.currentCTC;
    }
    if (dto.expectedCTC !== undefined) {
      (partial as Record<string, unknown>).expectedCTC =
        dto.expectedCTC === null ? null : dto.expectedCTC;
    }
    if (dto.previousPosition !== undefined) {
      (partial as Record<string, unknown>).previousPosition =
        dto.previousPosition === null
          ? null
          : normalizeString(dto.previousPosition);
    }
    if (dto.refName !== undefined) {
      (partial as Record<string, unknown>).refName =
        dto.refName === null ? null : normalizeString(dto.refName);
    }
    if (dto.status !== undefined) {
      (partial as Record<string, unknown>).status =
        dto.status === null ? null : normalizeString(dto.status);
    }
    if (dto.subStatus !== undefined) {
      (partial as Record<string, unknown>).subStatus =
        dto.subStatus === null ? null : normalizeString(dto.subStatus);
    }
    if (dto.additionalInfo !== undefined) {
      (partial as Record<string, unknown>).additionalInfo =
        dto.additionalInfo === null
          ? null
          : normalizeString(dto.additionalInfo);
    }

    return partial;
  }

  static toResponse(domain: CandidateDomain): CandidateResponseDto {
    return {
      id: domain.id ?? '',
      name: domain.name,
      email: domain.email,
      contact: domain.contact,
      candidateAppliedFor: domain.candidateAppliedFor,
      leadSource: domain.leadSource,
      experience: domain.experience,
      filePath: domain.filePath,
      currentJobLocation: domain.currentJobLocation,
      noticePeriod: domain.noticePeriod,
      currentOrganization: domain.currentOrganization,
      currentCTC: domain.currentCTC,
      expectedCTC: domain.expectedCTC,
      previousPosition: domain.previousPosition,
      refName: domain.refName,
      status: domain.status,
      subStatus: domain.subStatus,
      additionalInfo: domain.additionalInfo,
      boards: toNamedReferences(domain.boardIds),
      assignees: toNamedReferences(domain.assigneeIds),
      candidateAccess: toNamedReferences(domain.candidateAccessUserIds),
      createdAt: domain.createdAt ?? new Date(),
      updatedAt: domain.updatedAt ?? new Date(),
      createdBy: domain.createdBy,
      updatedBy: domain.updatedBy,
      deletedBy: domain.deletedBy,
    };
  }
}
