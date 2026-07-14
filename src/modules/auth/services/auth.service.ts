import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import { throwAppError } from '../../../common/errors/app-error';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { AuthTokensDto } from '../dto/auth-tokens.dto';
import { LoginDto } from '../dto/login.dto';
import { RefreshTokenDto } from '../dto/refresh-token.dto';
import {
  hashRefreshToken,
  refreshTokenMatchesHash,
} from '../domain/refresh-token-hash';
import { UserSessionRepository } from '../infrastructure/repositories/user-session.repository';
import { AuthenticatedUser, JwtPayload } from '../strategies/jwt.strategy';
import { UserService } from '../../user/services/user.service';

export type LoginRequestMetadata = {
  ipAddress?: string;
  userAgent?: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private readonly userSessionRepository: UserSessionRepository,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async login(
    loginDto: LoginDto,
    metadata: LoginRequestMetadata,
  ): Promise<AuthTokensDto> {
    const user = await this.userService.findByWorkEmail(loginDto.workEmail);
    if (!user) {
      throwAppError(
        ErrorCode.AUTH_INVALID_CREDENTIALS,
        'Invalid credentials',
      );
    }

    const passwordsMatch = await bcrypt.compare(
      loginDto.password,
      user.passwordHash,
    );
    if (!passwordsMatch) {
      throwAppError(
        ErrorCode.AUTH_INVALID_CREDENTIALS,
        'Invalid credentials',
      );
    }

    const loginAt = new Date();
    const sessionId = randomUUID();
    const expiresAt = this.getRefreshTokenExpiresAt(loginAt);
    const tokens = await this.issueTokens(
      {
        id: user.id ?? '',
        workEmail: user.workEmail,
        isSuperAdmin: user.isSuperAdmin,
        sessionId,
      },
      expiresAt,
    );

    await this.userSessionRepository.create({
      id: sessionId,
      userId: user.id ?? '',
      refreshTokenHash: hashRefreshToken(tokens.refreshToken),
      expiresAt,
      deviceType: loginDto.deviceType,
      deviceName: loginDto.deviceName,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
      lastActiveAt: loginAt,
    });
    await this.userService.updateLastLoginAt(user.id ?? '', loginAt);
    user.lastLoginAt = loginAt;

    return {
      ...tokens,
      sessionId,
      expiresAt,
      user: await this.userService.toResponseWithRoles(user, true),
    };
  }

  async refresh(refreshTokenDto: RefreshTokenDto): Promise<AuthTokensDto> {
    const payload = await this.verifyRefreshToken(refreshTokenDto.refreshToken);
    const session = await this.userSessionRepository.findActiveById(
      payload.sessionId,
    );

    if (
      !session ||
      !refreshTokenMatchesHash(
        refreshTokenDto.refreshToken,
        session.refreshTokenHash,
      )
    ) {
      throwAppError(ErrorCode.AUTH_INVALID_SESSION, 'Invalid session');
    }

    const user = await this.userService.findByWorkEmail(payload.workEmail);
    if (!user || user.id !== payload.sub) {
      throwAppError(ErrorCode.AUTH_INVALID_USER, 'Invalid user');
    }

    const refreshedAt = new Date();
    const expiresAt = this.getRefreshTokenExpiresAt(refreshedAt);
    const tokens = await this.issueTokens(
      {
        id: user.id ?? '',
        workEmail: user.workEmail,
        isSuperAdmin: user.isSuperAdmin,
        sessionId: session.id,
      },
      expiresAt,
    );

    const rotated = await this.userSessionRepository.rotateRefreshToken(
      session.id,
      session.refreshTokenHash,
      hashRefreshToken(tokens.refreshToken),
      expiresAt,
      refreshedAt,
    );
    if (!rotated) {
      throwAppError(ErrorCode.AUTH_INVALID_SESSION, 'Invalid session');
    }

    return {
      ...tokens,
      sessionId: session.id,
      expiresAt,
      user: await this.userService.toResponseWithRoles(user, true),
    };
  }

  async logout(user: AuthenticatedUser): Promise<void> {
    await this.userSessionRepository.revoke(user.sessionId, new Date());
  }

  private async issueTokens(
    user: AuthenticatedUser,
    refreshExpiresAt: Date,
  ): Promise<Pick<AuthTokensDto, 'accessToken' | 'refreshToken'>> {
    const basePayload: Omit<JwtPayload, 'tokenType'> = {
      sub: user.id,
      workEmail: user.workEmail,
      isSuperAdmin: user.isSuperAdmin,
      sessionId: user.sessionId,
    };
    const accessTokenExpiresIn = this.configService.get<string>(
      'JWT_EXPIRES_IN',
      '1h',
    ) as JwtSignOptions['expiresIn'];

    const accessToken = await this.jwtService.signAsync(
      { ...basePayload, tokenType: 'access' },
      {
        expiresIn: accessTokenExpiresIn,
      },
    );
    const refreshToken = await this.jwtService.signAsync(
      { ...basePayload, tokenType: 'refresh', jti: randomUUID() },
      {
        expiresIn: Math.floor((refreshExpiresAt.getTime() - Date.now()) / 1000),
      },
    );

    return { accessToken, refreshToken };
  }

  private async verifyRefreshToken(refreshToken: string): Promise<JwtPayload> {
    let payload: JwtPayload;

    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(
        refreshToken,
        {
          secret: this.configService.get<string>('JWT_SECRET', 'change-me'),
        },
      );
    } catch {
      throwAppError(
        ErrorCode.AUTH_INVALID_REFRESH_TOKEN,
        'Invalid refresh token',
      );
    }

    if (payload.tokenType !== 'refresh') {
      throwAppError(ErrorCode.AUTH_INVALID_TOKEN_TYPE, 'Invalid token type');
    }

    return payload;
  }

  private getRefreshTokenExpiresAt(from: Date): Date {
    return new Date(from.getTime() + 7 * 24 * 60 * 60 * 1000);
  }
}
