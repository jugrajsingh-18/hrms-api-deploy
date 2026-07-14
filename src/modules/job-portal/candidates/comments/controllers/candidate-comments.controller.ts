import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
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
import { CandidateCommentQueryDto } from '../dto/candidate-comment-query.dto';
import {
  CandidateCommentDeleteSuccessResponseDto,
  CandidateCommentListSuccessResponseDto,
  CandidateCommentSuccessResponseDto,
} from '../dto/candidate-comment-response.dto';
import { CreateCandidateCommentDto } from '../dto/create-candidate-comment.dto';
import { UpdateCandidateCommentDto } from '../dto/update-candidate-comment.dto';
import { CandidateCommentsService } from '../services/candidate-comments.service';

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@ApiTags('job-portal')
@ApiBearerAuth()
@ApiCommonErrorResponses()
@Controller('job-portal/candidates/:candidateId/comments')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CandidateCommentsController {
  constructor(
    private readonly candidateCommentsService: CandidateCommentsService,
  ) {}

  @Post()
  @RequirePermissions(JobPortalPermissions.CANDIDATES_UPDATE)
  @ApiOperation({ summary: 'Create a comment for a candidate' })
  @ApiParam({
    name: 'candidateId',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiBody({ type: CreateCandidateCommentDto })
  @ApiCreatedResponse({ type: CandidateCommentSuccessResponseDto })
  async create(
    @Param('candidateId', new ParseUUIDPipe({ version: '4' }))
    candidateId: string,
    @Body() createCandidateCommentDto: CreateCandidateCommentDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<CandidateCommentSuccessResponseDto> {
    const data = await this.candidateCommentsService.create(
      candidateId,
      createCandidateCommentDto,
      request.user,
    );

    return {
      message: 'Candidate comment created successfully',
      data,
    };
  }

  @Get()
  @RequirePermissions(JobPortalPermissions.CANDIDATES_READ)
  @ApiOperation({ summary: 'Retrieve comments for a candidate' })
  @ApiParam({
    name: 'candidateId',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiOkResponse({ type: CandidateCommentListSuccessResponseDto })
  async findAll(
    @Param('candidateId', new ParseUUIDPipe({ version: '4' }))
    candidateId: string,
    @Query() candidateCommentQueryDto: CandidateCommentQueryDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<CandidateCommentListSuccessResponseDto> {
    const data = await this.candidateCommentsService.findAllByCandidateId(
      candidateId,
      candidateCommentQueryDto,
      request.user,
    );

    return {
      message: 'Candidate comments retrieved successfully',
      data,
    };
  }

  @Get(':commentId')
  @RequirePermissions(JobPortalPermissions.CANDIDATES_READ)
  @ApiOperation({ summary: 'Retrieve a single candidate comment' })
  @ApiParam({
    name: 'candidateId',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiParam({
    name: 'commentId',
    type: String,
    format: 'uuid',
    example: '4f8bc2ed-8e07-4ad1-8604-69c72c78a1cf',
  })
  @ApiOkResponse({ type: CandidateCommentSuccessResponseDto })
  async findById(
    @Param('candidateId', new ParseUUIDPipe({ version: '4' }))
    candidateId: string,
    @Param('commentId', new ParseUUIDPipe({ version: '4' }))
    commentId: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<CandidateCommentSuccessResponseDto> {
    const data = await this.candidateCommentsService.findById(
      candidateId,
      commentId,
      request.user,
    );

    return {
      message: 'Candidate comment retrieved successfully',
      data,
    };
  }

  @Patch(':commentId')
  @RequirePermissions(JobPortalPermissions.CANDIDATES_UPDATE)
  @ApiOperation({ summary: 'Update a candidate comment' })
  @ApiParam({
    name: 'candidateId',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiParam({
    name: 'commentId',
    type: String,
    format: 'uuid',
    example: '4f8bc2ed-8e07-4ad1-8604-69c72c78a1cf',
  })
  @ApiBody({ type: UpdateCandidateCommentDto })
  @ApiOkResponse({ type: CandidateCommentSuccessResponseDto })
  async update(
    @Param('candidateId', new ParseUUIDPipe({ version: '4' }))
    candidateId: string,
    @Param('commentId', new ParseUUIDPipe({ version: '4' }))
    commentId: string,
    @Body() updateCandidateCommentDto: UpdateCandidateCommentDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<CandidateCommentSuccessResponseDto> {
    const data = await this.candidateCommentsService.update(
      candidateId,
      commentId,
      updateCandidateCommentDto,
      request.user,
    );

    return {
      message: 'Candidate comment updated successfully',
      data,
    };
  }

  @Delete(':commentId')
  @RequirePermissions(JobPortalPermissions.CANDIDATES_UPDATE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft delete a candidate comment' })
  @ApiParam({
    name: 'candidateId',
    type: String,
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiParam({
    name: 'commentId',
    type: String,
    format: 'uuid',
    example: '4f8bc2ed-8e07-4ad1-8604-69c72c78a1cf',
  })
  @ApiOkResponse({ type: CandidateCommentDeleteSuccessResponseDto })
  async delete(
    @Param('candidateId', new ParseUUIDPipe({ version: '4' }))
    candidateId: string,
    @Param('commentId', new ParseUUIDPipe({ version: '4' }))
    commentId: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<CandidateCommentDeleteSuccessResponseDto> {
    await this.candidateCommentsService.delete(
      candidateId,
      commentId,
      request.user,
    );

    return {
      message: 'Candidate comment deleted successfully',
      data: null,
    };
  }
}
