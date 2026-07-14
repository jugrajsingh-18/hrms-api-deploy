import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class UpdateLeavePolicyStatusDto {
  @ApiProperty({
    example: true,
    description:
      'Whether the policy is available for balance processing',
  })
  @IsBoolean()
  isActive: boolean;
}
