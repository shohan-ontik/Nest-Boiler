import {
  ApiExtraModels,
  ApiProperty,
  ApiPropertyOptional,
  getSchemaPath,
} from '@nestjs/swagger';

export class HealthIndicatorStatusDto {
  @ApiProperty({ enum: ['up', 'down'], example: 'up' })
  status: 'up' | 'down';

  @ApiPropertyOptional({ example: "Can't reach database server" })
  message?: string;
}

@ApiExtraModels(HealthIndicatorStatusDto)
export class HealthCheckResponseDto {
  @ApiProperty({ enum: ['ok', 'error', 'shutting_down'], example: 'ok' })
  status: 'ok' | 'error' | 'shutting_down';

  @ApiProperty({
    example: { database: { status: 'up' } },
    additionalProperties: { $ref: getSchemaPath(HealthIndicatorStatusDto) },
  })
  info: Record<string, HealthIndicatorStatusDto>;

  @ApiProperty({
    example: {},
    additionalProperties: { $ref: getSchemaPath(HealthIndicatorStatusDto) },
  })
  error: Record<string, HealthIndicatorStatusDto>;

  @ApiProperty({
    example: { database: { status: 'up' } },
    additionalProperties: { $ref: getSchemaPath(HealthIndicatorStatusDto) },
  })
  details: Record<string, HealthIndicatorStatusDto>;
}
