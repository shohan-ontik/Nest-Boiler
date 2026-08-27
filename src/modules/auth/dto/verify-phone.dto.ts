import { ApiProperty } from '@nestjs/swagger';
import { IsPhoneNumber, IsString, Length } from 'class-validator';

export class VerifyPhoneDto {
  @ApiProperty({ example: '+14155552671', description: 'E.164 format' })
  @IsPhoneNumber()
  phone: string;

  @ApiProperty({ example: '123456', minLength: 4, maxLength: 8 })
  @IsString()
  @Length(4, 8)
  code: string;
}
