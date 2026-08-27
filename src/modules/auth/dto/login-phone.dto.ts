import { ApiProperty } from '@nestjs/swagger';
import { IsPhoneNumber, IsString } from 'class-validator';

export class LoginPhoneDto {
  @ApiProperty({ example: '+14155552671', description: 'E.164 format' })
  @IsPhoneNumber()
  phone: string;

  @ApiProperty({ example: 'Passw0rd!' })
  @IsString()
  password: string;
}
