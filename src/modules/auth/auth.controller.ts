import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { AuthResponseDto } from './dto/responses/auth-response.dto';
import { MessageResponseDto } from './dto/responses/message-response.dto';
import { TokenPairResponseDto } from './dto/responses/token-pair-response.dto';
import { UserResponseDto } from './dto/responses/user-response.dto';
import { GoogleLoginDto } from './dto/google-login.dto';
import { LoginEmailDto } from './dto/login-email.dto';
import { LoginPhoneDto } from './dto/login-phone.dto';
import { LogoutDto } from './dto/logout.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterEmailDto } from './dto/register-email.dto';
import { RegisterPhoneDto } from './dto/register-phone.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { VerifyPhoneDto } from './dto/verify-phone.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
  ) {}

  @Post('register/email')
  @ApiOperation({
    summary: 'Register with email + password; sends a verification code',
  })
  @ApiOkResponse({ type: MessageResponseDto })
  @ApiResponse({ status: 409, description: 'Email is already registered' })
  registerEmail(@Body() dto: RegisterEmailDto) {
    return this.authService.registerEmail(dto);
  }

  @Post('verify/email')
  @ApiOperation({
    summary: 'Verify an email using the code sent at registration',
  })
  @ApiOkResponse({ type: MessageResponseDto })
  @ApiResponse({
    status: 400,
    description: 'Invalid, expired, or already-consumed code',
  })
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto);
  }

  @Post('login/email')
  @ApiOperation({
    summary: 'Log in with email + password (requires a verified email)',
  })
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiResponse({ status: 403, description: 'Email is not verified' })
  loginEmail(@Body() dto: LoginEmailDto, @Req() req: Request) {
    return this.authService.loginEmail(dto, req.headers['user-agent'], req.ip);
  }

  @Post('register/phone')
  @ApiOperation({
    summary: 'Register with phone + password; sends a verification code',
  })
  @ApiOkResponse({ type: MessageResponseDto })
  @ApiResponse({ status: 409, description: 'Phone is already registered' })
  registerPhone(@Body() dto: RegisterPhoneDto) {
    return this.authService.registerPhone(dto);
  }

  @Post('verify/phone')
  @ApiOperation({
    summary: 'Verify a phone using the code sent at registration',
  })
  @ApiOkResponse({ type: MessageResponseDto })
  @ApiResponse({
    status: 400,
    description: 'Invalid, expired, or already-consumed code',
  })
  verifyPhone(@Body() dto: VerifyPhoneDto) {
    return this.authService.verifyPhone(dto);
  }

  @Post('login/phone')
  @ApiOperation({
    summary: 'Log in with phone + password (requires a verified phone)',
  })
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiResponse({ status: 403, description: 'Phone is not verified' })
  loginPhone(@Body() dto: LoginPhoneDto, @Req() req: Request) {
    return this.authService.loginPhone(dto, req.headers['user-agent'], req.ip);
  }

  @Post('google')
  @ApiOperation({
    summary:
      "Log in (or register, on first sign-in) with a Google ID token obtained client-side via Google's SDK",
  })
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid Google ID token' })
  @ApiResponse({
    status: 503,
    description: 'Google SSO is not configured (GOOGLE_CLIENT_ID unset)',
  })
  loginGoogle(@Body() dto: GoogleLoginDto, @Req() req: Request) {
    return this.authService.loginGoogle(dto, req.headers['user-agent'], req.ip);
  }

  @Post('refresh')
  @ApiOperation({
    summary: 'Exchange a refresh token for a new token pair (rotates it)',
  })
  @ApiOkResponse({ type: TokenPairResponseDto })
  @ApiResponse({
    status: 401,
    description: 'Invalid, expired, or revoked refresh token',
  })
  refresh(@Body() dto: RefreshTokenDto, @Req() req: Request) {
    return this.authService.refresh(
      dto.refreshToken,
      req.headers['user-agent'],
      req.ip,
    );
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Revoke a refresh token for the current session' })
  @ApiOkResponse({ type: MessageResponseDto })
  logout(@CurrentUser() user: { id: string }, @Body() dto: LogoutDto) {
    return this.authService.logout(user.id, dto.refreshToken);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get the currently authenticated user' })
  @ApiOkResponse({ type: UserResponseDto })
  me(@CurrentUser() user: { id: string }) {
    return this.usersService
      .findById(user.id)
      .then((found) => (found ? this.usersService.sanitize(found) : null));
  }
}
