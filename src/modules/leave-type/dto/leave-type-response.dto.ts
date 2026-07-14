import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LeaveTypeResponseDto {
  @ApiProperty({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  id: string;

  @ApiProperty({ example: 'Annual Leave' })
  name: string;

  @ApiProperty({ example: 'ANNUAL' })
  code: string;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiPropertyOptional({ example: '#4CAF50' })
  colorHex?: string;

  @ApiProperty({ example: '2026-06-14T10:00:00.000Z' })
  createdAt: Date;

  @ApiPropertyOptional({ example: '2026-06-14T10:00:00.000Z' })
  updatedAt?: Date;

  @ApiPropertyOptional({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  createdBy?: string;

  @ApiPropertyOptional({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  updatedBy?: string;

  @ApiPropertyOptional({ example: 'John Doe' })
  createdByName?: string;

  @ApiPropertyOptional({ example: 'John Doe' })
  updatedByName?: string;
}
