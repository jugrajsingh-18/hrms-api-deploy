import { ApiProperty } from '@nestjs/swagger';
import { BoardAssigneeListItemDto } from '../assignees/dto/board-assignee-response.dto';

export class BoardResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id: string;

  @ApiProperty({ example: 'Senior Backend Engineer' })
  name: string;

  @ApiProperty({ example: true })
  isEnabled: boolean;

  @ApiProperty({ example: 25 })
  assignedCandidateCount: number;

  @ApiProperty({ example: '2026-06-19T14:30:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2026-06-19T14:30:00.000Z' })
  updatedAt: Date;

  @ApiProperty({ example: null, nullable: true })
  deletedAt: Date | null;

  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    required: false,
  })
  createdBy?: string;

  @ApiProperty({ example: 'Alex Morgan', required: false })
  createdByName?: string;

  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    required: false,
  })
  updatedBy?: string;

  @ApiProperty({ example: 'Alex Morgan', required: false })
  updatedByName?: string;

  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    required: false,
  })
  deletedBy?: string;

  @ApiProperty({ example: 'Alex Morgan', required: false })
  deletedByName?: string;

  @ApiProperty({ type: [BoardAssigneeListItemDto] })
  assignees: BoardAssigneeListItemDto[];

  @ApiProperty({ example: 5 })
  boardtotalassigneecount: number;

  @ApiProperty({ example: 2 })
  boardsecureassigneetotalcount: number;
}

export class BoardListResponseDto {
  // @ApiProperty({ example: 'Boards Fetched successfully' })
  // message: string;

  @ApiProperty({ type: [BoardResponseDto] })
  items: BoardResponseDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty({ example: 4 })
  boardenabledcount: number;

  @ApiProperty({ example: 6 })
  boardassignedcandiates: number;
}

export class CreateBoardResponseDto {
  @ApiProperty({ example: 'Board Created successfully' })
  message: string;

  @ApiProperty({ type: BoardResponseDto })
  data: BoardResponseDto;
}

export class UpdateBoardResponseDto {
  @ApiProperty({ example: 'Board Updated successfully' })
  message: string;

  @ApiProperty({ type: BoardResponseDto })
  data: BoardResponseDto;
}

export class GetBoardResponseDto {
  // @ApiProperty({ example: 'Board Fetched successfully' })
  // message: string;

  @ApiProperty({ type: BoardResponseDto })
  data: BoardResponseDto;
}

export class DeleteBoardResponseDto {
  @ApiProperty({ example: 'Board Deleted successfully' })
  message: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: false,
    example: null,
    nullable: true,
  })
  data: null;
}
