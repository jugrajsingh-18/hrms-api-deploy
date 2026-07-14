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
import { CreateDepartmentDto } from '../dto/create-department.dto';
import { DepartmentResponseDto } from '../dto/department-response.dto';
import { ListDepartmentsQueryDto } from '../dto/list-departments-query.dto';
import { PaginatedDepartmentResponseDto } from '../dto/paginated-department-response.dto';
import { UpdateDepartmentDto } from '../dto/update-department.dto';
import { DepartmentService } from '../services/department.service';

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@ApiTags('departments')
@ApiBearerAuth()
@ApiCommonErrorResponses()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('departments')
export class DepartmentController {
  constructor(private readonly departmentService: DepartmentService) {}

  @Get()
  @RequirePermissions('people.departments.read')
  @ResponseMessage('Departments fetched successfully')
  @ApiOkResponse({ type: PaginatedDepartmentResponseDto })
  async findAll(
    @Query() query: ListDepartmentsQueryDto,
  ): Promise<PaginatedDepartmentResponseDto> {
    return this.departmentService.findAll(query);
  }

  @Get(':id')
  @RequirePermissions('people.departments.read')
  @ResponseMessage('Department fetched successfully')
  @ApiOkResponse({ type: DepartmentResponseDto })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DepartmentResponseDto> {
    return this.departmentService.findById(id);
  }

  @Post()
  @RequirePermissions('people.departments.create')
  @ResponseMessage('Department created successfully')
  @ApiCreatedResponse({ type: DepartmentResponseDto })
  async create(
    @Body() createDepartmentDto: CreateDepartmentDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<DepartmentResponseDto> {
    return this.departmentService.create(createDepartmentDto, request.user);
  }

  @Patch(':id')
  @RequirePermissions('people.departments.update')
  @ResponseMessage('Department updated successfully')
  @ApiOkResponse({ type: DepartmentResponseDto })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDepartmentDto: UpdateDepartmentDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<DepartmentResponseDto> {
    return this.departmentService.update(id, updateDepartmentDto, request.user);
  }

  @Delete(':id')
  @RequirePermissions('people.departments.delete')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Department deleted successfully')
  @ApiOkResponse({
    schema: { example: { message: 'Department deleted successfully', data: {} } },
  })
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    await this.departmentService.delete(id, request.user);
  }
}
