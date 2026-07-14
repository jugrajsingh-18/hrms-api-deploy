import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ApiCommonErrorResponses } from '../../../../common/decorators/api-error-responses.decorator';
import { RequirePermissions } from '../../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../../../common/guards/permissions.guard';
import { JwtAuthGuard } from '../../../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../../../auth/strategies/jwt.strategy';
import { CreateJobOpeningDto } from '../dto/create-job-opening.dto';
import { JobOpeningFilterDto } from '../dto/job-opening-filter.dto';
import {
  JobOpeningDeleteSuccessResponseDto,
  JobOpeningListSuccessResponseDto,
  JobOpeningSuccessResponseDto,
} from '../dto/job-opening-success-response.dto';
import { UpdateJobOpeningDto } from '../dto/update-job-opening.dto';
import { JobOpeningService } from '../services/job-opening.service';

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@ApiTags('job-portal')
@ApiBearerAuth()
@ApiCommonErrorResponses()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('job-portal/job-opening')
export class JobOpeningController {
  constructor(private readonly jobOpeningService: JobOpeningService) {}

  @Get()
  @RequirePermissions('job_portal.jobs.read')
  @ApiOperation({ summary: 'Retrieve paginated job openings' })
  @ApiOkResponse({ type: JobOpeningListSuccessResponseDto })
  async getJobOpenings(
    @Query() jobOpeningFilterDto: JobOpeningFilterDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<JobOpeningListSuccessResponseDto> {
    const data = await this.jobOpeningService.findAll(
      jobOpeningFilterDto,
      request.user,
    );
    return {
      message: 'Job openings retrieved successfully',
      data,
    };
  }

  @Get(':id')
  @RequirePermissions('job_portal.jobs.read')
  @ApiOperation({ summary: 'Retrieve a single job opening by id' })
  @ApiOkResponse({ type: JobOpeningSuccessResponseDto })
  async getJobOpeningById(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<JobOpeningSuccessResponseDto> {
    const data = await this.jobOpeningService.findById(id, request.user);
    return {
      message: 'Job opening retrieved successfully',
      data,
    };
  }

  @Post()
  @RequirePermissions('job_portal.jobs.create')
  @ApiOperation({ summary: 'Create a job opening' })
  @ApiCreatedResponse({ type: JobOpeningSuccessResponseDto })
  async create(
    @Body() createJobOpeningDto: CreateJobOpeningDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<JobOpeningSuccessResponseDto> {
    const data = await this.jobOpeningService.create(
      createJobOpeningDto,
      request.user,
    );
    return {
      message: 'Job opening created successfully',
      data,
    };
  }

  @Patch(':id')
  @RequirePermissions('job_portal.jobs.update')
  @ApiOperation({ summary: 'Partially update a job opening' })
  @ApiOkResponse({ type: JobOpeningSuccessResponseDto })
  async update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() updateJobOpeningDto: UpdateJobOpeningDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<JobOpeningSuccessResponseDto> {
    const data = await this.jobOpeningService.update(
      id,
      updateJobOpeningDto,
      request.user,
    );
    return {
      message: 'Job opening updated successfully',
      data,
    };
  }

  @Delete(':id')
  @RequirePermissions('job_portal.jobs.delete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft delete a job opening' })
  @ApiOkResponse({ type: JobOpeningDeleteSuccessResponseDto })
  async delete(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<JobOpeningDeleteSuccessResponseDto> {
    await this.jobOpeningService.delete(id, request.user);
    return {
      message: 'Job opening deleted successfully',
      data: null,
    };
  }
}
