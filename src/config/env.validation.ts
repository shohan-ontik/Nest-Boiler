import { plainToInstance } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
  IsUrl,
  validateSync,
} from 'class-validator';

class EnvironmentVariables {
  @IsIn(['development', 'production', 'test'])
  NODE_ENV: string;

  @IsNumberString()
  APP_PORT: string;

  @IsUrl({ require_tld: false })
  APP_URL: string;

  @IsNotEmpty()
  DATABASE_URL: string;

  @IsNotEmpty()
  JWT_ACCESS_SECRET: string;

  @IsNotEmpty()
  JWT_ACCESS_TTL: string;

  @IsNotEmpty()
  JWT_REFRESH_TTL: string;

  @IsOptional()
  @IsString()
  GOOGLE_CLIENT_ID?: string;

  @IsNumberString()
  VERIFICATION_CODE_TTL_MINUTES: string;

  @IsNumberString()
  VERIFICATION_CODE_LENGTH: string;

  @IsIn(['true', 'false'])
  SHOW_DEV_VERIFICATION_CODE: string;
}

export function validate(config: Record<string, unknown>) {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    throw new Error(
      `Invalid environment configuration:\n${errors
        .map((error) => Object.values(error.constraints ?? {}).join(', '))
        .join('\n')}`,
    );
  }

  return validatedConfig;
}
