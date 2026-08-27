import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  const prisma = {
    user: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    oAuthAccount: { findUnique: jest.fn(), create: jest.fn() },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [UsersService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get(UsersService);
  });

  it('sanitize strips passwordHash', () => {
    const user = {
      id: '1',
      email: 'a@example.com',
      phone: null,
      passwordHash: 'secret',
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = service.sanitize(user as never);

    expect(result).not.toHaveProperty('passwordHash');
    expect(result.id).toBe('1');
  });

  it('findOrCreateFromOAuth reuses an existing linked account', async () => {
    const existingUser = { id: '1', email: 'a@example.com' };
    prisma.oAuthAccount.findUnique.mockResolvedValue({ user: existingUser });

    const result = await service.findOrCreateFromOAuth(
      'GOOGLE' as never,
      'g-1',
      'a@example.com',
    );

    expect(result).toBe(existingUser);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('findOrCreateFromOAuth links an existing user found by email', async () => {
    prisma.oAuthAccount.findUnique.mockResolvedValue(null);
    const existingUser = { id: '1', email: 'a@example.com' };
    prisma.user.findUnique.mockResolvedValue(existingUser);

    const result = await service.findOrCreateFromOAuth(
      'GOOGLE' as never,
      'g-1',
      'a@example.com',
    );

    expect(result).toBe(existingUser);
    expect(prisma.oAuthAccount.create).toHaveBeenCalledWith({
      data: { provider: 'GOOGLE', providerAccountId: 'g-1', userId: '1' },
    });
  });

  it('findOrCreateFromOAuth creates a new user when none exists', async () => {
    prisma.oAuthAccount.findUnique.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({ id: '2', email: 'b@example.com' });

    const result = await service.findOrCreateFromOAuth(
      'GOOGLE' as never,
      'g-2',
      'b@example.com',
    );

    expect(result).toEqual({ id: '2', email: 'b@example.com' });
    expect(prisma.user.create).toHaveBeenCalled();
  });
});
