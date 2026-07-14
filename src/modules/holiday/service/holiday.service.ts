import { Injectable, Inject } from '@nestjs/common';
import { HolidayMapper } from '../mapper/holiday.mapper';
import {
  CreateHolidayDto,
  HolidayResponseDto,
} from '../dto/create-holiday.dto';
import { HolidayRepository } from '../infrastructure/repository/holiday.repository';
import {
  HolidayListResponseDto,
  HolidayQueryDto,
} from '../dto/holiday-query.dto';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger as WinstonLogger } from 'winston';
import { throwAppError } from 'src/common/errors/app-error';
import { ErrorCode } from 'src/common/errors/error-code.enum';
import { UpdateHolidayDto } from '../dto/update-holiday.dto';
import {
  AuditActor,
  AuditLogService,
} from 'src/modules/audit-log/services/audit-log.service';
import { HolidayDomain } from '../domain/holiday.domain';
import { UserService } from 'src/modules/user/services/user.service';
import { AuditAction } from 'src/modules/audit-log/domain/audit-log.domain';
import {
  BulkCreateHolidayDto,
  BulkHolidayResponseDto,
} from '../dto/bulk-holiday.dto';
import { HolidayEntity } from '../infrastructure/entities/holiday.entity';
import { DateUtils } from 'src/common/utils/date.util';
import axios from 'axios';
import { ConfigService } from '@nestjs/config';
import { UpdateBulkHolidayStatusDto } from 'src/modules/holiday/dto/bulk-holiday-status.dto';
import { DeleteBulkHolidayDto } from '../dto/bulk-delete-holiday.dto';
@Injectable()
export class HolidayService {
  constructor(
    private readonly holidayRepository: HolidayRepository,
    private readonly auditLogService: AuditLogService,
    private readonly configService: ConfigService,
    private readonly userService: UserService,
    @Inject(WINSTON_MODULE_PROVIDER)
    private readonly logger: WinstonLogger,
  ) {}
  private async findAuditActorNames(
    holidays: HolidayDomain[],
  ): Promise<Record<string, string>> {
    const actorIds = holidays.flatMap((holiday) => [
      holiday.createdBy,
      holiday.updatedBy,
    ]);

    return this.userService.findDisplayNamesByIds(
      actorIds.filter((actorId): actorId is string => Boolean(actorId)),
    );
  }
  async create(
    dto: CreateHolidayDto,
    actor: AuditActor,
  ): Promise<HolidayResponseDto> {
    try {
      const holidayDate = new Date(dto.holidayDate);

      if (holidayDate.getUTCFullYear() !== dto.year) {
        throwAppError(
          ErrorCode.HOLIDAY_INVALID_YEAR_MATCH,
          `Year ${dto.year} does not match the year in holidayDate ${dto.holidayDate}`,
          { providedYear: dto.year, parsedDate: dto.holidayDate },
        );
      }

      const holidayName = dto.name.toLowerCase();

      const existing = await this.holidayRepository.findByNameAndDate(
        holidayName,
        dto.year,
      );

      if (existing) {
        throwAppError(
          ErrorCode.HOLIDAY_ALREADY_EXISTS,
          `Holiday '${dto.name}' already exists on ${dto.year}`,
          { name: dto.name, year: dto.year },
        );
      }
      const domain = HolidayMapper.fromDto(dto);
      domain.createdBy = actor.id;
      const entity = HolidayMapper.toEntity(domain);
      const saved = await this.holidayRepository.create(entity);
      const savedDomain = HolidayMapper.toDomain(saved);
      const response = HolidayMapper.toResponseDto(savedDomain);
      if (actor.id) {
        await this.auditLogService.recordChange({
          actor,
          module: 'holiday',
          entityType: 'holiday',
          entityId: saved.id,
          action: AuditAction.CREATE,
          after: response,
        });
      }
      this.logger.info('Holiday created', {
        module: 'holiday',
        entityType: 'holiday',
        entityId: response.id,
        actorUserId: actor.id,
        name: response.name,
      });
      return response;
    } catch (error) {
      this.logger.error('Failed to create holiday', {
        module: 'holiday',
        entityType: 'holiday',
        actorUserId: actor.id,
        payload: dto,
        error:
          error instanceof Error
            ? { message: error.message, stack: error.stack }
            : error,
      });
      throw error;
    }
  }

  async getAllHolidays(
    query: HolidayQueryDto,
  ): Promise<HolidayListResponseDto> {
    try {
      if (query.dateFrom && query.dateTo) {
        if (new Date(query.dateFrom) > new Date(query.dateTo)) {
          throwAppError(
            ErrorCode.HOLIDAY_INVALID_DATE_RANGE,
            'dateFrom must be less than or equal to dateTo',
            { dateFrom: query.dateFrom, dateTo: query.dateTo },
          );
        }
      }
      const [entities, total] =
        await this.holidayRepository.getAllHolidays(query);
      const page = query.page ?? 1;
      const limit = query.limit ?? 10;
      const domains = entities.map((entity) => HolidayMapper.toDomain(entity));
      const auditActorNames = await this.findAuditActorNames(domains);
      const dtos = domains.map((domain) =>
        HolidayMapper.toResponseDto(domain, auditActorNames),
      );
      const response = HolidayMapper.getAllHolidaysQueryResponse(
        dtos,
        total,
        page,
        limit,
      );
      this.logger.info('Holidays retrieved', {
        module: 'holiday',
        entityType: 'holiday',
        page,
        limit,
        total,
        filters: {
          search: query.search,
          year: query.year,
          isOptional: query.isOptional,
          dateFrom: query.dateFrom,
          dateTo: query.dateTo,
          isActive: query.isActive,
          sortBy: query.sortBy,
          sortOrder: query.sortOrder,
        },
      });

      return response;
    } catch (error) {
      this.logger.error('Failed to retrieve holidays', {
        module: 'holiday',
        entityType: 'holiday',
        query,
        error:
          error instanceof Error
            ? { message: error.message, stack: error.stack }
            : error,
      });
      throw error;
    }
  }

  async getHolidayById(id: string): Promise<HolidayResponseDto | null> {
    try {
      const response = await this.holidayRepository.getHolidayById(id);
      if (!response) {
        throwAppError(ErrorCode.HOLIDAY_NOT_FOUND, 'Holiday not found', {
          holidayId: id,
        });
      }
      this.logger.info('Holiday retrieved', {
        module: 'holiday',
        entityType: 'holiday',
        entityId: id,
      });
      const domain = HolidayMapper.toDomain(response);
      const auditActorNames = await this.findAuditActorNames([domain]);
      const finalResponse = HolidayMapper.toResponseDto(
        domain,
        auditActorNames,
      );
      return finalResponse;
    } catch (error) {
      this.logger.error('Failed to retrieve holiday', {
        module: 'holiday',
        entityType: 'holiday',
        entityId: id,
        error:
          error instanceof Error
            ? { message: error.message, stack: error.stack }
            : error,
      });
      throw error;
    }
  }

  async update(
    id: string,
    dto: UpdateHolidayDto,
    actor: AuditActor,
  ): Promise<HolidayResponseDto> {
    try {
      const existingEntity = await this.holidayRepository.getHolidayById(id);
      if (!existingEntity) {
        throwAppError(ErrorCode.HOLIDAY_NOT_FOUND, 'Holiday not found', {
          holidayId: id,
        });
      }
      const domain = HolidayMapper.toDomain(existingEntity);
      const beforeState = HolidayMapper.toResponseDto(domain);
      const newName = dto.name ?? existingEntity.name;
      let newDate = existingEntity.holidayDate;
      let newYear = existingEntity.year;

      if (dto.holidayDate) {
        newDate = new Date(dto.holidayDate);
        newYear = newDate.getUTCFullYear();
      }

      if (dto.name || dto.holidayDate) {
        const isDuplicate = await this.holidayRepository.findDuplicate(
          newName,
          newYear,
          id,
        );
        if (isDuplicate) {
          throwAppError(
            ErrorCode.HOLIDAY_ALREADY_EXISTS,
            `Holiday '${newName}' already exists on ${newYear}`,
            { name: newName, year: newYear },
          );
        }
      }

      if (dto.name !== undefined) existingEntity.name = dto.name;
      if (dto.holidayDate !== undefined) {
        existingEntity.holidayDate = newDate;
        existingEntity.year = newYear;
      }
      if (dto.isOptional !== undefined)
        existingEntity.isOptional = dto.isOptional;
      if (dto.isActive !== undefined) existingEntity.isActive = dto.isActive;

      existingEntity.updatedBy = actor.id;
      const savedEntity = await this.holidayRepository.save(existingEntity);
      const responseDomain = HolidayMapper.toDomain(savedEntity);
      const response = HolidayMapper.toResponseDto(responseDomain);
      await this.auditLogService.recordChange({
        actor,
        module: 'holiday',
        entityType: 'holiday',
        entityId: id,
        action: AuditAction.UPDATE,
        before: beforeState,
        after: response,
      });
      this.logger.info('Holiday updated', {
        module: 'holiday',
        entityType: 'holiday',
        entityId: id,
        actorUserId: actor.id,
        updatedFields: Object.keys(dto),
      });

      return response;
    } catch (error) {
      this.logger.error('Failed to update holiday', {
        module: 'holiday',
        entityType: 'holiday',
        entityId: id,
        actorUserId: actor.id,
        payload: dto,
        error:
          error instanceof Error
            ? { message: error.message, stack: error.stack }
            : error,
      });
      throw error;
    }
  }
  async delete(id: string, actor: AuditActor): Promise<void> {
    try {
      const existingEntity = await this.holidayRepository.getHolidayById(id);

      if (!existingEntity) {
        throwAppError(ErrorCode.HOLIDAY_NOT_FOUND, 'Holiday not found', {
          holidayId: id,
        });
      }

      const holidayDate = new Date(existingEntity.holidayDate);
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);

      if (holidayDate < today) {
        throwAppError(
          ErrorCode.HOLIDAY_CANNOT_DELETE_PAST,
          'Cannot delete a holiday that has already passed',
          { holidayDate: existingEntity.holidayDate, currentDate: today },
        );
      }
      const domain = HolidayMapper.toDomain(existingEntity);
      const beforeState = HolidayMapper.toResponseDto(domain);

      await this.holidayRepository.softDelete(id, actor.id);

      await this.auditLogService.recordChange({
        actor,
        module: 'holiday',
        entityType: 'holiday',
        entityId: id,
        action: AuditAction.DELETE,
        before: beforeState,
      });

      this.logger.info('Holiday deleted', {
        module: 'holiday',
        entityType: 'holiday',
        entityId: id,
        actorUserId: actor.id,
        holidayName: existingEntity.name,
      });
    } catch (error) {
      this.logger.error('Failed to delete holiday', {
        module: 'holiday',
        entityType: 'holiday',
        entityId: id,
        actorUserId: actor.id,
        error:
          error instanceof Error
            ? { message: error.message, stack: error.stack }
            : error,
      });
      throw error;
    }
  }

  async bulkCreate(
    dto: BulkCreateHolidayDto,
    actor: AuditActor,
  ): Promise<BulkHolidayResponseDto> {
    const skipped: any[] = [];
    const failed: any[] = [];
    const entitiesToCreate: HolidayEntity[] = [];

    const yearsInRequest = [
      ...new Set(
        dto.holidays
          .map((h) => {
            const date = new Date(h.holidayDate);
            return isNaN(date.getTime()) ? null : date.getUTCFullYear();
          })
          .filter((y): y is number => y !== null),
      ),
    ];

    const existingHolidays =
      await this.holidayRepository.findByYears(yearsInRequest);

    const existingDbSet = new Set(
      existingHolidays.map((h) => {
        const year = new Date(h.holidayDate).getUTCFullYear();
        return `${h.name.trim().toLowerCase()}_${year}`;
      }),
    );

    const seenInRequestSet = new Set<string>();

    for (const item of dto.holidays) {
      const parsedDate = new Date(item.holidayDate);

      if (isNaN(parsedDate.getTime())) {
        failed.push({ ...item, reason: 'Invalid date format' });
        continue;
      }

      const year = parsedDate.getUTCFullYear();
      const uniqueKey = `${item.name.trim().toLowerCase()}_${year}`;

      if (seenInRequestSet.has(uniqueKey)) {
        skipped.push({
          ...item,
          reason: 'Duplicate entry within the uploaded file',
        });
        continue;
      }
      seenInRequestSet.add(uniqueKey);

      if (existingDbSet.has(uniqueKey)) {
        skipped.push({
          ...item,
          reason: `Holiday '${item.name}' already exists in the database for year ${year}`,
        });
        continue;
      }

      const entity = HolidayMapper.fromBulkItemDto(item, parsedDate, actor.id);
      entitiesToCreate.push(entity);
    }

    let createdDomains: HolidayDomain[] = [];

    if (entitiesToCreate.length > 0) {
      const savedEntities =
        await this.holidayRepository.bulkCreateWithTransaction(
          entitiesToCreate,
        );

      createdDomains = savedEntities.map((saved) =>
        HolidayMapper.toDomain(saved),
      );
      const auditPromises = createdDomains.map((domain) => {
        const responseDto = HolidayMapper.toResponseDto(domain, {
          [actor.id]: actor.id,
        });

        return this.auditLogService.recordChange({
          actor,
          module: 'holiday',
          entityType: 'holiday',
          entityId: domain.id!,
          action: AuditAction.CREATE,
          after: responseDto,
        });
      });

      await Promise.all(auditPromises);
    }

    this.logger.info('Bulk holidays processed', {
      module: 'holiday',
      actorUserId: actor.id,
      totalReceived: dto.holidays.length,
      totalCreated: createdDomains.length,
      totalSkipped: skipped.length,
      totalFailed: failed.length,
    });

    const auditActorNames =
      actor.id && actor.id ? { [actor.id]: actor.id } : {};

    return HolidayMapper.toBulkHolidayResponse(
      dto.holidays.length,
      createdDomains,
      skipped,
      failed,
      auditActorNames,
    );
  }
  async getCalendarByYear(
    year: number,
    actor: AuditActor,
  ): Promise<HolidayResponseDto[]> {
    const entities = await this.holidayRepository.findByYear(year);
    const response = entities.map((entity) =>
      HolidayMapper.toResponseDto(HolidayMapper.toDomain(entity)),
    );

    this.logger.info('Holiday calendar retrieved', {
      module: 'holiday',
      actorUserId: actor.id,
      year,
      totalHolidays: response.length,
    });

    return response;
  }

  /**
   * Active, non-optional holiday dates in [fromDate, toDate] for leave day exclusion.
   * Returns YYYY-MM-DD strings (UTC).
   */
  async findLeaveExclusionDates(
    fromDate: string,
    toDate: string,
  ): Promise<string[]> {
    const entities = await this.holidayRepository.findActiveMandatoryInRange(
      fromDate,
      toDate,
    );

    return entities.map((entity) => {
      if (typeof entity.holidayDate === 'string') {
        return (entity.holidayDate as unknown as string).slice(0, 10);
      }
      const date = entity.holidayDate as Date;
      const year = date.getUTCFullYear();
      const month = String(date.getUTCMonth() + 1).padStart(2, '0');
      const day = String(date.getUTCDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    });
  }

  async duplicateHolidaysFromYear(
    sourceYear: number,
    targetYear: number,
    overwriteExisting: boolean = false,
    fetchFromCalendarApi: boolean = false,
    countryCode: string | undefined,
    actor: AuditActor,
  ) {
    if (!fetchFromCalendarApi) {
      if (sourceYear === targetYear) {
        throwAppError(
          ErrorCode.BAD_REQUEST,
          'Source year and target year cannot be the same',
        );
      }
      if (sourceYear > targetYear) {
        throwAppError(
          ErrorCode.INVALID_YEAR_COMBINATION,
          'Source year cannot be greater than target year',
        );
      }
    } else if (!countryCode) {
      throwAppError(
        ErrorCode.BAD_REQUEST,
        'countryCode is required when fetching from the calendar API',
      );
    }

    let pendingHolidays: HolidayEntity[] = [];

    if (fetchFromCalendarApi) {
      const apiKey = this.configService.get<string>('CALENDARIFIC_API_KEY');
      const apiUrl = this.configService.get<string>('CALENDAR_API_URL');

      try {
        const url = `${apiUrl}?&api_key=${apiKey}&country=${countryCode}&year=${targetYear}`;
        const response = await axios.get(url, { timeout: 7000 });
        console.log(
          'Number of holidays',
          response.data?.response?.holidays.length,
        );
        if (
          response.data?.meta?.code !== 200 ||
          !response.data?.response?.holidays
        ) {
          throwAppError(
            ErrorCode.EXTERNAL_API_ERROR,
            'Failed to fetch valid data from Calendarific API',
          );
        }

        pendingHolidays = response.data.response.holidays.map(
          (apiHoliday: any) =>
            HolidayMapper.fromCalendarificApi(apiHoliday, targetYear, actor.id),
        );
      } catch (error) {
        this.logger.error('Calendarific API connection failed', { error });
        throwAppError(
          ErrorCode.EXTERNAL_API_ERROR,
          'External calendar service unavailable',
        );
      }
    } else {
      const sourceHolidays =
        await this.holidayRepository.findByYear(sourceYear);

      if (sourceHolidays.length === 0) {
        if (sourceHolidays.length === 0) {
          this.logger.warn(
            `Duplication skipped: No holidays found in source year`,
            {
              module: 'holiday',
              action: 'duplicateHolidays',
              actorUserId: actor.id,
              sourceYear,
              targetYear,
            },
          );
          return HolidayMapper.toDuplicateHolidayResponse(
            false,
            [],
            [],
            [],
            [],
            {},
            sourceYear,
          );
        }
      }
      pendingHolidays = sourceHolidays.map((source) =>
        HolidayMapper.fromDuplicatedSource(source, targetYear, actor.id),
      );
    }
    const dedupedPending = new Map<string, HolidayEntity>();
    for (const p of pendingHolidays) {
      dedupedPending.set(p.name.toLowerCase(), p);
    }
    pendingHolidays = Array.from(dedupedPending.values());
    const existingTargetHolidays =
      await this.holidayRepository.findByYear(targetYear);
    const existingMap = new Map<string, HolidayEntity>(
      existingTargetHolidays.map((h) => [h.name.toLowerCase(), h]),
    );
    const created: { holiday: string; reason: string }[] = [];
    const updated: { holiday: string; reason: string }[] = [];
    const skipped: { holiday: string; reason: string }[] = [];
    const failed: { holiday: string; reason: string }[] = [];

    const holidaysToCreate: HolidayEntity[] = [];
    const holidaysToUpdate: { before: any; after: HolidayEntity }[] = [];

    for (const pending of pendingHolidays) {
      const nameKey = pending.name.toLowerCase();
      const existing = existingMap.get(nameKey);

      if (existing) {
        if (!overwriteExisting) {
          skipped.push({
            holiday: pending.name,
            reason: `Holiday already exists in ${targetYear} and overwrite is disabled.`,
          });
          continue;
        }

        const domain = HolidayMapper.toDomain(existing);
        const beforeState = HolidayMapper.toResponseDto(domain);

        existing.holidayDate = pending.holidayDate;
        existing.isOptional = pending.isOptional;
        existing.isActive = pending.isActive ?? existing.isActive;
        existing.isCalendarSynced = pending.isCalendarSynced;
        existing.updatedBy = actor.id;

        holidaysToUpdate.push({ before: beforeState, after: existing });

        updated.push({
          holiday: existing.name,
          reason: `Overwrote existing holiday in ${targetYear}.`,
        });
      } else {
        holidaysToCreate.push(pending);
        created.push({
          holiday: pending.name,
          reason: fetchFromCalendarApi
            ? 'Synced from external API.'
            : `Duplicated from ${sourceYear}.`,
        });
      }
    }

    const auditPromises: Promise<void>[] = [];

    if (holidaysToCreate.length > 0) {
      try {
        const savedCreates =
          await this.holidayRepository.bulkCreateWithTransaction(
            holidaysToCreate,
          );

        const createAudits = savedCreates.map((savedHoliday) =>
          this.auditLogService.recordChange({
            actor,
            module: 'holiday',
            entityType: 'holiday',
            entityId: savedHoliday.id,
            action: AuditAction.CREATE,
            after: savedHoliday,
          }),
        );
        auditPromises.push(...createAudits);
      } catch (error) {
        this.logger.error('Bulk create failed for duplicated holidays', {
          error,
          targetYear,
        });
        for (const c of holidaysToCreate) {
          failed.push({
            holiday: c.name,
            reason: 'Failed to create holiday record.',
          });
        }
        created.length = 0;
      }
    }

    if (holidaysToUpdate.length > 0) {
      try {
        const entitiesToUpdate = holidaysToUpdate.map((u) => u.after);
        await this.holidayRepository.bulkCreateWithTransaction(
          entitiesToUpdate,
        );

        const updateAudits = holidaysToUpdate.map((updateObj) =>
          this.auditLogService.recordChange({
            actor,
            module: 'holiday',
            entityType: 'holiday',
            entityId: updateObj.after.id,
            action: AuditAction.UPDATE,
            before: updateObj.before,
            after: updateObj.after,
          }),
        );
        auditPromises.push(...updateAudits);
      } catch (error) {
        this.logger.error('Bulk update failed for duplicated holidays', {
          error,
          targetYear,
        });
        for (const u of holidaysToUpdate) {
          failed.push({
            holiday: u.after.name,
            reason: 'Failed to update holiday record.',
          });
        }
        updated.length = 0;
      }
    }

    if (auditPromises.length > 0) {
      await Promise.all(auditPromises);
    }

    this.logger.info(
      `Successfully ${fetchFromCalendarApi ? 'synchronized' : 'duplicated'} holidays`,
      {
        targetYear,
        sourceYear: fetchFromCalendarApi ? undefined : sourceYear,
        countryCode: fetchFromCalendarApi ? countryCode : undefined,
        createdCount: holidaysToCreate.length,
        updatedCount: holidaysToUpdate.length,
        skippedCount: skipped.length,
        failedCount: failed.length,
      },
    );
    const createdDomains = holidaysToCreate.map((entity) =>
      HolidayMapper.toDomain(entity),
    );
    const updatedDomains = holidaysToUpdate.map((u) =>
      HolidayMapper.toDomain(u.after),
    );

    const allDomains = [...createdDomains, ...updatedDomains];
    const auditActorNames = await this.findAuditActorNames(allDomains);

    return HolidayMapper.toDuplicateHolidayResponse(
      fetchFromCalendarApi,
      createdDomains,
      updatedDomains,
      skipped,
      failed,
      auditActorNames,
    );
  }
  async bulkUpdateStatus(dto: UpdateBulkHolidayStatusDto, actor: AuditActor) {
    try {
      const { holidayIds, isActive } = dto;

      const existingHolidays =
        await this.holidayRepository.getHolidaysByIds(holidayIds);
      const existingMap = new Map(existingHolidays.map((h) => [h.id, h]));

      const toUpdateIds: string[] = [];

      const skipped: { id: string; reason: string }[] = [];
      const failed: { id: string; reason: string }[] = [];

      for (const id of holidayIds) {
        const existingHoliday = existingMap.get(id);

        if (!existingHoliday) {
          failed.push({
            id,
            reason: 'Holiday not found or has been deleted',
          });
        } else if (existingHoliday.isActive === isActive) {
          skipped.push({
            id,
            reason: `Holiday is already ${isActive ? 'Active' : 'Inactive'}`,
          });
        } else {
          toUpdateIds.push(id);
        }
      }

      if (toUpdateIds.length > 0) {
        await this.holidayRepository.bulkUpdateStatus(
          toUpdateIds,
          isActive,
          actor.id,
        );

        const auditPromises = toUpdateIds.map((id) => {
          const beforeState = HolidayMapper.toResponseDto(
            HolidayMapper.toDomain(existingMap.get(id)!),
          );

          return this.auditLogService.recordChange({
            actor,
            module: 'holiday',
            entityType: 'holiday',
            entityId: id,
            action: AuditAction.UPDATE,
            before: beforeState,
            after: { ...beforeState, isActive },
          });
        });

        await Promise.all(auditPromises);
      }

      this.logger.info(`Bulk holiday status update completed`, {
        module: 'holiday',
        action: 'bulkUpdateStatus',
        requestedCount: holidayIds.length,
        updatedCount: toUpdateIds.length,
        skippedCount: skipped.length,
        failedCount: failed.length,
        actorUserId: actor.id,
      });

      return {
        summary: {
          updated: toUpdateIds.length,
          skipped: skipped.length,
          failed: failed.length,
        },
        details: {
          updatedIds: toUpdateIds,
          skipped,
          failed,
        },
      };
    } catch (error) {
      this.logger.error('Failed to process bulk status update', {
        error: error instanceof Error ? error.message : error,
        actorUserId: actor.id,
        payload: dto,
      });
      throw error;
    }
  }

  async bulkDelete(dto: DeleteBulkHolidayDto, actor: AuditActor) {
    try {
      const { holidayIds } = dto;

      const existingHolidays =
        await this.holidayRepository.getHolidaysByIdsWithDeleted(holidayIds);
      const existingMap = new Map(existingHolidays.map((h) => [h.id, h]));

      const toDeleteIds: string[] = [];
      const skipped: { id: string; reason: string }[] = [];
      const failed: { id: string; reason: string }[] = [];
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      for (const id of holidayIds) {
        const existingHoliday = existingMap.get(id);

        if (!existingHoliday) {
          failed.push({ id, reason: 'Holiday not found in database' });
          continue;
        }
        const holidayDate = new Date(existingHoliday.holidayDate);

        if (existingHoliday.deletedAt !== null) {
          skipped.push({ id, reason: 'Holiday is already deleted' });
        } else if (today > holidayDate) {
          failed.push({ id, reason: 'Cannot delete past holidays' });
        } else {
          toDeleteIds.push(id);
        }
      }

      if (toDeleteIds.length > 0) {
        await this.holidayRepository.bulkSoftDelete(toDeleteIds, actor.id);

        const auditPromises = toDeleteIds.map((id) => {
          const beforeState = HolidayMapper.toResponseDto(
            HolidayMapper.toDomain(existingMap.get(id)!),
          );

          return this.auditLogService.recordChange({
            actor,
            module: 'holiday',
            entityType: 'holiday',
            entityId: id,
            action: AuditAction.DELETE,
            before: beforeState,
          });
        });

        await Promise.all(auditPromises);
      }

      this.logger.info(`Bulk holiday delete completed`, {
        module: 'holiday',
        action: 'bulkDelete',
        requestedCount: holidayIds.length,
        deletedCount: toDeleteIds.length,
        skippedCount: skipped.length,
        failedCount: failed.length,
        actorUserId: actor.id,
      });

      return {
        summary: {
          deleted: toDeleteIds.length,
          skipped: skipped.length,
          failed: failed.length,
        },
        details: {
          deletedIds: toDeleteIds,
          skipped,
          failed,
        },
      };
    } catch (error) {
      this.logger.error('Failed to process bulk delete', {
        error: error instanceof Error ? error.message : error,
        actorUserId: actor.id,
        payload: dto,
      });
      throw error;
    }
  }
}
