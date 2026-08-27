import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class GoogleLoginDto {
  @ApiProperty({
    description:
      "The ID token returned by Google's client-side SDK (@react-oauth/google or Google Identity Services)",
  })
  @IsString()
  idToken: string;
}
