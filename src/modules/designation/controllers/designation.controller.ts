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
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ApiCommonErrorResponses } from '../../../common/decorators/api-error-responses.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { ResponseMessage } from '../../../common/decorators/response-message.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../../auth/strategies/jwt.strategy';
import { CreateDesignationDto } from '../dto/create-designation.dto';
import { DesignationResponseDto } from '../dto/designation-response.dto';
import { ListDesignationsQueryDto } from '../dto/list-designations-query.dto';
import { PaginatedDesignationResponseDto } from '../dto/paginated-designation-response.dto';
import { UpdateDesignationDto } from '../dto/update-designation.dto';
import { DesignationService } from '../services/designation.service';

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@ApiTags('designations')
@ApiBearerAuth()
@ApiCommonErrorResponses()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('designations')
export class DesignationController {
  constructor(private readonly designationService: DesignationService) {}

  @Get()
  @RequirePermissions('people.designations.read')
  @ResponseMessage('Designations fetched successfully')
  @ApiOkResponse({ type: PaginatedDesignationResponseDto })
  async findAll(
    @Query() query: ListDesignationsQueryDto,
  ): Promise<PaginatedDesignationResponseDto> {
    return this.designationService.findAll(query);
  }

  @Get(':id')
  @RequirePermissions('people.designations.read')
  @ResponseMessage('Designation fetched successfully')
  @ApiOkResponse({ type: DesignationResponseDto })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DesignationResponseDto> {
    return this.designationService.findById(id);
  }

  @Post()
  @RequirePermissions('people.designations.create')
  @ResponseMessage('Designation created successfully')
  @ApiCreatedResponse({ type: DesignationResponseDto })
  async create(
    @Body() createDesignationDto: CreateDesignationDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<DesignationResponseDto> {
    return this.designationService.create(createDesignationDto, request.user);
  }

  @Patch(':id')
  @RequirePermissions('people.designations.update')
  @ResponseMessage('Designation updated successfully')
  @ApiOkResponse({ type: DesignationResponseDto })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDesignationDto: UpdateDesignationDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<DesignationResponseDto> {
    return this.designationService.update(
      id,
      updateDesignationDto,
      request.user,
    );
  }

  @Delete(':id')
  @RequirePermissions('people.designations.delete')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Designation deleted successfully')
  @ApiOkResponse({
    schema: {
      example: { message: 'Designation deleted successfully', data: {} },
    },
  })
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    await this.designationService.delete(id, request.user);
  }
}
