import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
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
import { ResponseMessage } from '../../../common/decorators/response-message.decorator';
import { SuperAdminGuard } from '../../../common/guards/super-admin.guard';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../../auth/strategies/jwt.strategy';
import { CreateRoleDto } from '../dto/create-role.dto';
import { PermissionTemplateResponseDto } from '../dto/permission-template-response.dto';
import { RoleQueryDto } from '../dto/role-query.dto';
import { RoleListResponseDto, RoleResponseDto, UpdateRoleResponseDto } from '../dto/role-response.dto';
import { UpdateRoleDto } from '../dto/update-role.dto';
import { UpdateRolePermissionsDto } from '../dto/update-role-permissions.dto';
import { PermissionTemplateService } from '../services/permission-template.service';
import { RoleService } from '../services/role.service';

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@ApiTags('roles')
@ApiBearerAuth()
@ApiCommonErrorResponses()
@UseGuards(JwtAuthGuard, SuperAdminGuard)
@Controller('roles')
export class RoleController {
  constructor(
    private readonly roleService: RoleService,
    private readonly permissionTemplateService: PermissionTemplateService,
  ) {}

  @Get('permission-template')
  @ResponseMessage('Permission template fetched successfully')
  @ApiOkResponse({ type: PermissionTemplateResponseDto })
  getPermissionTemplate(): PermissionTemplateResponseDto {
    return this.permissionTemplateService.getDefaultTemplate();
  }

  @Get()
  @ResponseMessage('Roles fetched successfully')
  @ApiOkResponse({ type: RoleListResponseDto })
  async findAll(@Query() query: RoleQueryDto): Promise<RoleListResponseDto> {
    return this.roleService.findAll(query);
  }

  @Get(':id')
  @ResponseMessage('Role fetched successfully')
  @ApiOkResponse({ type: RoleResponseDto })
  async findOne(@Param('id') id: string): Promise<RoleResponseDto> {
    return this.roleService.findById(id);
  }

  @Post()
  @ResponseMessage('Role created successfully')
  @ApiCreatedResponse({ type: RoleResponseDto })
  async create(
    @Body() createRoleDto: CreateRoleDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<RoleResponseDto> {
    return this.roleService.create(createRoleDto, request.user);
  }

  @Patch(':id')
  @ResponseMessage('Role updated successfully')
  @ApiOkResponse({ type: RoleResponseDto })
  async update(
    @Param('id') id: string,
    @Body() updateRoleDto: UpdateRoleDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<RoleResponseDto> {
    return this.roleService.update(id, updateRoleDto, request.user);
  }

  @Patch(':id/permissions')
  @ResponseMessage('Role permissions updated and applied to assigned users')
  @ApiOkResponse({ type: UpdateRoleResponseDto })
  async updatePermissionsAndOverrideUsers(
    @Param('id') id: string,
    @Body() dto: UpdateRolePermissionsDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<UpdateRoleResponseDto> {
    return this.roleService.updatePermissionsAndOverrideUsers(
      id,
      dto,
      request.user,
    );
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Role deleted successfully')
  @ApiOkResponse({ schema: { example: { message: 'Role deleted successfully', data: {} } } })
  async delete(
    @Param('id') id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    await this.roleService.delete(id, request.user);
  }
}
