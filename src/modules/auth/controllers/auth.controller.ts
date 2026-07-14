import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { ApiCommonErrorResponses } from '../../../common/decorators/api-error-responses.decorator';
import { ResponseMessage } from '../../../common/decorators/response-message.decorator';
import { AuthTokensDto } from '../dto/auth-tokens.dto';
import { LoginDto } from '../dto/login.dto';
import { RefreshTokenDto } from '../dto/refresh-token.dto';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { AuthService } from '../services/auth.service';
import { AuthenticatedUser } from '../strategies/jwt.strategy';

type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};

@ApiTags('auth')
@ApiCommonErrorResponses()
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @ResponseMessage('Logged in successfully')
  @ApiOkResponse({ type: AuthTokensDto })
  async login(
    @Body() loginDto: LoginDto,
    @Req() request: Request,
  ): Promise<AuthTokensDto> {
    return this.authService.login(loginDto, {
      ipAddress: request.ip,
      userAgent: request.header('user-agent'),
    });
  }

  @Post('refresh')
  @ResponseMessage('Token refreshed successfully')
  @ApiOkResponse({ type: AuthTokensDto })
  async refresh(
    @Body() refreshTokenDto: RefreshTokenDto,
  ): Promise<AuthTokensDto> {
    return this.authService.refresh(refreshTokenDto);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ResponseMessage('Logged out successfully')
  @ApiOkResponse({
    schema: { example: { message: 'Logged out successfully', data: {} } },
  })
  async logout(
    @Req() request: AuthenticatedRequest,
  ): Promise<Record<string, never>> {
    await this.authService.logout(request.user);
    return {};
  }
}
