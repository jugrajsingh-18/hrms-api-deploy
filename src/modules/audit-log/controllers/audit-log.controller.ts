import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ApiCommonErrorResponses } from '../../../common/decorators/api-error-responses.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { ResponseMessage } from '../../../common/decorators/response-message.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { AuditLogQueryDto } from '../dto/audit-log-query.dto';
import { AuditLogListResponseDto } from '../dto/audit-log-response.dto';
import { AuditLogService } from '../services/audit-log.service';

@ApiTags('audit-logs')
@ApiBearerAuth()
@ApiCommonErrorResponses()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('audit-logs')
export class AuditLogController {
  constructor(private readonly auditLogService: AuditLogService) {}

  @Get()
  @RequirePermissions('audit_logs.logs.read')
  @ResponseMessage('Audit logs fetched successfully')
  @ApiOkResponse({ type: AuditLogListResponseDto })
  async findAll(
    @Query() query: AuditLogQueryDto,
  ): Promise<AuditLogListResponseDto> {
    return this.auditLogService.findAll(query);
  }
}
