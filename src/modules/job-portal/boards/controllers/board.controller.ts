import {
  Body,
  Controller,
  Delete,
  Get,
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
import { ApiCommonErrorResponses } from '../../../../common/decorators/api-error-responses.decorator';
import { RequirePermissions } from '../../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../../../common/guards/permissions.guard';
import { JwtAuthGuard } from '../../../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../../../auth/strategies/jwt.strategy';
import { UserService } from '../../../user/services/user.service';
import { AssignBoardAssigneesDto } from '../assignees/dto/assign-board-assignees.dto';
import { BoardAssigneeQueryDto } from '../assignees/dto/board-assignee-query.dto';
import {
  AssignBoardAssigneesResponseDto,
  BoardAssigneeListResponseDto,
  DeleteBoardAssigneeResponseDto,
  UpdateBoardAssigneeResponseDto,
} from '../assignees/dto/board-assignee-response.dto';
import { UpdateBoardAssigneeDto } from '../assignees/dto/update-board-assignee.dto';
import { BoardAssigneeService } from '../assignees/services/board-assignee.service';
import { BoardQueryDto } from '../dto/board-query.dto';
import {
  BoardResponseDto,
  BoardListResponseDto,
  CreateBoardResponseDto,
  DeleteBoardResponseDto,
  UpdateBoardResponseDto,
} from '../dto/board-response.dto';
import { CreateBoardDto } from '../dto/create-board.dto';
import { UpdateBoardDto } from '../dto/update-board.dto';
import { BoardService } from '../services/board.service';

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@ApiTags('job-portal boards')
@ApiBearerAuth()
@ApiCommonErrorResponses()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('job-portal/boards')
export class BoardController {
  constructor(
    private readonly boardService: BoardService,
    private readonly boardAssigneeService: BoardAssigneeService,
    private readonly userService: UserService,
  ) {}

  @Post()
  @RequirePermissions('job_portal.boards.create')
  @ApiCreatedResponse({ type: CreateBoardResponseDto })
  async create(
    @Body() createBoardDto: CreateBoardDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<CreateBoardResponseDto> {
    const board = await this.boardService.create(createBoardDto, request.user);
    const superAdminUser = await this.userService.findSuperAdmin();

    if (superAdminUser) {
      await this.boardAssigneeService.assign(
        board.id,
        {
          assignees: [
            {
              userId: superAdminUser.id,
              hasSecureAccess: true,
            },
          ],
        },
        request.user,
      );
    }

    return {
      message: 'Board created successfully',
      data: board,
    };
  }

  @Get()
  @RequirePermissions('job_portal.boards.read')
  @ApiOkResponse({ type: BoardListResponseDto })
  async findAll(
    @Query() query: BoardQueryDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<BoardListResponseDto> {
    const boards = await this.boardService.findAll(query, request.user);

    return {
      // message: 'Boards Fetched successfully',
      ...boards,
    };
  }

  @Get(':id')
  @RequirePermissions('job_portal.boards.read')
  @ApiOkResponse({ type: BoardResponseDto })
  async findOne(
    @Param('id') id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<BoardResponseDto> {
    const board = await this.boardService.findById(id, request.user);

    return board;
  }

  @Post(':boardId/assignees')
  @RequirePermissions('job_portal.boards.update')
  @ApiCreatedResponse({ type: AssignBoardAssigneesResponseDto })
  async assignAssignees(
    @Param('boardId') boardId: string,
    @Body() assignBoardAssigneesDto: AssignBoardAssigneesDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<AssignBoardAssigneesResponseDto> {
    const data = await this.boardAssigneeService.assign(
      boardId,
      assignBoardAssigneesDto,
      request.user,
    );

    return {
      message: 'Board assignees processed successfully',
      data,
    };
  }

  @Get(':boardId/assignees')
  @RequirePermissions('job_portal.boards.read')
  @ApiOkResponse({ type: BoardAssigneeListResponseDto })
  async findAssignees(
    @Param('boardId') boardId: string,
    @Query() query: BoardAssigneeQueryDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<BoardAssigneeListResponseDto> {
    const assignees = await this.boardAssigneeService.findAll(
      boardId,
      query,
      request.user,
    );

    return {
      ...assignees,
    };
  }

  @Patch(':boardId/assignees/:userId')
  @RequirePermissions('job_portal.boards.update')
  @ApiOkResponse({ type: UpdateBoardAssigneeResponseDto })
  async updateAssigneeSecureAccess(
    @Param('boardId') boardId: string,
    @Param('userId') userId: string,
    @Body() updateBoardAssigneeDto: UpdateBoardAssigneeDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<UpdateBoardAssigneeResponseDto> {
    const data = await this.boardAssigneeService.updateSecureAccess(
      boardId,
      userId,
      updateBoardAssigneeDto,
      request.user,
    );

    return {
      message: 'Board assignee updated successfully',
      data,
    };
  }

  @Delete(':boardId/assignees/:userId')
  @RequirePermissions('job_portal.boards.update')
  @ApiOkResponse({ type: DeleteBoardAssigneeResponseDto })
  async removeAssignee(
    @Param('boardId') boardId: string,
    @Param('userId') userId: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<DeleteBoardAssigneeResponseDto> {
    await this.boardAssigneeService.remove(boardId, userId, request.user);

    return {
      message: 'Board assignee removed successfully',
      data: null,
    };
  }

  @Patch(':id')
  @RequirePermissions('job_portal.boards.update')
  @ApiOkResponse({ type: UpdateBoardResponseDto })
  async update(
    @Param('id') id: string,
    @Body() updateBoardDto: UpdateBoardDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<UpdateBoardResponseDto> {
    const board = await this.boardService.update(
      id,
      updateBoardDto,
      request.user,
    );

    return {
      message: 'Board Updated successfully',
      data: board,
    };
  }

  @Delete(':id')
  @RequirePermissions('job_portal.boards.delete')
  @ApiOkResponse({ type: DeleteBoardResponseDto })
  async delete(
    @Param('id') id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<DeleteBoardResponseDto> {
    await this.boardService.delete(id, request.user);

    return {
      message: 'Board Deleted successfully',
      data: null,
    };
  }
}
