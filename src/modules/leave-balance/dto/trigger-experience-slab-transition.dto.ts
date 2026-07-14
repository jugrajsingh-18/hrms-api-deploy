import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';

export class TriggerExperienceSlabTransitionDto {
  @ApiPropertyOptional({ description: 'Specific leave policy to process' })
  @IsOptional()
  @IsUUID()
  leavePolicyId?: string;

  @ApiPropertyOptional({
    description: 'Compute counts without updating balances',
  })
  @IsOptional()
  @IsBoolean()
  dryRun?: boolean;

  @ApiPropertyOptional({
    description: 'Process all active policies regardless of effective date filter',
  })
  @IsOptional()
  @IsBoolean()
  forceAll?: boolean;
}
