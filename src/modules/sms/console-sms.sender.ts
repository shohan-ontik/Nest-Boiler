import { Injectable, Logger } from '@nestjs/common';
import { SmsSender } from './sms.interface';

@Injectable()
export class ConsoleSmsSender implements SmsSender {
  private readonly logger = new Logger(ConsoleSmsSender.name);

  sendVerificationCode(phone: string, code: string): Promise<void> {
    this.logger.log(`Verification code for ${phone}: ${code}`);
    return Promise.resolve();
  }
}
