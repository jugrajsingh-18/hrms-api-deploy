import { ApiProperty } from '@nestjs/swagger';
import { HolidayResponseDto } from './create-holiday.dto'; // Adjust path if needed

// Standardized format for items that were skipped or failed
export class HolidaySkipFailDto {
  @ApiProperty({ example: 'New Year Day' })
  holiday: string;

  @ApiProperty({ example: 'Holiday already exists in 2026 and overwrite is disabled.' })
  reason: string;
}

export class DuplicateHolidayDetailsDto {
  @ApiProperty({ type: [HolidayResponseDto] })
  created: HolidayResponseDto[];

  @ApiProperty({ type: [HolidayResponseDto] })
  updated: HolidayResponseDto[];

  @ApiProperty({ type: [HolidaySkipFailDto] })
  skipped: HolidaySkipFailDto[];

  @ApiProperty({ type: [HolidaySkipFailDto] })
  failed: HolidaySkipFailDto[];
}

export class DuplicateHolidayResponseDto {
  @ApiProperty({ example: 'Duplication processed successfully' })
  message: string;

  @ApiProperty({ example: 5 })
  createdCount: number;

  @ApiProperty({ example: 2 })
  updatedCount: number;

  @ApiProperty({ example: 1 })
  skippedCount: number;

  @ApiProperty({ example: 0 })
  failedCount: number;

  @ApiProperty({ type: DuplicateHolidayDetailsDto })
  details: DuplicateHolidayDetailsDto;
}