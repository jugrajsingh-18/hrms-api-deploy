import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class JobOpeningResponseDto {
  @ApiProperty({ example: 'fca8f4c1-90f0-4e18-93d7-cc91838cdb32' })
  id: string;

  @ApiProperty({ example: 'Senior Backend Engineer' })
  name: string;

  @ApiProperty({
    example: 'Own backend services, APIs, and platform integrations.',
  })
  description: string;

  @ApiProperty({ example: true })
  isOpen: boolean;

  @ApiProperty({ example: '2026-06-18T10:30:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2026-06-18T10:30:00.000Z' })
  updatedAt: Date;

  @ApiPropertyOptional({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  createdBy?: string;

  @ApiPropertyOptional({ example: 'Jay Thakker' })
  createdByName?: string;

  @ApiPropertyOptional({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  updatedBy?: string;

  @ApiPropertyOptional({ example: 'Jay Thakker' })
  updatedByName?: string;

  @ApiPropertyOptional({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  deletedBy?: string;

  @ApiPropertyOptional({ example: 'Jay Thakker' })
  deletedByName?: string;
}
