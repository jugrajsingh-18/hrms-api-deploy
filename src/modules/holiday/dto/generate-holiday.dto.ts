import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { 
  IsBoolean, 
  IsNumber, 
  IsOptional, 
  IsString, 
  ValidateIf, 
  NotEquals 
} from 'class-validator';

export class GenerateHolidayCalendarDto {
  @ApiPropertyOptional({ example: 2025 })
  @IsNumber()
  sourceYear: number;

  @ApiProperty({ example: 2026 })
  @IsNumber()
  @NotEquals((o: GenerateHolidayCalendarDto) => o.sourceYear, {
    message: 'targetYear cannot be the same as sourceYear',
  })
  targetYear: number;

  @ApiProperty({ example: false })
  @IsBoolean()
  fetchFromCalendarApi: boolean;

  @ApiPropertyOptional({ example: 'IN' })
  @ValidateIf((o) => o.fetchFromCalendarApi === true)
  @IsString({ message: 'countryCode is required when fetching from Calendar API' })
  countryCode?: string;

  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  overwriteExisting?: boolean = false;
}