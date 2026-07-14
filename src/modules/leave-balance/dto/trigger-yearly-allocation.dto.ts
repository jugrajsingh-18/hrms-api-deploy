import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, IsUUID, Min } from 'class-validator';

export class TriggerYearlyAllocationDto {
  @ApiPropertyOptional({ description: 'Specific leave policy to process' })
  @IsOptional()
  @IsUUID()
  leavePolicyId?: string;

  @ApiPropertyOptional({
    description: 'Override target policy year label (start year of period)',
  })
  @IsOptional()
  @IsInt()
  @Min(2000)
  targetYear?: number;

  @ApiPropertyOptional({
    description: 'Compute counts without creating balances',
  })
  @IsOptional()
  @IsBoolean()
  dryRun?: boolean;

  @ApiPropertyOptional({
    description: 'Process all active policies regardless of carry-forward date',
  })
  @IsOptional()
  @IsBoolean()
  forceAll?: boolean;
}
