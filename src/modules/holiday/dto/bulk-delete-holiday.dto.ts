import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, IsArray, IsUUID } from 'class-validator';

export class DeleteBulkHolidayDto {
  @ApiProperty({ 
    example: ['uuid-1', 'uuid-2'], 
    description: 'Array of holiday IDs to soft delete' 
  })
  @IsArray()
  @ArrayNotEmpty({ message: 'holidayIds array cannot be empty' })
  @IsUUID('4', { each: true, message: 'Each ID must be a valid UUID' })
  holidayIds: string[];
}
