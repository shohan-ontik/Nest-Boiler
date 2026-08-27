import { Injectable } from '@nestjs/common';
import { OAuthProvider, User } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findByPhone(phone: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { phone } });
  }

  createWithEmail(email: string, passwordHash: string): Promise<User> {
    return this.prisma.user.create({ data: { email, passwordHash } });
  }

  createWithPhone(phone: string, passwordHash: string): Promise<User> {
    return this.prisma.user.create({ data: { phone, passwordHash } });
  }

  markEmailVerified(userId: string): Promise<User> {
    return this.prisma.user.update({
      where: { id: userId },
      data: { emailVerifiedAt: new Date() },
    });
  }

  markPhoneVerified(userId: string): Promise<User> {
    return this.prisma.user.update({
      where: { id: userId },
      data: { phoneVerifiedAt: new Date() },
    });
  }

  async findOrCreateFromOAuth(
    provider: OAuthProvider,
    providerAccountId: string,
    email: string | null,
  ): Promise<User> {
    const existingAccount = await this.prisma.oAuthAccount.findUnique({
      where: { provider_providerAccountId: { provider, providerAccountId } },
      include: { user: true },
    });

    if (existingAccount) {
      return existingAccount.user;
    }

    const existingUser = email ? await this.findByEmail(email) : null;

    if (existingUser) {
      await this.prisma.oAuthAccount.create({
        data: { provider, providerAccountId, userId: existingUser.id },
      });
      return existingUser;
    }

    return this.prisma.user.create({
      data: {
        email,
        emailVerifiedAt: email ? new Date() : null,
        oauthAccounts: {
          create: { provider, providerAccountId },
        },
      },
    });
  }

  sanitize(user: User): Omit<User, 'passwordHash'> {
    const { passwordHash, ...publicUser } = user;
    void passwordHash;
    return publicUser;
  }
}
