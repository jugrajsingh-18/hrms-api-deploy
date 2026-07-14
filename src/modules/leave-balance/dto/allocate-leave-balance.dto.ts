import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

export class AllocateLeaveBalanceDto {
  @ApiProperty({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  @IsUUID()
  userId: string;

  @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' })
  @IsUUID()
  leavePolicyId: string;

  @ApiProperty({ example: 2026, minimum: 2000, maximum: 2100 })
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  year: number;

  @ApiPropertyOptional({
    description: 'Manual override for allocated days. Requires reason.',
    example: 15,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  allocatedDays?: number;

  @ApiPropertyOptional({
    description: 'Required when allocatedDays is provided.',
    example: 'Mid-year policy adjustment',
  })
  @ValidateIf((dto: AllocateLeaveBalanceDto) => dto.allocatedDays !== undefined)
  @IsString()
  @IsNotEmpty()
  reason?: string;
}
