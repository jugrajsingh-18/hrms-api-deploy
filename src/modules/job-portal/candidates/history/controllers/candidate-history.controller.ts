import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ApiCommonErrorResponses } from '../../../../../common/decorators/api-error-responses.decorator';
import { RequirePermissions } from '../../../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../../../../common/guards/permissions.guard';
import { JobPortalPermissions } from '../../../../../common/permissions/job-portal.permissions';
import { JwtAuthGuard } from '../../../../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../../../../auth/strategies/jwt.strategy';
import { CandidateHistoryQueryDto } from '../dto/candidate-history-query.dto';
import {
  CandidateHistoryListSuccessResponseDto,
  CandidateHistorySuccessResponseDto,
} from '../dto/candidate-history-response.dto';
import { CreateCandidateHistoryDto } from '../dto/create-candidate-history.dto';
import { CandidateHistoryService } from '../services/candidate-history.service';

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@ApiTags('job-portal')
@ApiBearerAuth()
@ApiCommonErrorResponses()
@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CandidateHistoryController {
  constructor(
    private readonly candidateHistoryService: CandidateHistoryService,
  ) {}

  @Post('job-portal/candidates/:candidateId/history')
  @RequirePermissions(JobPortalPermissions.CANDIDATES_UPDATE)
  @ApiOperation({ summary: 'Create a history event for a candidate' })
  @ApiParam({
    name: 'candidateId',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiBody({ type: CreateCandidateHistoryDto })
  @ApiCreatedResponse({ type: CandidateHistorySuccessResponseDto })
  async create(
    @Param('candidateId', new ParseUUIDPipe({ version: '4' }))
    candidateId: string,
    @Body() createCandidateHistoryDto: CreateCandidateHistoryDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<CandidateHistorySuccessResponseDto> {
    const data = await this.candidateHistoryService.create(
      candidateId,
      createCandidateHistoryDto,
      request.user,
    );

    return {
      message: 'Candidate history event created successfully',
      data,
    };
  }

  @Get('job-portal/candidates/:candidateId/history')
  @RequirePermissions(JobPortalPermissions.CANDIDATES_READ)
  @ApiOperation({ summary: 'Retrieve history events for a candidate' })
  @ApiParam({
    name: 'candidateId',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiOkResponse({ type: CandidateHistoryListSuccessResponseDto })
  async findAllByCandidateId(
    @Param('candidateId', new ParseUUIDPipe({ version: '4' }))
    candidateId: string,
    @Query() candidateHistoryQueryDto: CandidateHistoryQueryDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<CandidateHistoryListSuccessResponseDto> {
    const data = await this.candidateHistoryService.findAllByCandidateId(
      candidateId,
      candidateHistoryQueryDto,
      request.user,
    );

    return {
      message: 'Candidate history events retrieved successfully',
      data,
    };
  }

  @Get('job-portal/candidate-history')
  @RequirePermissions(JobPortalPermissions.CANDIDATES_READ)
  @ApiOperation({
    summary: 'Retrieve candidate history events across the Job Portal',
  })
  @ApiOkResponse({ type: CandidateHistoryListSuccessResponseDto })
  async findAll(
    @Query() candidateHistoryQueryDto: CandidateHistoryQueryDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<CandidateHistoryListSuccessResponseDto> {
    const data = await this.candidateHistoryService.findAll(
      candidateHistoryQueryDto,
      request.user,
    );

    return {
      message: 'Candidate history events retrieved successfully',
      data,
    };
  }
}
