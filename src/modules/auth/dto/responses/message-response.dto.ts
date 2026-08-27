import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class MessageResponseDto {
  @ApiProperty({
    example: 'Registered. Check your email for a verification code.',
  })
  message: string;

  @ApiPropertyOptional({
    example: '123456',
    description: 'Only present when SHOW_DEV_VERIFICATION_CODE=true',
  })
  devCode?: string;
}
