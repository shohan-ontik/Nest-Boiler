import { Module } from '@nestjs/common';
import { MAIL_SENDER } from './mail.interface';
import { ConsoleMailSender } from './console-mail.sender';

@Module({
  providers: [{ provide: MAIL_SENDER, useClass: ConsoleMailSender }],
  exports: [MAIL_SENDER],
})
export class MailModule {}
