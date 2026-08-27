export const SMS_SENDER = Symbol('SMS_SENDER');

export interface SmsSender {
  sendVerificationCode(phone: string, code: string): Promise<void>;
}
