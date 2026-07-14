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
import { UserService } from '../../user/services/user.service';
import { CreateNotificationTemplateDto } from '../dto/create-notification-template.dto';
import { ListNotificationTemplatesQueryDto } from '../dto/list-notification-templates-query.dto';
import { NotificationTemplateResponseDto } from '../dto/notification-template-response.dto';
import { UpdateNotificationTemplateDto } from '../dto/update-notification-template.dto';
import { NotificationTemplateEntity } from '../infrastructure/entities/notification-template.entity';
import { NotificationTemplateRepository } from '../infrastructure/repositories/notification-template.repository';
import { validateTemplateVariables } from '../utils/template-renderer.util';

@Injectable()
export class NotificationTemplateService {
  private readonly logger = new Logger(NotificationTemplateService.name);

  constructor(
    private readonly notificationTemplateRepository: NotificationTemplateRepository,
    private readonly auditLogService: AuditLogService,
    private readonly userService: UserService,
  ) {}

  async create(
    dto: CreateNotificationTemplateDto,
    actor: AuditActor,
  ): Promise<NotificationTemplateResponseDto> {
    try {
      await this.ensureCodeIsAvailable(dto.code);
      this.ensureTemplateVariablesAreValid(dto.bodyHtml, dto.variablesJsonb);

      const saved = await this.notificationTemplateRepository.create(
        Object.assign(new NotificationTemplateEntity(), {
          ...dto,
          createdBy: actor.id,
          updatedBy: actor.id,
        }),
      );

      const response = await this.toResponse(saved);
      await this.auditLogService.recordChange({
        actor,
        module: 'job_portal_notifications',
        entityType: 'notification_template',
        entityId: response.id,
        action: AuditAction.CREATE,
        after: response,
      });

      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Create notification template');
    }
  }

  async findAll(
    query: ListNotificationTemplatesQueryDto,
  ): Promise<PaginatedResult<NotificationTemplateResponseDto>> {
    try {
      const page = query.page ?? 1;
      const limit = query.limit ?? 10;
      const { items, total } =
        await this.notificationTemplateRepository.findAllPaginated({
          page,
          limit,
          search: query.search,
          type: query.type,
          channel: query.channel,
          isActive: query.isActive,
          sortBy: query.sortBy,
          sortOrder: query.sortOrder,
        });

      const responses = await Promise.all(items.map((item) => this.toResponse(item)));
      return buildPaginatedResult(responses, total, page, limit);
    } catch (error) {
      handleModuleError(error, this.logger, 'List notification templates');
    }
  }

  async findById(id: string): Promise<NotificationTemplateResponseDto> {
    try {
      const template = await this.findByIdOrThrow(id);
      return this.toResponse(template);
    } catch (error) {
      handleModuleError(error, this.logger, 'Get notification template');
    }
  }

  async update(
    id: string,
    dto: UpdateNotificationTemplateDto,
    actor: AuditActor,
  ): Promise<NotificationTemplateResponseDto> {
    try {
      if (Object.keys(dto).length === 0) {
        throw new BadRequestException('At least one field must be provided');
      }

      const existing = await this.findByIdOrThrow(id);

      if (dto.code !== undefined) {
        await this.ensureCodeIsAvailable(dto.code, id);
      }

      const bodyHtml = dto.bodyHtml ?? existing.bodyHtml;
      const variablesJsonb = dto.variablesJsonb ?? existing.variablesJsonb;
      this.ensureTemplateVariablesAreValid(bodyHtml, variablesJsonb);

      await this.notificationTemplateRepository.update(id, {
        ...dto,
        updatedBy: actor.id,
        updatedAt: new Date(),
      });

      const updated = await this.findByIdOrThrow(id);
      const response = await this.toResponse(updated);
      await this.auditLogService.recordChange({
        actor,
        module: 'job_portal_notifications',
        entityType: 'notification_template',
        entityId: id,
        action: AuditAction.UPDATE,
        before: await this.toResponse(existing),
        after: response,
      });

      return response;
    } catch (error) {
      handleModuleError(error, this.logger, 'Update notification template');
    }
  }

  async delete(id: string, actor: AuditActor): Promise<void> {
    try {
      const existing = await this.findByIdOrThrow(id);
      await this.notificationTemplateRepository.softDelete(id, actor.id);
      await this.auditLogService.recordChange({
        actor,
        module: 'job_portal_notifications',
        entityType: 'notification_template',
        entityId: id,
        action: AuditAction.DELETE,
        before: await this.toResponse(existing),
      });
    } catch (error) {
      handleModuleError(error, this.logger, 'Delete notification template');
    }
  }

  private async findByIdOrThrow(id: string): Promise<NotificationTemplateEntity> {
    const entity = await this.notificationTemplateRepository.findById(id);
    if (!entity) {
      throwAppError(
        ErrorCode.NOTIFICATION_TEMPLATE_NOT_FOUND,
        'Notification template not found',
        { notificationTemplateId: id },
      );
    }

    return entity;
  }

  private async ensureCodeIsAvailable(
    code: string,
    currentId?: string,
  ): Promise<void> {
    const existing = await this.notificationTemplateRepository.findByCode(code);
    if (existing && existing.id !== currentId) {
      throwAppError(
        ErrorCode.NOTIFICATION_TEMPLATE_CODE_ALREADY_EXISTS,
        'A notification template with this code already exists',
        { code },
      );
    }
  }

  private ensureTemplateVariablesAreValid(
    template: string,
    variables: string[],
  ): void {
    const result = validateTemplateVariables(template, variables);
    if (result.missingFromDeclared.length || result.missingFromTemplate.length) {
      throwAppError(
        ErrorCode.NOTIFICATION_TEMPLATE_VARIABLES_INVALID,
        'Template variables do not match placeholders',
        result,
      );
    }
  }

  private async toResponse(
    entity: NotificationTemplateEntity,
  ): Promise<NotificationTemplateResponseDto> {
    const actorNames = await this.userService.findDisplayNamesByIds(
      [entity.createdBy, entity.updatedBy].filter(
        (value): value is string => Boolean(value),
      ),
    );

    return {
      id: entity.id,
      code: entity.code,
      name: entity.name,
      type: entity.type,
      channel: entity.channel,
      subject: entity.subject,
      bodyHtml: entity.bodyHtml,
      variablesJsonb: entity.variablesJsonb ?? [],
      isActive: entity.isActive,
      description: entity.description ?? undefined,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      createdBy: entity.createdBy ?? undefined,
      updatedBy: entity.updatedBy ?? undefined,
      createdByName: entity.createdBy ? actorNames[entity.createdBy] : undefined,
      updatedByName: entity.updatedBy ? actorNames[entity.updatedBy] : undefined,
    };
  }
}
