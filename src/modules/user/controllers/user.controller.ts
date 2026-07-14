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
  Put,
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
import {
  ReplaceUserRolesDto,
  UserEffectivePermissionsResponseDto,
  UserRoleAssignmentsResponseDto,
} from '../../role/dto/role-assignment.dto';
import { RolePermissionService } from '../../role/services/role-permission.service';
import { CreateUserDto } from '../dto/create-user.dto';
import { UpdateUserDto } from '../dto/update-user.dto';
import { UserQueryDto } from '../dto/user-query.dto';
import { UserListResponseDto, UserResponseDto } from '../dto/user-response.dto';
import { UserService } from '../services/user.service';

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@ApiTags('users')
@ApiBearerAuth()
@ApiCommonErrorResponses()
@Controller('users')
export class UserController {
  constructor(
    private readonly userService: UserService,
    private readonly rolePermissionService: RolePermissionService,
  ) {}

  @Get()
  @UseGuards(JwtAuthGuard, SuperAdminGuard)
  @ResponseMessage('Users fetched successfully')
  @ApiOkResponse({ type: UserListResponseDto })
  async findAll(@Query() query: UserQueryDto): Promise<UserListResponseDto> {
    return this.userService.findAll(query);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Profile fetched successfully')
  @ApiOkResponse({ type: UserResponseDto })
  async me(@Req() request: AuthenticatedRequest): Promise<UserResponseDto> {
    return this.userService.findMe(request.user.id);
  }

  @Get('me/permissions')
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Permissions fetched successfully')
  @ApiOkResponse({ type: UserEffectivePermissionsResponseDto })
  async myPermissions(
    @Req() request: AuthenticatedRequest,
  ): Promise<UserEffectivePermissionsResponseDto> {
    return this.rolePermissionService.getEffectivePermissions(request.user.id);
  }

  @Get(':id/roles')
  @UseGuards(JwtAuthGuard, SuperAdminGuard)
  @ResponseMessage('User roles fetched successfully')
  @ApiOkResponse({ type: UserRoleAssignmentsResponseDto })
  async findUserRoles(
    @Param('id') id: string,
  ): Promise<UserRoleAssignmentsResponseDto> {
    return this.rolePermissionService.getUserRoleAssignments(id);
  }

  @Put(':id/roles')
  @UseGuards(JwtAuthGuard, SuperAdminGuard)
  @ResponseMessage('User roles updated successfully')
  @ApiOkResponse({ type: UserRoleAssignmentsResponseDto })
  async replaceUserRoles(
    @Param('id') id: string,
    @Body() replaceUserRolesDto: ReplaceUserRolesDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<UserRoleAssignmentsResponseDto> {
    return this.rolePermissionService.replaceUserRoleAssignments(
      id,
      replaceUserRolesDto,
      request.user,
    );
  }

  @Get(':id/permissions')
  @UseGuards(JwtAuthGuard, SuperAdminGuard)
  @ResponseMessage('Permissions fetched successfully')
  @ApiOkResponse({ type: UserEffectivePermissionsResponseDto })
  async findUserPermissions(
    @Param('id') id: string,
  ): Promise<UserEffectivePermissionsResponseDto> {
    return this.rolePermissionService.getEffectivePermissions(id);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, SuperAdminGuard)
  @ResponseMessage('User fetched successfully')
  @ApiOkResponse({ type: UserResponseDto })
  async findOne(@Param('id') id: string): Promise<UserResponseDto> {
    return this.userService.findById(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, SuperAdminGuard)
  @ResponseMessage('User created successfully')
  @ApiCreatedResponse({ type: UserResponseDto })
  async create(
    @Body() createUserDto: CreateUserDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<UserResponseDto> {
    return this.userService.create(createUserDto, request.user);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, SuperAdminGuard)
  @ResponseMessage('User updated successfully')
  @ApiOkResponse({ type: UserResponseDto })
  async update(
    @Param('id') id: string,
    @Body() updateUserDto: UpdateUserDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<UserResponseDto> {
    return this.userService.update(id, updateUserDto, request.user);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, SuperAdminGuard)
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('User deleted successfully')
  @ApiOkResponse({ schema: { example: { message: 'User deleted successfully', data: {} } } })
  async delete(
    @Param('id') id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    await this.userService.delete(id, request.user);
  }
}
