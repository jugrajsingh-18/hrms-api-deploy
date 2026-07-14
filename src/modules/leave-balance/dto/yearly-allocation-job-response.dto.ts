import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EventQueueFailureDetail } from '../../event-queue/domain/event-queue.domain';

export class YearlyAllocationJobResponseDto {
  @ApiProperty()
  eventQueueId: string;

  @ApiProperty()
  leavePolicyId: string;

  @ApiProperty()
  targetYear: number;

  @ApiProperty()
  status: string;

  @ApiProperty()
  processed: number;

  @ApiProperty()
  skipped: number;

  @ApiProperty()
  failed: number;

  @ApiPropertyOptional({ type: [Object] })
  failureDetails?: EventQueueFailureDetail[];

  @ApiProperty()
  message: string;
}

export class TriggerYearlyAllocationBatchResponseDto {
  @ApiProperty({ type: [YearlyAllocationJobResponseDto] })
  runs: YearlyAllocationJobResponseDto[];

  @ApiProperty()
  message: string;
}
