import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { GoogleTokenVerifierService } from './google-token-verifier.service';

const mockVerifyIdToken = jest.fn();

jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => ({
    verifyIdToken: mockVerifyIdToken,
  })),
}));

describe('GoogleTokenVerifierService', () => {
  let service: GoogleTokenVerifierService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const config = {
      get: jest.fn(() => 'test-client-id.apps.googleusercontent.com'),
    };
    const module = await Test.createTestingModule({
      providers: [
        GoogleTokenVerifierService,
        { provide: ConfigService, useValue: config },
      ],
    }).compile();

    service = module.get(GoogleTokenVerifierService);
  });

  it('returns the verified payload for a valid token', async () => {
    mockVerifyIdToken.mockResolvedValue({
      getPayload: () => ({
        sub: 'g-1',
        email: 'a@example.com',
        email_verified: true,
      }),
    });

    const result = await service.verify('raw-token');

    expect(result).toEqual({
      sub: 'g-1',
      email: 'a@example.com',
      emailVerified: true,
    });
  });

  it('throws Unauthorized when the token has no usable payload', async () => {
    mockVerifyIdToken.mockResolvedValue({ getPayload: () => undefined });

    await expect(service.verify('raw-token')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('throws Unauthorized when Google rejects the token', async () => {
    mockVerifyIdToken.mockRejectedValue(new Error('Wrong number of segments'));

    await expect(service.verify('raw-token')).rejects.toThrow(
      UnauthorizedException,
    );
  });
});

describe('GoogleTokenVerifierService without a configured client ID', () => {
  it('throws ServiceUnavailable instead of calling Google', async () => {
    jest.clearAllMocks();
    const config = { get: jest.fn(() => undefined) };
    const module = await Test.createTestingModule({
      providers: [
        GoogleTokenVerifierService,
        { provide: ConfigService, useValue: config },
      ],
    }).compile();
    const service = module.get(GoogleTokenVerifierService);

    await expect(service.verify('raw-token')).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(mockVerifyIdToken).not.toHaveBeenCalled();
  });
});
