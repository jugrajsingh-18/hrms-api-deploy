import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { throwAppError } from '../../../common/errors/app-error';
import { ErrorCode } from '../../../common/errors/error-code.enum';

export type JwtPayload = {
  sub: string;
  workEmail: string;
  isSuperAdmin: boolean;
  sessionId: string;
  tokenType: 'access' | 'refresh';
};

export type AuthenticatedUser = {
  id: string;
  workEmail: string;
  isSuperAdmin: boolean;
  sessionId: string;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET', 'change-me'),
    });
  }

  validate(payload: JwtPayload): AuthenticatedUser {
    if (payload.tokenType !== 'access') {
      throwAppError(ErrorCode.AUTH_INVALID_TOKEN_TYPE, 'Invalid token type');
    }

    return {
      id: payload.sub,
      workEmail: payload.workEmail,
      isSuperAdmin: payload.isSuperAdmin,
      sessionId: payload.sessionId,
    };
  }
}
