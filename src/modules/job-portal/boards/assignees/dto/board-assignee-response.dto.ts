import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class BoardAssigneeResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  boardId: string;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440001' })
  userId: string;

  @ApiProperty({ example: true })
  hasSecureAccess: boolean;

  @ApiProperty({ example: '2026-06-23T12:00:00.000Z' })
  assignedAt: Date;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440002' })
  assignedBy: string;
}

export class BoardAssigneeListItemDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  boardId: string;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440001' })
  userId: string;

  @ApiProperty({ example: 'Jay Thakker' })
  userName: string;

  @ApiProperty({ example: 'jay.thakker@blobstation.com' })
  workEmail: string;

  @ApiProperty({ example: 'EMP-0001', required: false })
  employeeCode?: string;

  @ApiProperty({ example: true })
  hasSecureAccess: boolean;

  @ApiProperty({ example: '2026-06-23T12:00:00.000Z' })
  assignedAt: Date;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440002' })
  assignedBy: string;

  @ApiProperty({ example: 'Jay Thakker', required: false })
  assignedByName?: string;
}

export class BoardAssigneeListResponseDto {
  @ApiProperty({ type: [BoardAssigneeListItemDto] })
  items: BoardAssigneeListItemDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty({ example: 5 })
  boardtotalassigneecount: number;

  @ApiProperty({ example: 6 })
  boardsecureassigneetotalcount: number;
}

export class SkippedBoardAssigneeResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440001' })
  userId: string;

  @ApiProperty({
    example: 'Assignment already exists for this board and user',
  })
  reason: string;
}

export class AssignBoardAssigneesDataDto {
  @ApiProperty({ type: [BoardAssigneeResponseDto] })
  assigned: BoardAssigneeResponseDto[];

  @ApiPropertyOptional({ type: [SkippedBoardAssigneeResponseDto] })
  skipped?: SkippedBoardAssigneeResponseDto[];
}

export class AssignBoardAssigneesResponseDto {
  @ApiProperty({ example: 'Board assignees processed successfully' })
  message: string;

  @ApiProperty({ type: AssignBoardAssigneesDataDto })
  data: AssignBoardAssigneesDataDto;
}

export class UpdateBoardAssigneeResponseDto {
  @ApiProperty({ example: 'Board assignee updated successfully' })
  message: string;

  @ApiProperty({ type: BoardAssigneeResponseDto })
  data: BoardAssigneeResponseDto;
}

export class DeleteBoardAssigneeResponseDto {
  @ApiProperty({ example: 'Board assignee removed successfully' })
  message: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: false,
    example: null,
    nullable: true,
  })
  data: null;
}
