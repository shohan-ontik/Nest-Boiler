import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { MAIL_SENDER } from '../mail/mail.interface';
import { SMS_SENDER } from '../sms/sms.interface';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { GoogleTokenVerifierService } from './google-token-verifier.service';
import { TokenService } from './token.service';
import { VerificationService } from './verification.service';

describe('AuthService', () => {
  let service: AuthService;

  const usersService = {
    findByEmail: jest.fn(),
    findByPhone: jest.fn(),
    createWithEmail: jest.fn(),
    createWithPhone: jest.fn(),
    markEmailVerified: jest.fn(),
    markPhoneVerified: jest.fn(),
    findOrCreateFromOAuth: jest.fn(),
    sanitize: jest.fn((user) => user),
  };
  const verificationService = { issue: jest.fn(), verify: jest.fn() };
  const tokenService = {
    issueTokenPair: jest.fn(),
    rotateRefreshToken: jest.fn(),
    revokeRefreshToken: jest.fn(),
  };
  const config = { get: jest.fn(() => false) };
  const googleTokenVerifier = { verify: jest.fn() };
  const mailSender = { sendVerificationCode: jest.fn() };
  const smsSender = { sendVerificationCode: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: VerificationService, useValue: verificationService },
        { provide: TokenService, useValue: tokenService },
        { provide: ConfigService, useValue: config },
        { provide: GoogleTokenVerifierService, useValue: googleTokenVerifier },
        { provide: MAIL_SENDER, useValue: mailSender },
        { provide: SMS_SENDER, useValue: smsSender },
      ],
    }).compile();

    service = module.get(AuthService);
  });

  describe('registerEmail', () => {
    it('rejects a duplicate email', async () => {
      usersService.findByEmail.mockResolvedValue({ id: 'existing' });

      await expect(
        service.registerEmail({
          email: 'a@example.com',
          password: 'Passw0rd!',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('creates the user and sends a verification code', async () => {
      usersService.findByEmail.mockResolvedValue(null);
      usersService.createWithEmail.mockResolvedValue({ id: 'user-1' });
      verificationService.issue.mockResolvedValue('123456');

      const result = await service.registerEmail({
        email: 'a@example.com',
        password: 'Passw0rd!',
      });

      expect(mailSender.sendVerificationCode).toHaveBeenCalledWith(
        'a@example.com',
        '123456',
      );
      expect(result.message).toContain('Registered');
      expect(result).not.toHaveProperty('devCode');
    });
  });

  describe('verifyEmail', () => {
    it('marks the email verified for the returned user', async () => {
      verificationService.verify.mockResolvedValue('user-1');

      await service.verifyEmail({ email: 'a@example.com', code: '123456' });

      expect(usersService.markEmailVerified).toHaveBeenCalledWith('user-1');
    });
  });

  describe('loginEmail', () => {
    it('rejects when the user does not exist', async () => {
      usersService.findByEmail.mockResolvedValue(null);

      await expect(
        service.loginEmail({ email: 'a@example.com', password: 'Passw0rd!' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rejects a wrong password', async () => {
      const passwordHash = await bcrypt.hash('correct-password', 4);
      usersService.findByEmail.mockResolvedValue({
        id: 'user-1',
        passwordHash,
        emailVerifiedAt: new Date(),
      });

      await expect(
        service.loginEmail({
          email: 'a@example.com',
          password: 'wrong-password',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rejects an unverified email', async () => {
      const passwordHash = await bcrypt.hash('Passw0rd!', 4);
      usersService.findByEmail.mockResolvedValue({
        id: 'user-1',
        passwordHash,
        emailVerifiedAt: null,
      });

      await expect(
        service.loginEmail({ email: 'a@example.com', password: 'Passw0rd!' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('issues tokens for valid, verified credentials', async () => {
      const passwordHash = await bcrypt.hash('Passw0rd!', 4);
      const user = { id: 'user-1', passwordHash, emailVerifiedAt: new Date() };
      usersService.findByEmail.mockResolvedValue(user);
      tokenService.issueTokenPair.mockResolvedValue({
        accessToken: 'access',
        refreshToken: 'refresh',
      });

      const result = await service.loginEmail({
        email: 'a@example.com',
        password: 'Passw0rd!',
      });

      expect(result.accessToken).toBe('access');
      expect(tokenService.issueTokenPair).toHaveBeenCalledWith(
        'user-1',
        undefined,
        undefined,
      );
    });
  });

  describe('loginGoogle', () => {
    it('finds or creates the user from the verified token and issues tokens', async () => {
      googleTokenVerifier.verify.mockResolvedValue({
        sub: 'google-user-1',
        email: 'a@example.com',
        emailVerified: true,
      });
      const user = { id: 'user-1', email: 'a@example.com' };
      usersService.findOrCreateFromOAuth.mockResolvedValue(user);
      tokenService.issueTokenPair.mockResolvedValue({
        accessToken: 'access',
        refreshToken: 'refresh',
      });

      const result = await service.loginGoogle({ idToken: 'raw-id-token' });

      expect(googleTokenVerifier.verify).toHaveBeenCalledWith('raw-id-token');
      expect(usersService.findOrCreateFromOAuth).toHaveBeenCalledWith(
        'GOOGLE',
        'google-user-1',
        'a@example.com',
      );
      expect(result.accessToken).toBe('access');
      expect(result.user).toBe(user);
    });

    it('does not pass the email through when Google has not verified it', async () => {
      googleTokenVerifier.verify.mockResolvedValue({
        sub: 'google-user-2',
        email: 'unverified@example.com',
        emailVerified: false,
      });
      usersService.findOrCreateFromOAuth.mockResolvedValue({ id: 'user-2' });
      tokenService.issueTokenPair.mockResolvedValue({
        accessToken: 'access',
        refreshToken: 'refresh',
      });

      await service.loginGoogle({ idToken: 'raw-id-token' });

      expect(usersService.findOrCreateFromOAuth).toHaveBeenCalledWith(
        'GOOGLE',
        'google-user-2',
        null,
      );
    });

    it('propagates a verification failure without touching the database', async () => {
      googleTokenVerifier.verify.mockRejectedValue(
        new UnauthorizedException('Invalid Google ID token'),
      );

      await expect(
        service.loginGoogle({ idToken: 'bad-token' }),
      ).rejects.toThrow(UnauthorizedException);
      expect(usersService.findOrCreateFromOAuth).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('revokes the refresh token for the current user', async () => {
      await service.logout('user-1', 'refresh-token');

      expect(tokenService.revokeRefreshToken).toHaveBeenCalledWith(
        'refresh-token',
        'user-1',
      );
    });
  });
});
