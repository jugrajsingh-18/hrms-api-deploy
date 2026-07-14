import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AssignBoardAssigneeDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsUUID()
  userId: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  hasSecureAccess: boolean;
}

export class AssignBoardAssigneesDto {
  @ApiProperty({ type: [AssignBoardAssigneeDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AssignBoardAssigneeDto)
  assignees: AssignBoardAssigneeDto[];
}
