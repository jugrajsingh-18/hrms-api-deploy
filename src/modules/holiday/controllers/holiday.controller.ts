import {
  Controller,
  Post,
  Body,
  UseGuards,
  Req,
  Get,
  Param,
  Query,
  ParseUUIDPipe,
  Patch,
  Delete,
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';
import {
  CreateHolidayDto,
  HolidayResponseDto,
} from '../dto/create-holiday.dto';
import { Request } from 'express';
import { HolidayService } from '../service/holiday.service';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { RequirePermissions } from 'src/common/decorators/permissions.decorator';
import { PermissionsGuard } from 'src/common/guards/permissions.guard';
import { LeaveManagementPermissions } from 'src/common/permissions/leave-management.permissions';
import {
  HolidayListResponseDto,
  HolidayQueryDto,
} from '../dto/holiday-query.dto';
import { ResponseMessage } from 'src/common/decorators/response-message.decorator';
import { AuthenticatedUser } from 'src/modules/auth/strategies/jwt.strategy';
import { UpdateHolidayDto } from '../dto/update-holiday.dto';
import { UserEntity } from 'src/modules/user/infrastructure/entities/user.entity';
import {
  BulkCreateHolidayDto,
  BulkHolidayResponseDto,
} from '../dto/bulk-holiday.dto';
import { GenerateHolidayCalendarDto } from '../dto/generate-holiday.dto';
import { UpdateBulkHolidayStatusDto } from 'src/modules/holiday/dto/bulk-holiday-status.dto';
import { DeleteBulkHolidayDto } from '../dto/bulk-delete-holiday.dto';

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@ApiTags('Holidays')
@ApiBearerAuth()
@Controller('holidays')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class HolidayController {
  constructor(private readonly holidayService: HolidayService) {}

  @Post()
  @RequirePermissions(LeaveManagementPermissions.HOLIDAY_CREATE)
  @ApiCreatedResponse({ type: HolidayResponseDto })
  @ResponseMessage('Holiday created successfully')
  async create(
    @Body() createHolidayDto: CreateHolidayDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<HolidayResponseDto> {
    return this.holidayService.create(createHolidayDto, req.user);
  }

  @Get()
  @RequirePermissions(LeaveManagementPermissions.HOLIDAY_READ)
  @ApiCreatedResponse({ type: HolidayListResponseDto })
  async getAllHolidays(
    @Query() query: HolidayQueryDto,
  ): Promise<HolidayListResponseDto> {
    return await this.holidayService.getAllHolidays(query);
  }

  @Get('calendar/:year')
  @RequirePermissions(LeaveManagementPermissions.HOLIDAY_READ)
  @ApiParam({ name: 'year', type: 'number', example: 2026 })
  @ApiOkResponse({ type: [HolidayResponseDto] })
  @ResponseMessage('Holiday calendar fetched successfully')
  async getCalendarByYear(
    @Param('year', ParseIntPipe) year: number,
    @Req() req: AuthenticatedRequest,
  ): Promise<HolidayResponseDto[]> {
    return this.holidayService.getCalendarByYear(year, req.user);
  }

  @Get(':id')
  @RequirePermissions(LeaveManagementPermissions.HOLIDAY_READ)
  @ApiCreatedResponse({ type: HolidayResponseDto })
  async getHolidayById(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<HolidayResponseDto | null> {
    return this.holidayService.getHolidayById(id);
  }

  @Patch(':id')
  @RequirePermissions(LeaveManagementPermissions.HOLIDAY_UPDATE)
  @ApiOkResponse({ type: HolidayResponseDto })
  @ResponseMessage('Holiday updated successfully')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateHolidayDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<HolidayResponseDto> {
    return this.holidayService.update(id, dto, req.user);
  }

  @Delete('bulk')
  @RequirePermissions(LeaveManagementPermissions.HOLIDAY_DELETE)
  @ResponseMessage('Bulk delete processed successfully')
  @ApiResponse({
    status: 200,
    description: 'Bulk delete processed successfully',
  })
  async bulkDelete(@Body() dto: DeleteBulkHolidayDto, @Req() req: any) {
    const actor = {
      id: req.user.id,
      email: req.user.email,
      name: req.user.name || 'Unknown',
    };

    return this.holidayService.bulkDelete(dto, actor);
  }

  @Delete(':id')
  @RequirePermissions(LeaveManagementPermissions.HOLIDAY_DELETE)
  @ResponseMessage('Holiday deleted successfully')
  @ApiResponse({ status: 404, description: 'Holiday not found' })
  @ApiResponse({ status: 403, description: 'Cannot delete a past holiday' })
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ): Promise<void> {
    const user = req.user as UserEntity;
    const actor = {
      id: user.id,
      email: user.workEmail,
      name: user.username,
    };

    await this.holidayService.delete(id, actor);
  }

  @Post('bulk')
  @RequirePermissions(LeaveManagementPermissions.HOLIDAY_CREATE)
  @ApiCreatedResponse({ type: BulkHolidayResponseDto })
  async bulkCreate(
    @Body() dto: BulkCreateHolidayDto,
    @Req() req: Request,
  ): Promise<BulkHolidayResponseDto> {
    const user = req.user as UserEntity;
    const actor = { id: user.id, email: user.workEmail, name: user.username };
    return this.holidayService.bulkCreate(dto, actor);
  }

  @Post('duplicate-year')
  @RequirePermissions(LeaveManagementPermissions.HOLIDAY_CREATE)
  async duplicateYear(
    @Body() dto: GenerateHolidayCalendarDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.holidayService.duplicateHolidaysFromYear(
      dto.sourceYear,
      dto.targetYear,
      dto.overwriteExisting,
      dto.fetchFromCalendarApi,
      dto.countryCode,
      req.user,
    );
  }

  @Patch('bulk/status')
  @RequirePermissions(LeaveManagementPermissions.HOLIDAY_UPDATE)
  @ResponseMessage('Bulk status update processed successfully')
  @ApiResponse({
    status: 200,
    description: 'Status update processed successfully',
  })
  async bulkUpdateStatus(
    @Body() dto: UpdateBulkHolidayStatusDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.holidayService.bulkUpdateStatus(dto, req.user);
  }
}
