import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsString, Length } from 'class-validator';

export class CreateBoardDto {
  @ApiProperty({ example: 'Applied' })
  @IsString()
  @Length(1, 100)
  name: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  isEnabled: boolean;
}
