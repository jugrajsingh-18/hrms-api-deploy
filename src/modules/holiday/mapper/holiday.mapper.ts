import { DateUtils } from 'src/common/utils/date.util';
import { HolidayDomain } from '../domain/holiday.domain';
import {
  BulkHolidayItemDto,
  BulkHolidayResponseDto,
} from '../dto/bulk-holiday.dto';
import {
  CreateHolidayDto,
  HolidayResponseDto,
} from '../dto/create-holiday.dto';
import { HolidayListResponseDto } from '../dto/holiday-query.dto';
import { HolidayEntity } from '../infrastructure/entities/holiday.entity';
import { DuplicateHolidayResponseDto } from '../dto/duplicate-holiday-response.dto';

export class HolidayMapper {
  static fromDto(dto: CreateHolidayDto): HolidayDomain {
    return new HolidayDomain({
      name: dto.name.toLowerCase(),
      holidayDate: new Date(dto.holidayDate),
      isActive: dto.isActive ?? true,
      year: dto.year,
      isOptional: dto.isOptional ?? false,
      isCalendarSynced: dto.isCalendarSynced ?? false,
    });
  }

  static toDomain(entity: HolidayEntity): HolidayDomain {
    return new HolidayDomain({
      id: entity.id,
      name: entity.name,
      holidayDate: entity.holidayDate,
      isActive: entity.isActive,
      year: entity.year,
      isOptional: entity.isOptional,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt,
      createdBy: entity.createdBy,
      updatedBy: entity.updatedBy,
      deletedBy: entity.deletedBy,
    });
  }

  static toEntity(domain: HolidayDomain): HolidayEntity {
    const entity = new HolidayEntity();

    if (domain.id) {
      entity.id = domain.id;
    }

    entity.name = domain.name;
    entity.holidayDate = domain.holidayDate;
    entity.isActive = domain.isActive;
    entity.year = domain.year;
    entity.isOptional = domain.isOptional;
    entity.createdBy = domain.createdBy;
    entity.updatedBy = domain.updatedBy;
    entity.deletedBy = domain.deletedBy;

    return entity;
  }

  static toResponseDto(
    domain: HolidayDomain,
    auditActorNames: Record<string, string> = {},
  ): HolidayResponseDto {
    const dto = new HolidayResponseDto();
    dto.id = domain.id!;
    dto.name = domain.name;
    dto.holidayDate = domain.holidayDate;
    dto.year = domain.year;
    dto.isOptional = domain.isOptional;
    dto.isActive = domain.isActive;
    dto.createdAt = domain.createdAt!;
    dto.updatedAt = domain.updatedAt!;
    dto.createdBy = domain.createdBy;
    dto.updatedBy = domain.updatedBy;
    dto.creatorName = domain.createdBy
      ? auditActorNames[domain.createdBy]
      : undefined;
    dto.updaterName = domain.updatedBy
      ? auditActorNames[domain.updatedBy]
      : undefined;

    return dto;
  }

  static getAllHolidaysQueryResponse(
    entities: HolidayResponseDto[],
    total: number,
    page: number,
    limit: number,
  ): HolidayListResponseDto {
    const dto = new HolidayListResponseDto();

    dto.items = entities ? entities : [];

    dto.total = total;
    dto.page = page;
    dto.limit = limit;
    dto.totalPages = limit > 0 ? Math.ceil(total / limit) : 0;

    return dto;
  }
  static fromBulkItemDto(
    item: BulkHolidayItemDto,
    parsedDate: Date,
    actorId: string,
  ): HolidayEntity {
    const entity = new HolidayEntity();
    entity.name = item.name.trim().toLowerCase();
    entity.holidayDate = parsedDate;
    entity.year = parsedDate.getUTCFullYear();
    entity.isOptional = item.isOptional ?? false;
    entity.isActive = item.isActive ?? true;
    entity.isCalendarSynced = false;
    entity.createdBy = actorId;

    return entity;
  }

  static fromDuplicatedSource(
    source: HolidayEntity,
    targetYear: number,
    actorId: string,
  ): HolidayEntity {
    const entity = new HolidayEntity();
    entity.name = source.name;
    entity.holidayDate = DateUtils.mapDateToNewYear(
      source.holidayDate,
      targetYear,
    );
    entity.year = targetYear;
    entity.isOptional = source.isOptional;
    entity.isActive = source.isActive;
    entity.isCalendarSynced = false;
    entity.createdBy = actorId;

    return entity;
  }

  static fromCalendarificApi(
    apiHoliday: any,
    targetYear: number,
    actorId: string,
  ): HolidayEntity {
    const entity = new HolidayEntity();
    entity.name = apiHoliday.name;
    entity.holidayDate = new Date(apiHoliday.date.iso);
    entity.year = targetYear;
    const isOptionalType = apiHoliday.type?.some((t: string) =>
      t.toLowerCase().includes('optional'),
    );
    const isRestrictedType = apiHoliday.primary_type
      ?.toLowerCase()
      .includes('restricted');
    entity.isOptional = !!(isOptionalType || isRestrictedType);
    entity.isActive = true;
    entity.isCalendarSynced = true;
    entity.createdBy = actorId;
    return entity;
  }

  static toBulkHolidayResponse(
    totalReceived: number,
    createdDomains: HolidayDomain[],
    skipped: any[],
    failed: any[],
    auditActorNames: Record<string, string> = {},
  ): BulkHolidayResponseDto {
    const response = new BulkHolidayResponseDto();

    response.summary = {
      totalReceived,
      totalCreated: createdDomains.length,
      totalSkipped: skipped.length,
      totalFailed: failed.length,
    };

    response.created = createdDomains.map((domain) =>
      this.toResponseDto(domain, auditActorNames),
    );

    response.skipped = skipped;
    response.failed = failed;

    return response;
  }
  static toDuplicateHolidayResponse(
    fetchFromCalendarApi: boolean,
    createdDomains: HolidayDomain[],
    updatedDomains: HolidayDomain[],
    skipped: { holiday: string; reason: string }[],
    failed: { holiday: string; reason: string }[],
    auditActorNames: Record<string, string> = {},
    sourceYear?: number,
  ): DuplicateHolidayResponseDto {
    const response = new DuplicateHolidayResponseDto();

    if (
      createdDomains.length == 0 &&
      updatedDomains.length == 0 &&
      skipped.length == 0 &&
      failed.length == 0
    ) {
      response.message = `No holiday in ${sourceYear}.`;
    } else {
      response.message = fetchFromCalendarApi
        ? 'API Sync processed successfully'
        : 'Duplication processed successfully';
    }

    response.createdCount = createdDomains.length;
    response.updatedCount = updatedDomains.length;
    response.skippedCount = skipped.length;
    response.failedCount = failed.length;

    response.details = {
      created: createdDomains.map((domain) =>
        this.toResponseDto(domain, auditActorNames),
      ),
      updated: updatedDomains.map((domain) =>
        this.toResponseDto(domain, auditActorNames),
      ),
      skipped,
      failed,
    };

    return response;
  }
}
