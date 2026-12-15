import nodemailer, { type Transporter } from 'nodemailer';

import config from '../config';
import { logger } from '../../logger/logger';

let transporter: Transporter | null = null;

const getTransporter = () => {
  if (!config.mail.enabled) return null;
  transporter ??= nodemailer.createTransport({
    host: config.mail.host,
    port: config.mail.port,
    secure: config.mail.port === 465,
    auth: { user: config.mail.user, pass: config.mail.pass },
  });
  return transporter;
};

/**
 * Send an email. Returns false when SMTP is not configured (the caller decides
 * what to do; in development the OTP is logged instead).
 */
export async function sendEmail(to: string, subject: string, html: string, text?: string) {
  const t = getTransporter();
  if (!t) return false;
  await t.sendMail({ from: `GOODR HVAC <${config.mail.from}>`, to, subject, html, text });
  return true;
}

export async function sendOtpEmail(to: string, code: string): Promise<void> {
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto">
      <h2 style="color:#111">Your GOODR verification code</h2>
      <p>Use this code to reset your password. It expires in 10 minutes.</p>
      <p style="font-size:28px;letter-spacing:6px;font-weight:bold">${code}</p>
      <p style="color:#666;font-size:13px">If you didn't request this, you can ignore this email.</p>
    </div>`;
  const sent = await sendEmail(to, 'Your GOODR verification code', html, `Your GOODR code: ${code}`).catch(
    (err) => {
      logger.error('[email] OTP email failed', err);
      return false;
    },
  );
  if (!sent && !config.isProduction) logger.info(`[auth] OTP for ${to}: ${code} (SMTP not configured)`);
}
