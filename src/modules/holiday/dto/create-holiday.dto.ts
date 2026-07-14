import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  Length,
  IsOptional,
  IsDateString,
  IsInt,
  Min,
  Max,
  IsUUID,
  IsBoolean,
} from 'class-validator';

export class CreateHolidayDto {
  @ApiProperty({ example: 'Independence Day' })
  @IsString()
  @Length(1, 255)
  name: string;

  @ApiProperty({ example: '2026-08-15' })
  @IsDateString()
  holidayDate: string;

  @ApiProperty({ example: 2026 })
  @IsInt()
  @Min(2000)
  @Max(2100)
  year: number;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: true, default: false })
  @IsOptional()
  @IsBoolean()
  isCalendarSynced?: boolean;

  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  isOptional?: boolean;
}

export class HolidayResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id: string;

  @ApiProperty({ example: 'Independence Day' })
  name: string;

  @ApiProperty({ example: '2026-08-15' })
  holidayDate: Date;

  @ApiProperty({ example: 2026 })
  year: number;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiPropertyOptional({ example: false, default: false })
  isOptional?: boolean;

  @ApiPropertyOptional({ example: false, default: false })
  isCalendarSynced?: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiPropertyOptional()
  createdBy?: string;

  @ApiPropertyOptional()
  updatedBy?: string;

  @ApiPropertyOptional({ example: 'John Doe', description: 'Display name of creator' })
  creatorName?: string; 

  @ApiPropertyOptional({ example: 'Jane Smith', description: 'Display name of updater' })
  updaterName?: string;
}
