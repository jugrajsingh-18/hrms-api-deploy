import { ApiProperty } from '@nestjs/swagger';
import { JobOpeningResponseDto } from './job-opening-response.dto';

export class JobOpeningListResponseDto {
  @ApiProperty({ type: [JobOpeningResponseDto] })
  items: JobOpeningResponseDto[];

  @ApiProperty({ example: 2 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;

  @ApiProperty({ example: 1 })
  totalPages: number;
}
