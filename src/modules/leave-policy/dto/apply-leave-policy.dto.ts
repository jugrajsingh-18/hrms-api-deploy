import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Min } from 'class-validator';

export class ApplyLeavePolicyDto {
  @ApiPropertyOptional({
    example: 2026,
    description:
      'Calendar year to recalculate balances for. Defaults to the current year.',
  })
  @IsOptional()
  @IsInt()
  @Min(2000)
  year?: number;
}
