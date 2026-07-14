import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsString, Length } from 'class-validator';

export class CreateJobOpeningDto {
  @ApiProperty({ example: 'Senior Backend Engineer' })
  @IsString()
  @Length(1, 150)
  name: string;

  @ApiProperty({
    example: 'Own backend services, APIs, and platform integrations.',
  })
  @IsString()
  @Length(1, 5000)
  description: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  isOpen: boolean;
}
