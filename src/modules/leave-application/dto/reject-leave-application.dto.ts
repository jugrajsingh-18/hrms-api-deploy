import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class RejectLeaveApplicationDto {
  @ApiPropertyOptional({
    description: 'Optional reviewer comments when rejecting the application',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reviewerComments?: string;
}
