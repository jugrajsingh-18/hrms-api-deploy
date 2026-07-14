import { ApiProperty } from '@nestjs/swagger';
import { LeaveBalanceResponseDto } from './leave-balance-response.dto';

export class AdjustLeaveBalanceResponseDto {
  @ApiProperty({ type: LeaveBalanceResponseDto })
  balance: LeaveBalanceResponseDto;

  @ApiProperty()
  previousRemainingDays: number;

  @ApiProperty()
  newRemainingDays: number;
}
