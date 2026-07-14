import {
  Get,
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Patch,
  Param,
  ParseFilePipe,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { Request, Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiCommonErrorResponses } from '../../../../common/decorators/api-error-responses.decorator';
import { RequirePermissions } from '../../../../common/decorators/permissions.decorator';
import { createAppException } from '../../../../common/errors/app-error';
import { ErrorCode } from '../../../../common/errors/error-code.enum';
import { PermissionsGuard } from '../../../../common/guards/permissions.guard';
import { JobPortalPermissions } from '../../../../common/permissions/job-portal.permissions';
import { JwtAuthGuard } from '../../../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../../../auth/strategies/jwt.strategy';
import { AssignCandidateAssigneesDto } from '../dto/assign-candidate-assignees.dto';
import {
  CreateCandidateDto,
  CreateCandidateMultipartDto,
} from '../dto/create-candidate.dto';
import { CandidateQueryDto } from '../dto/candidate-query.dto';
import { GrantCandidateSecureAccessDto } from '../dto/grant-candidate-secure-access.dto';
import { ReplaceCandidateSecureAccessDto } from '../dto/grant-candidate-secure-access.dto';
import {
  CandidateAssignmentBatchSuccessResponseDto,
  CandidateDeleteSuccessResponseDto,
  CandidateDetailSuccessResponseDto,
  CandidateListSuccessResponseDto,
  CandidateSecureAccessSuccessResponseDto,
  CandidateSuccessResponseDto,
} from '../dto/candidate-success-response.dto';
import { UpdateCandidateAssigneesSuccessResponseDto } from '../dto/candidate-assignment-response.dto';
import {
  UpdateCandidateDto,
  UpdateCandidateMultipartDto,
} from '../dto/update-candidate.dto';
import { UpdateCandidateAssigneesDto } from '../dto/update-candidate-assignees.dto';
import {
  CandidateUploadFile,
  candidateFileStorage,
} from '../infrastructure/upload/candidate-upload.helper';
import { CandidateService } from '../services/candidate.service';

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@ApiTags('job-portal')
@ApiBearerAuth()
@ApiCommonErrorResponses()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('job-portal/candidates')
export class CandidateController {
  constructor(private readonly candidateService: CandidateService) {}

  @Get()
  @RequirePermissions(JobPortalPermissions.CANDIDATES_READ)
  @ApiOperation({ summary: 'Retrieve paginated candidates' })
  @ApiOkResponse({ type: CandidateListSuccessResponseDto })
  async getCandidates(
    @Query() candidateQueryDto: CandidateQueryDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<CandidateListSuccessResponseDto> {
    const data = await this.candidateService.findAll(
      candidateQueryDto,
      request.user,
    );

    return {
      message: 'Candidates retrieved successfully',
      data,
    };
  }

  @Get(':id')
  @RequirePermissions(JobPortalPermissions.CANDIDATES_READ)
  @ApiOperation({ summary: 'Retrieve a single candidate by id' })
  @ApiOkResponse({ type: CandidateDetailSuccessResponseDto })
  async getCandidateById(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<CandidateDetailSuccessResponseDto> {
    const data = await this.candidateService.findById(id, request.user);

    return {
      message: 'Candidate retrieved successfully',
      data,
    };
  }

  @Get(':id/resume')
  @RequirePermissions(JobPortalPermissions.CANDIDATES_READ)
  @ApiOperation({ summary: 'Retrieve candidate resume by id' })
  @ApiParam({
    name: 'id',
    description: 'Candidate UUID',
    example: 'fca8f4c1-90f0-4e18-93d7-cc91838cdb32',
  })
  @ApiProduces('application/pdf')
  @ApiOkResponse({
    description: 'Resume PDF',
    content: {
      'application/pdf': {
        schema: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  async getCandidateResume(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() request: AuthenticatedRequest,
    @Res() response: Response,
  ): Promise<void> {
    const { fileName, resolvedPath } = await this.candidateService.getResumeById(
      id,
      request.user,
    );

    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader('Accept-Ranges', 'bytes');
    response.setHeader('Cache-Control', 'private, max-age=0, must-revalidate');
    response.setHeader(
      'Content-Disposition',
      `inline; filename="${fileName}"`,
    );
    response.sendFile(resolvedPath);
  }

  @Post()
  @RequirePermissions(JobPortalPermissions.CANDIDATES_CREATE)
  @UseInterceptors(FileInterceptor('file', { storage: candidateFileStorage }))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Create a candidate' })
  @ApiBody({ type: CreateCandidateMultipartDto })
  @ApiCreatedResponse({ type: CandidateSuccessResponseDto })
  async create(
    @Body() createCandidateDto: CreateCandidateDto,
    @Req() request: AuthenticatedRequest,
    @UploadedFile(
      new ParseFilePipe({
        fileIsRequired: true,
        exceptionFactory: () =>
          createAppException(
            ErrorCode.CANDIDATE_FILE_REQUIRED,
            'Candidate resume file is required',
          ),
      }),
    )
    file: CandidateUploadFile,
  ): Promise<CandidateSuccessResponseDto> {
    const data = await this.candidateService.create(
      createCandidateDto,
      request.user,
      file,
    );

    return {
      message: 'Candidate created successfully',
      data,
    };
  }

  @Post(':candidateId/assignees')
  @RequirePermissions(JobPortalPermissions.CANDIDATES_UPDATE)
  @ApiOperation({
    summary:
      'Create one or more candidate assignee records for a specific board',
  })
  @ApiParam({
    name: 'candidateId',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiCreatedResponse({ type: CandidateAssignmentBatchSuccessResponseDto })
  async assignAssignees(
    @Param('candidateId', new ParseUUIDPipe({ version: '4' }))
    candidateId: string,
    @Body() assignCandidateAssigneesDto: AssignCandidateAssigneesDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<CandidateAssignmentBatchSuccessResponseDto> {
    const data = await this.candidateService.assignAssignees(
      candidateId,
      assignCandidateAssigneesDto,
      request.user,
    );

    return {
      message: 'Candidate assignees processed successfully',
      data,
    };
  }

  @Patch(':candidateId/assignees')
  @RequirePermissions(JobPortalPermissions.CANDIDATES_UPDATE)
  @ApiOperation({ summary: 'Replace candidate assignees for a board' })
  @ApiParam({
    name: 'candidateId',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiOkResponse({ type: UpdateCandidateAssigneesSuccessResponseDto })
  async updateAssignees(
    @Param('candidateId', new ParseUUIDPipe({ version: '4' }))
    candidateId: string,
    @Body() updateCandidateAssigneesDto: UpdateCandidateAssigneesDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<UpdateCandidateAssigneesSuccessResponseDto> {
    const data = await this.candidateService.updateAssignees(
      candidateId,
      updateCandidateAssigneesDto,
      request.user,
    );

    return {
      message: 'Candidate assignees updated successfully',
      data,
    };
  }

  @Patch(':id')
  @RequirePermissions(JobPortalPermissions.CANDIDATES_UPDATE)
  @UseInterceptors(FileInterceptor('file', { storage: candidateFileStorage }))
  @ApiConsumes('application/json', 'multipart/form-data')
  @ApiOperation({ summary: 'Partially update a candidate' })
  @ApiBody({ type: UpdateCandidateMultipartDto })
  @ApiOkResponse({ type: CandidateSuccessResponseDto })
  async update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() updateCandidateDto: UpdateCandidateDto,
    @Req() request: AuthenticatedRequest,
    @UploadedFile() file?: CandidateUploadFile,
  ): Promise<CandidateSuccessResponseDto> {
    const data = await this.candidateService.update(
      id,
      updateCandidateDto,
      request.user,
      file,
    );

    return {
      message: 'Candidate updated successfully',
      data,
    };
  }

  @Post(':candidateId/secure-access')
  @RequirePermissions('job_portal.candidates.grant_secure_access')
  @ApiOperation({ summary: 'Grant secure candidate access to selected users' })
  @ApiParam({
    name: 'candidateId',
    description: 'Candidate UUID',
    example: 'fca8f4c1-90f0-4e18-93d7-cc91838cdb32',
  })
  @ApiBody({ type: GrantCandidateSecureAccessDto })
  @ApiCreatedResponse({ type: CandidateSecureAccessSuccessResponseDto })
  async grantCandidateSecureAccess(
    @Param('candidateId', new ParseUUIDPipe({ version: '4' }))
    candidateId: string,
    @Body() grantCandidateSecureAccessDto: GrantCandidateSecureAccessDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<CandidateSecureAccessSuccessResponseDto> {
    const data = await this.candidateService.grantSecureAccess(
      candidateId,
      grantCandidateSecureAccessDto,
      request.user,
    );

    return {
      message: 'Candidate secure access granted successfully',
      data,
    };
  }

  @Patch(':candidateId/secure-access')
  @RequirePermissions('job_portal.candidates.grant_secure_access')
  @ApiOperation({
    summary: 'Replace secure candidate access for selected users',
  })
  @ApiParam({
    name: 'candidateId',
    description: 'Candidate UUID',
    example: 'fca8f4c1-90f0-4e18-93d7-cc91838cdb32',
  })
  @ApiBody({ type: ReplaceCandidateSecureAccessDto })
  @ApiOkResponse({ type: CandidateSecureAccessSuccessResponseDto })
  async replaceCandidateSecureAccess(
    @Param('candidateId', new ParseUUIDPipe({ version: '4' }))
    candidateId: string,
    @Body() replaceCandidateSecureAccessDto: ReplaceCandidateSecureAccessDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<CandidateSecureAccessSuccessResponseDto> {
    const data = await this.candidateService.replaceSecureAccess(
      candidateId,
      replaceCandidateSecureAccessDto,
      request.user,
    );

    return {
      message: 'Candidate secure access updated successfully',
      data,
    };
  }

  @Delete(':id')
  @RequirePermissions(JobPortalPermissions.CANDIDATES_DELETE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft delete a candidate' })
  @ApiOkResponse({ type: CandidateDeleteSuccessResponseDto })
  async delete(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<CandidateDeleteSuccessResponseDto> {
    await this.candidateService.delete(id, request.user);

    return {
      message: 'Candidate deleted successfully',
      data: null,
    };
  }
}
