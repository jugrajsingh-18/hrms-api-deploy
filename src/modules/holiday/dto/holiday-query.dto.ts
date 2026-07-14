import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsOptional,
  IsInt,
  Min,
  Max,
  IsString,
  IsBoolean,
  IsDateString,
  IsIn,
  IsUUID,
} from 'class-validator';
import { HolidayResponseDto } from './create-holiday.dto';

export class HolidayQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 10, maximum: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 10;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsInt()
  @IsOptional()
  year?: number;

  @ApiPropertyOptional({
    description: 'Filter by optional/notOptional status',
    type: Boolean,
    enum: [true, false],
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return value;
  })
  @IsBoolean()
  isOptional?: boolean;

 @ApiPropertyOptional({ 
    description: 'Filter by active/inactive status',
    type: Boolean,
    enum: [true, false],
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return value;
  })
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({
    enum: [
      'name',
      'holidayDate',
      'year',
      'isOptional',
      'createdAt',
      'updatedAt',
      'isActive',
    ],
  })
  @IsOptional()
  @IsIn([
    'name',
    'holidayDate',
    'year',
    'isOptional',
    'createdAt',
    'updatedAt',
    'isActive',
  ])
  sortBy?: string = 'holidayDate';

  @ApiPropertyOptional({ enum: ['ASC', 'DESC'] })
  @IsOptional()
  @IsIn(['ASC', 'DESC'])
  sortOrder?: 'ASC' | 'DESC' = 'ASC';
}

export class HolidayListResponseDto {
  @ApiProperty({ type: [HolidayResponseDto] })
  items: HolidayResponseDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  totalPages: number;
}
