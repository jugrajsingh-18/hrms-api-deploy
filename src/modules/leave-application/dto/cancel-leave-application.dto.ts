import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CancelLeaveApplicationDto {
  @ApiPropertyOptional({
    description: 'Optional reason for cancelling the leave application',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  cancellationReason?: string;
}
