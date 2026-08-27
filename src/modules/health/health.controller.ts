import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService } from '@nestjs/terminus';
import {
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { HealthCheckResponseDto } from './dto/health-check-response.dto';
import { PrismaHealthIndicator } from './prisma-health.indicator';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly prismaHealth: PrismaHealthIndicator,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Liveness/readiness check — app + database connectivity',
  })
  @ApiOkResponse({
    type: HealthCheckResponseDto,
    description: 'All checks passed',
  })
  @ApiResponse({
    status: 503,
    type: HealthCheckResponseDto,
    description: 'One or more checks failed (e.g. database unreachable)',
  })
  // @HealthCheck() also registers its own Swagger response metadata for
  // this route; it must sit closer to the method (applied before the
  // @Api* decorators above) so ours take precedence instead of being
  // silently overwritten by Terminus's generic schema.
  @HealthCheck()
  check() {
    return this.health.check([() => this.prismaHealth.isHealthy('database')]);
  }
}
