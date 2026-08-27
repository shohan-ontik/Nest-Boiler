import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { MailModule } from '../mail/mail.module';
import { SmsModule } from '../sms/sms.module';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GoogleTokenVerifierService } from './google-token-verifier.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { TokenService } from './token.service';
import { VerificationService } from './verification.service';

@Module({
  imports: [
    PassportModule,
    JwtModule.register({}),
    UsersModule,
    MailModule,
    SmsModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    TokenService,
    VerificationService,
    JwtStrategy,
    GoogleTokenVerifierService,
  ],
})
export class AuthModule {}
