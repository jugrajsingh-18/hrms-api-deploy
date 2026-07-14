import { ApiProperty } from '@nestjs/swagger';
import { DesignationResponseDto } from './designation-response.dto';

export class PaginatedDesignationResponseDto {
  @ApiProperty({ type: [DesignationResponseDto] })
  data: DesignationResponseDto[];

  @ApiProperty({ example: 42 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;

  @ApiProperty({ example: 3 })
  totalPages: number;
}
