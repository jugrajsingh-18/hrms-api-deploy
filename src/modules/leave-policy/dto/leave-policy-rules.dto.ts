import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class LeavePolicyRuleSlabDto {
  @ApiProperty({ example: 0 })
  @IsInt()
  @Min(0)
  min_experience_months: number;

  @ApiProperty({ example: 23 })
  @IsInt()
  @Min(0)
  max_experience_months: number;

  @ApiProperty({ example: 12 })
  @IsInt()
  @Min(0)
  annual_quota: number;

  @ApiProperty({ example: 3 })
  @IsInt()
  @Min(0)
  carry_forward_max: number;
}

export enum EligibilityOperator {
  EQ = 'eq',
  NEQ = 'neq',
  IN = 'in',
  NOT_IN = 'not_in',
  GTE = 'gte',
  LTE = 'lte',
}

export enum EligibilityGroupOperator {
  AND = 'AND',
  OR = 'OR',
}

const ELIGIBILITY_LEAF_OPERATORS = Object.values(EligibilityOperator);
const ELIGIBILITY_GROUP_OPERATORS = Object.values(EligibilityGroupOperator);

export class LeaveEligibilityRuleDto {
  @ApiProperty({
    enum: [...ELIGIBILITY_GROUP_OPERATORS, ...ELIGIBILITY_LEAF_OPERATORS],
    example: 'AND',
  })
  @IsIn([...ELIGIBILITY_GROUP_OPERATORS, ...ELIGIBILITY_LEAF_OPERATORS])
  operator: EligibilityGroupOperator | EligibilityOperator;

  @ApiPropertyOptional({ example: 'gender' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  field?: string;

  @ApiPropertyOptional({ example: 'female' })
  @IsOptional()
  value?: string | number | string[];

  @ApiPropertyOptional({ type: [LeaveEligibilityRuleDto] })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => LeaveEligibilityRuleDto)
  rules?: LeaveEligibilityRuleDto[];
}
