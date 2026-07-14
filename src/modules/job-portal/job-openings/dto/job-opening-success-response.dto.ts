import { ApiProperty } from '@nestjs/swagger';
import { JobOpeningListResponseDto } from './job-opening-list-response.dto';
import { JobOpeningResponseDto } from './job-opening-response.dto';

export class JobOpeningSuccessResponseDto {
  @ApiProperty({ example: 'Job opening retrieved successfully' })
  message: string;

  @ApiProperty({ type: () => JobOpeningResponseDto })
  data: JobOpeningResponseDto;
}

export class JobOpeningListSuccessResponseDto {
  @ApiProperty({ example: 'Job openings retrieved successfully' })
  message: string;

  @ApiProperty({ type: () => JobOpeningListResponseDto })
  data: JobOpeningListResponseDto;
}

export class JobOpeningDeleteSuccessResponseDto {
  @ApiProperty({ example: 'Job opening deleted successfully' })
  message: string;

  @ApiProperty({ example: null, nullable: true, type: 'null' })
  data: null;
}
