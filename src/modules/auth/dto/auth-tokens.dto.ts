import { ApiProperty } from '@nestjs/swagger';
import { UserResponseDto } from '../../user/dto/user-response.dto';

export class AuthTokensDto {
  @ApiProperty()
  accessToken: string;

  @ApiProperty()
  refreshToken: string;

  @ApiProperty()
  sessionId: string;

  @ApiProperty()
  expiresAt: Date;

  @ApiProperty({ type: UserResponseDto })
  user: UserResponseDto;
}
