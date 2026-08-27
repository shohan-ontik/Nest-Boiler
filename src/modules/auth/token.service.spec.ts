import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { createHash } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { TokenService } from './token.service';

const hash = (token: string) =>
  createHash('sha256').update(token).digest('hex');

describe('TokenService', () => {
  let service: TokenService;
  const prisma = {
    refreshToken: {
      create: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn(),
    },
  };
  const jwtService = { sign: jest.fn(() => 'signed.jwt.token') };
  const config = {
    get: jest.fn((key: string) => {
      const values: Record<string, string> = {
        'jwt.accessSecret': 'secret',
        'jwt.accessTtl': '15m',
        'jwt.refreshTtl': '30d',
      };
      return values[key];
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        TokenService,
        { provide: JwtService, useValue: jwtService },
        { provide: ConfigService, useValue: config },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(TokenService);
  });

  it('issues an access token and a persisted refresh token', async () => {
    const result = await service.issueTokenPair('user-1');

    expect(result.accessToken).toBe('signed.jwt.token');
    expect(result.refreshToken).toHaveLength(64);
    expect(prisma.refreshToken.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: 'user-1' }),
      }),
    );
  });

  it('rotates a valid refresh token and revokes the old one', async () => {
    prisma.refreshToken.findUnique.mockResolvedValue({
      tokenHash: 'existing-hash',
      userId: 'user-1',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const result = await service.rotateRefreshToken('raw-refresh-token');

    expect(result.accessToken).toBe('signed.jwt.token');
    expect(prisma.refreshToken.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tokenHash: expect.any(String) },
        data: expect.objectContaining({ revokedAt: expect.any(Date) }),
      }),
    );
  });

  it('rejects rotating an unknown refresh token', async () => {
    prisma.refreshToken.findUnique.mockResolvedValue(null);

    await expect(service.rotateRefreshToken('bogus')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects rotating a revoked refresh token', async () => {
    prisma.refreshToken.findUnique.mockResolvedValue({
      tokenHash: 'existing-hash',
      userId: 'user-1',
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(
      service.rotateRefreshToken('raw-refresh-token'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects rotating an expired refresh token', async () => {
    prisma.refreshToken.findUnique.mockResolvedValue({
      tokenHash: 'existing-hash',
      userId: 'user-1',
      revokedAt: null,
      expiresAt: new Date(Date.now() - 1000),
    });

    await expect(
      service.rotateRefreshToken('raw-refresh-token'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('revokes a refresh token belonging to the user', async () => {
    prisma.refreshToken.findUnique.mockResolvedValue({
      tokenHash: hash('raw-refresh-token'),
      userId: 'user-1',
      revokedAt: null,
    });

    await service.revokeRefreshToken('raw-refresh-token', 'user-1');

    expect(prisma.refreshToken.update).toHaveBeenCalledWith({
      where: { tokenHash: hash('raw-refresh-token') },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('does nothing when revoking a token belonging to another user', async () => {
    prisma.refreshToken.findUnique.mockResolvedValue({
      tokenHash: hash('raw-refresh-token'),
      userId: 'someone-else',
      revokedAt: null,
    });

    await service.revokeRefreshToken('raw-refresh-token', 'user-1');

    expect(prisma.refreshToken.update).not.toHaveBeenCalled();
  });
});
