import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  ValidateIf,
} from 'class-validator';

export class CreateLeaveTypeDto {
  @ApiProperty({ example: 'Sick Leave' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @Length(1, 100)
  name: string;

  @ApiProperty({ example: 'WFH_01' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @IsNotEmpty()
  @Length(2, 10)
  @Matches(/^[A-Z0-9][A-Z0-9_-]{1,9}$/, {
    message:
      'code must be 2-10 uppercase letters, digits, underscores, or hyphens',
  })
  code: string;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: '#4CAF50' })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string' && value.trim() === '') {
      return undefined;
    }
    return value;
  })
  @ValidateIf((_, value) => value !== undefined && value !== null && value !== '')
  @Matches(/^#[0-9A-Fa-f]{6}$/, {
    message: 'colorHex must be a 6-digit hex color (e.g. #4CAF50)',
  })
  colorHex?: string;
}
