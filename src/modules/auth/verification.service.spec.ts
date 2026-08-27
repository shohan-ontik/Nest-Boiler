import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { createHash } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { VerificationService } from './verification.service';

describe('VerificationService', () => {
  let service: VerificationService;
  const prisma = {
    verificationCode: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };
  const config = {
    get: jest.fn((key: string) => {
      if (key === 'verification.codeLength') return 6;
      if (key === 'verification.codeTtlMinutes') return 10;
      return undefined;
    }),
  };

  const hash = (code: string) =>
    createHash('sha256').update(code).digest('hex');

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        VerificationService,
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();

    service = module.get(VerificationService);
  });

  it('issues a 6-digit code and stores its hash', async () => {
    const code = await service.issue(
      'a@example.com',
      'EMAIL' as never,
      'user-1',
    );

    expect(code).toMatch(/^\d{6}$/);
    expect(prisma.verificationCode.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          target: 'a@example.com',
          codeHash: hash(code),
          userId: 'user-1',
        }),
      }),
    );
  });

  it('verifies a matching, unexpired code and consumes it', async () => {
    const code = '123456';
    prisma.verificationCode.findFirst.mockResolvedValue({
      id: 'vc-1',
      codeHash: hash(code),
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000),
      userId: 'user-1',
    });

    const userId = await service.verify(
      'a@example.com',
      'EMAIL' as never,
      code,
    );

    expect(userId).toBe('user-1');
    expect(prisma.verificationCode.update).toHaveBeenCalledWith({
      where: { id: 'vc-1' },
      data: { consumedAt: expect.any(Date) },
    });
  });

  it('rejects when no pending code exists', async () => {
    prisma.verificationCode.findFirst.mockResolvedValue(null);

    await expect(
      service.verify('a@example.com', 'EMAIL' as never, '123456'),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects an expired code', async () => {
    prisma.verificationCode.findFirst.mockResolvedValue({
      id: 'vc-1',
      codeHash: hash('123456'),
      attempts: 0,
      expiresAt: new Date(Date.now() - 1000),
      userId: 'user-1',
    });

    await expect(
      service.verify('a@example.com', 'EMAIL' as never, '123456'),
    ).rejects.toThrow('Verification code has expired');
  });

  it('rejects a wrong code and increments attempts', async () => {
    prisma.verificationCode.findFirst.mockResolvedValue({
      id: 'vc-1',
      codeHash: hash('123456'),
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000),
      userId: 'user-1',
    });

    await expect(
      service.verify('a@example.com', 'EMAIL' as never, '000000'),
    ).rejects.toThrow('Invalid verification code');
    expect(prisma.verificationCode.update).toHaveBeenCalledWith({
      where: { id: 'vc-1' },
      data: { attempts: { increment: 1 } },
    });
  });

  it('rejects after too many attempts', async () => {
    prisma.verificationCode.findFirst.mockResolvedValue({
      id: 'vc-1',
      codeHash: hash('123456'),
      attempts: 5,
      expiresAt: new Date(Date.now() + 60_000),
      userId: 'user-1',
    });

    await expect(
      service.verify('a@example.com', 'EMAIL' as never, '123456'),
    ).rejects.toThrow('Too many attempts, request a new code');
  });
});
