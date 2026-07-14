import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'alex.morgan@company.com' })
  @IsEmail()
  workEmail: string;

  @ApiProperty({ example: 'Str0ngPassword!' })
  @IsString()
  password: string;

  @ApiProperty({ example: 'web', required: false })
  @IsOptional()
  @IsString()
  deviceType?: string;

  @ApiProperty({ example: 'Chrome on macOS', required: false })
  @IsOptional()
  @IsString()
  deviceName?: string;
}
