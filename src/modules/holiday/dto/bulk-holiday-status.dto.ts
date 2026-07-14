import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, IsArray, IsBoolean, IsNotEmpty, IsUUID } from 'class-validator';

export class UpdateBulkHolidayStatusDto {
  @ApiProperty({ 
    example: ['uuid-1', 'uuid-2'], 
    description: 'Array of holiday IDs to update' 
  })
  @IsArray()
  @ArrayNotEmpty({ message: 'holidayIds array cannot be empty' })
  @IsUUID('4', { each: true, message: 'Each ID must be a valid UUID' })
  holidayIds: string[];

  @ApiProperty({ 
    example: true, 
    description: 'Set to true to activate, false to deactivate' 
  })
  @IsBoolean()
  @IsNotEmpty()
  isActive: boolean;
}