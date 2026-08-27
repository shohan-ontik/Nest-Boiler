import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UserResponseDto {
  @ApiProperty({ example: '68099ccf-914d-492a-b336-2d1cc6b1a85f' })
  id: string;

  @ApiPropertyOptional({ example: 'alice@example.com', nullable: true })
  email: string | null;

  @ApiPropertyOptional({ example: '+14155552671', nullable: true })
  phone: string | null;

  @ApiPropertyOptional({ nullable: true })
  emailVerifiedAt: Date | null;

  @ApiPropertyOptional({ nullable: true })
  phoneVerifiedAt: Date | null;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}
