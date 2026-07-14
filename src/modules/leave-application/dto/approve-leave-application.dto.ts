import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ApproveLeaveApplicationDto {
  @ApiPropertyOptional({
    description: 'Optional reviewer comments when approving the application',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reviewerComments?: string;
}
