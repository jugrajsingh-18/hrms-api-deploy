import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserSessionEntity } from '../entities/user-session.entity';

export type CreateUserSessionInput = {
  id: string;
  userId: string;
  refreshTokenHash: string;
  expiresAt: Date;
  deviceType?: string;
  deviceName?: string;
  ipAddress?: string;
  userAgent?: string;
  lastActiveAt: Date;
};

@Injectable()
export class UserSessionRepository {
  constructor(
    @InjectRepository(UserSessionEntity)
    private readonly repository: Repository<UserSessionEntity>,
  ) {}

  async create(input: CreateUserSessionInput): Promise<UserSessionEntity> {
    const entity = this.repository.create(input);
    return this.repository.save(entity);
  }

  async findActiveById(sessionId: string): Promise<UserSessionEntity | null> {
    return this.repository
      .createQueryBuilder('session')
      .where('session.id = :sessionId', { sessionId })
      .andWhere('session.revoked_at IS NULL')
      .andWhere('session.expires_at > :now', { now: new Date() })
      .getOne();
  }

  async rotateRefreshToken(
    sessionId: string,
    currentRefreshTokenHash: string,
    nextRefreshTokenHash: string,
    expiresAt: Date,
    lastActiveAt: Date,
  ): Promise<boolean> {
    const result = await this.repository
      .createQueryBuilder()
      .update(UserSessionEntity)
      .set({
        refreshTokenHash: nextRefreshTokenHash,
        expiresAt,
        lastActiveAt,
      })
      .where('id = :sessionId', { sessionId })
      .andWhere('refresh_token_hash = :currentRefreshTokenHash', {
        currentRefreshTokenHash,
      })
      .andWhere('revoked_at IS NULL')
      .andWhere('expires_at > :now', { now: new Date() })
      .execute();

    return result.affected === 1;
  }

  async revoke(sessionId: string, revokedAt: Date): Promise<void> {
    await this.repository.update(sessionId, { revokedAt });
  }
}
