import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateLeaveApplicationDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  leavePolicyId: string;

  @ApiProperty({ format: 'date', example: '2026-07-08' })
  @IsDateString()
  fromDate: string;

  @ApiProperty({ format: 'date', example: '2026-07-10' })
  @IsDateString()
  toDate: string;

  @ApiProperty({ default: false })
  @Type(() => Boolean)
  @IsBoolean()
  isHalfDay: boolean;

  @ApiPropertyOptional({ enum: ['first_half', 'second_half'] })
  @IsOptional()
  @IsIn(['first_half', 'second_half'])
  halfDayType?: 'first_half' | 'second_half';

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  documentUrl?: string;
}
