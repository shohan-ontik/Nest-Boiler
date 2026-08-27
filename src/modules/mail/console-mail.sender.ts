import { Injectable, Logger } from '@nestjs/common';
import { MailSender } from './mail.interface';

@Injectable()
export class ConsoleMailSender implements MailSender {
  private readonly logger = new Logger(ConsoleMailSender.name);

  sendVerificationCode(email: string, code: string): Promise<void> {
    this.logger.log(`Verification code for ${email}: ${code}`);
    return Promise.resolve();
  }
}
