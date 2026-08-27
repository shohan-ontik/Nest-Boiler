export const MAIL_SENDER = Symbol('MAIL_SENDER');

export interface MailSender {
  sendVerificationCode(email: string, code: string): Promise<void>;
}
