import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { VerificationChannel, VerificationPurpose } from '@prisma/client';
import { createHash, randomInt } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';

const MAX_ATTEMPTS = 5;

@Injectable()
export class VerificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private hash(code: string): string {
    return createHash('sha256').update(code).digest('hex');
  }

  private generateCode(): string {
    const length = this.config.get<number>('verification.codeLength');
    const max = 10 ** length;
    return randomInt(0, max).toString().padStart(length, '0');
  }

  async issue(
    target: string,
    channel: VerificationChannel,
    userId: string,
    purpose: VerificationPurpose = VerificationPurpose.REGISTER,
  ): Promise<string> {
    const code = this.generateCode();
    const ttlMinutes = this.config.get<number>('verification.codeTtlMinutes');

    await this.prisma.verificationCode.create({
      data: {
        target,
        channel,
        purpose,
        codeHash: this.hash(code),
        expiresAt: new Date(Date.now() + ttlMinutes * 60 * 1000),
        userId,
      },
    });

    return code;
  }

  async verify(
    target: string,
    channel: VerificationChannel,
    code: string,
    purpose: VerificationPurpose = VerificationPurpose.REGISTER,
  ): Promise<string | null> {
    const record = await this.prisma.verificationCode.findFirst({
      where: { target, channel, purpose, consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      throw new BadRequestException(
        'No pending verification code for this target',
      );
    }

    if (record.attempts >= MAX_ATTEMPTS) {
      throw new BadRequestException('Too many attempts, request a new code');
    }

    if (record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Verification code has expired');
    }

    if (record.codeHash !== this.hash(code)) {
      await this.prisma.verificationCode.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException('Invalid verification code');
    }

    await this.prisma.verificationCode.update({
      where: { id: record.id },
      data: { consumedAt: new Date() },
    });

    return record.userId;
  }
}
