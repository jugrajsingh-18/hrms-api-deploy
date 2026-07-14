import { createHash, timingSafeEqual } from 'crypto';

export function hashRefreshToken(refreshToken: string): string {
  return createHash('sha256').update(refreshToken).digest('hex');
}

export function refreshTokenMatchesHash(
  refreshToken: string,
  expectedHash: string,
): boolean {
  if (!/^[a-f0-9]{64}$/.test(expectedHash)) {
    return false;
  }

  const actualHash = Buffer.from(hashRefreshToken(refreshToken), 'hex');
  const storedHash = Buffer.from(expectedHash, 'hex');

  return (
    actualHash.length === storedHash.length &&
    timingSafeEqual(actualHash, storedHash)
  );
}
