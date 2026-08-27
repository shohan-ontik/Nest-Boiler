import { HealthIndicatorService } from '@nestjs/terminus';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaHealthIndicator } from './prisma-health.indicator';

describe('PrismaHealthIndicator', () => {
  let indicator: PrismaHealthIndicator;
  const prisma = { $queryRaw: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        PrismaHealthIndicator,
        HealthIndicatorService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    indicator = module.get(PrismaHealthIndicator);
  });

  it('reports up when the database responds', async () => {
    prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);

    const result = await indicator.isHealthy('database');

    expect(result.database.status).toBe('up');
  });

  it('reports down when the database is unreachable', async () => {
    prisma.$queryRaw.mockRejectedValue(
      new Error("Can't reach database server"),
    );

    const result = await indicator.isHealthy('database');

    expect(result.database.status).toBe('down');
    expect(result.database.message).toContain("Can't reach database server");
  });
});
