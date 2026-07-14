import { ApiProperty } from '@nestjs/swagger';

export class HealthResponseDto {
  @ApiProperty({ example: 'ok' })
  status: 'ok';

  @ApiProperty({ example: 'ok' })
  database: 'ok';

  @ApiProperty({ example: '2026-06-11T10:30:00.000Z' })
  timestamp: string;
}
