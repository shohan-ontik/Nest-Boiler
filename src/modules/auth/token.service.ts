import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'crypto';
import type { SignOptions } from 'jsonwebtoken';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtPayload } from './types/jwt-payload.type';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

const DURATION_UNITS: Record<string, number> = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

function parseDurationMs(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value.trim());
  if (!match) {
    throw new Error(`Invalid duration format: ${value}`);
  }
  const [, amount, unit] = match;
  return parseInt(amount, 10) * DURATION_UNITS[unit];
}

@Injectable()
export class TokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private signAccessToken(userId: string): string {
    const payload: JwtPayload = { sub: userId };
    return this.jwtService.sign(payload, {
      secret: this.config.get<string>('jwt.accessSecret'),
      expiresIn: this.config.get<string>(
        'jwt.accessTtl',
      ) as SignOptions['expiresIn'],
    });
  }

  private async createRefreshToken(
    userId: string,
    replacesHash?: string,
    userAgent?: string,
    ip?: string,
  ): Promise<string> {
    const rawToken = randomBytes(32).toString('hex');
    const ttlMs = parseDurationMs(this.config.get<string>('jwt.refreshTtl'));

    await this.prisma.refreshToken.create({
      data: {
        tokenHash: this.hashToken(rawToken),
        userId,
        expiresAt: new Date(Date.now() + ttlMs),
        userAgent,
        ip,
      },
    });

    if (replacesHash) {
      await this.prisma.refreshToken.update({
        where: { tokenHash: replacesHash },
        data: {
          revokedAt: new Date(),
          replacedByTokenHash: this.hashToken(rawToken),
        },
      });
    }

    return rawToken;
  }

  async issueTokenPair(
    userId: string,
    userAgent?: string,
    ip?: string,
  ): Promise<TokenPair> {
    const [accessToken, refreshToken] = [
      this.signAccessToken(userId),
      await this.createRefreshToken(userId, undefined, userAgent, ip),
    ];
    return { accessToken, refreshToken };
  }

  async rotateRefreshToken(
    rawToken: string,
    userAgent?: string,
    ip?: string,
  ): Promise<TokenPair> {
    const tokenHash = this.hashToken(rawToken);
    const record = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });

    if (
      !record ||
      record.revokedAt ||
      record.expiresAt.getTime() < Date.now()
    ) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const accessToken = this.signAccessToken(record.userId);
    const refreshToken = await this.createRefreshToken(
      record.userId,
      tokenHash,
      userAgent,
      ip,
    );

    return { accessToken, refreshToken };
  }

  async revokeRefreshToken(rawToken: string, userId: string): Promise<void> {
    const tokenHash = this.hashToken(rawToken);
    const record = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });

    if (record && record.userId === userId && !record.revokedAt) {
      await this.prisma.refreshToken.update({
        where: { tokenHash },
        data: { revokedAt: new Date() },
      });
    }
  }
}
