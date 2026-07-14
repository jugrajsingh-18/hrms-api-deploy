import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, Min } from 'class-validator';

export class AdjustLeaveBalanceDto {
  @ApiProperty({ example: 12, minimum: 0 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  allocatedDays: number;

  @ApiProperty({ example: 2, minimum: 0 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  carryForwardDays: number;

  @ApiProperty({ example: 3, minimum: 0 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  usedDays: number;
}
