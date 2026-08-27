import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuthProvider, VerificationChannel } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { MAIL_SENDER } from '../mail/mail.interface';
import type { MailSender } from '../mail/mail.interface';
import { SMS_SENDER } from '../sms/sms.interface';
import type { SmsSender } from '../sms/sms.interface';
import { UsersService } from '../users/users.service';
import { GoogleLoginDto } from './dto/google-login.dto';
import { LoginEmailDto } from './dto/login-email.dto';
import { LoginPhoneDto } from './dto/login-phone.dto';
import { RegisterEmailDto } from './dto/register-email.dto';
import { RegisterPhoneDto } from './dto/register-phone.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { VerifyPhoneDto } from './dto/verify-phone.dto';
import { GoogleTokenVerifierService } from './google-token-verifier.service';
import { TokenPair, TokenService } from './token.service';
import { VerificationService } from './verification.service';

const SALT_ROUNDS = 10;

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly verificationService: VerificationService,
    private readonly tokenService: TokenService,
    private readonly config: ConfigService,
    private readonly googleTokenVerifier: GoogleTokenVerifierService,
    @Inject(MAIL_SENDER) private readonly mailSender: MailSender,
    @Inject(SMS_SENDER) private readonly smsSender: SmsSender,
  ) {}

  private devCode(code: string): { devCode?: string } {
    return this.config.get<boolean>('verification.showDevCode')
      ? { devCode: code }
      : {};
  }

  async registerEmail(dto: RegisterEmailDto) {
    const existing = await this.usersService.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);
    const user = await this.usersService.createWithEmail(
      dto.email,
      passwordHash,
    );
    const code = await this.verificationService.issue(
      dto.email,
      VerificationChannel.EMAIL,
      user.id,
    );
    await this.mailSender.sendVerificationCode(dto.email, code);

    return {
      message: 'Registered. Check your email for a verification code.',
      ...this.devCode(code),
    };
  }

  async verifyEmail(dto: VerifyEmailDto) {
    const userId = await this.verificationService.verify(
      dto.email,
      VerificationChannel.EMAIL,
      dto.code,
    );
    await this.usersService.markEmailVerified(userId);
    return { message: 'Email verified.' };
  }

  async loginEmail(dto: LoginEmailDto, userAgent?: string, ip?: string) {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordMatches = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.emailVerifiedAt) {
      throw new ForbiddenException('Email is not verified');
    }

    const tokens = await this.tokenService.issueTokenPair(
      user.id,
      userAgent,
      ip,
    );
    return { ...tokens, user: this.usersService.sanitize(user) };
  }

  async registerPhone(dto: RegisterPhoneDto) {
    const existing = await this.usersService.findByPhone(dto.phone);
    if (existing) {
      throw new ConflictException('Phone is already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);
    const user = await this.usersService.createWithPhone(
      dto.phone,
      passwordHash,
    );
    const code = await this.verificationService.issue(
      dto.phone,
      VerificationChannel.SMS,
      user.id,
    );
    await this.smsSender.sendVerificationCode(dto.phone, code);

    return {
      message: 'Registered. Check your phone for a verification code.',
      ...this.devCode(code),
    };
  }

  async verifyPhone(dto: VerifyPhoneDto) {
    const userId = await this.verificationService.verify(
      dto.phone,
      VerificationChannel.SMS,
      dto.code,
    );
    await this.usersService.markPhoneVerified(userId);
    return { message: 'Phone verified.' };
  }

  async loginPhone(dto: LoginPhoneDto, userAgent?: string, ip?: string) {
    const user = await this.usersService.findByPhone(dto.phone);
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordMatches = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.phoneVerifiedAt) {
      throw new ForbiddenException('Phone is not verified');
    }

    const tokens = await this.tokenService.issueTokenPair(
      user.id,
      userAgent,
      ip,
    );
    return { ...tokens, user: this.usersService.sanitize(user) };
  }

  async loginGoogle(dto: GoogleLoginDto, userAgent?: string, ip?: string) {
    const payload = await this.googleTokenVerifier.verify(dto.idToken);
    const user = await this.usersService.findOrCreateFromOAuth(
      OAuthProvider.GOOGLE,
      payload.sub,
      payload.emailVerified ? payload.email : null,
    );

    const tokens = await this.tokenService.issueTokenPair(
      user.id,
      userAgent,
      ip,
    );
    return { ...tokens, user: this.usersService.sanitize(user) };
  }

  async refresh(
    refreshToken: string,
    userAgent?: string,
    ip?: string,
  ): Promise<TokenPair> {
    return this.tokenService.rotateRefreshToken(refreshToken, userAgent, ip);
  }

  async logout(userId: string, refreshToken: string) {
    await this.tokenService.revokeRefreshToken(refreshToken, userId);
    return { message: 'Logged out.' };
  }
}
