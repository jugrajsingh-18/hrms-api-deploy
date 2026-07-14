import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { 
  IsString, 
  IsBoolean, 
  IsDateString, 
  IsNotEmpty, 
  IsArray, 
  ValidateNested, 
  IsOptional 
} from 'class-validator';
import { Type } from 'class-transformer';
import { HolidayResponseDto } from './create-holiday.dto';

export class BulkHolidayItemDto {
  @ApiProperty({ example: 'Republic Day' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: '2027-01-26' })
  @IsString()
  @IsNotEmpty()
  holidayDate: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isOptional?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class BulkCreateHolidayDto {
  @ApiProperty({ type: [BulkHolidayItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BulkHolidayItemDto)
  holidays: BulkHolidayItemDto[];
}

export class BulkHolidayResponseDto {
  @ApiProperty()
  summary: {
    totalReceived: number;
    totalCreated: number;
    totalSkipped: number;
    totalFailed: number;
  };

  @ApiProperty({ type: [HolidayResponseDto] })
  created: HolidayResponseDto[];

  @ApiProperty()
  skipped: any[];

  @ApiProperty()
  failed: any[];
}