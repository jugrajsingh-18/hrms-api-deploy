import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class UpdateBoardAssigneeDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  hasSecureAccess: boolean;
}
