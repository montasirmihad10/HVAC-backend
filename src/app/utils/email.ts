/**
 * Transactional email (nodemailer over SMTP).
 *
 * Deliverability: mail is sent *from the authenticated SMTP account* (e.g. the
 * Gmail address itself) with a friendly display name, so the provider signs it
 * (SPF/DKIM pass). Every message has a plain-text part next to the HTML, a clear
 * transactional subject and no tracking pixels, links or images — all things spam
 * filters penalise.
 */
import crypto from 'crypto';
import nodemailer, { type Transporter } from 'nodemailer';
import httpStatus from 'http-status';

import config from '../config';
import AppError from '../errors/AppError';
import { logger } from '../../logger/logger';

const BRAND = 'GOODR HVAC';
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

/** Escape text for safe inclusion in HTML. */
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * Send an email. Returns false when SMTP is not configured; throws if the
 * provider rejects the message.
 */
export async function sendEmail(to: string, subject: string, html: string, text: string) {
  const t = getTransporter();
  if (!t) return false;
  // The sender must be the authenticated account, or Gmail rewrites/flags it.
  const address = config.mail.user!;
  const domain = address.split('@')[1] ?? 'goodr.local';
  await t.sendMail({
    from: { name: BRAND, address },
    replyTo: config.mail.from && config.mail.from !== address ? config.mail.from : undefined,
    to,
    subject,
    text,
    html,
    // Unique id so Gmail doesn't collapse several codes into one thread.
    messageId: `<${crypto.randomUUID()}@${domain}>`,
    headers: { 'X-Entity-Ref-ID': crypto.randomUUID(), 'Auto-Submitted': 'auto-generated' },
  });
  return true;
}

/** A simple, table-based layout that renders consistently in every mail client. */
function layout({ heading, intro, code, footer }: { heading: string; intro: string; code: string; footer: string }) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${esc(heading)}</title></head>
<body style="margin:0;padding:0;background:#f4f6fa;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fa;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:12px;border:1px solid #e3e8f0;">
        <tr><td style="padding:28px 32px 8px;font-family:Arial,Helvetica,sans-serif;">
          <p style="margin:0;font-size:15px;font-weight:bold;color:#2e90fa;">${BRAND}</p>
          <h1 style="margin:16px 0 8px;font-size:20px;line-height:28px;color:#111827;">${esc(heading)}</h1>
          <p style="margin:0;font-size:15px;line-height:22px;color:#374151;">${esc(intro)}</p>
        </td></tr>
        <tr><td align="center" style="padding:20px 32px;">
          <div style="display:inline-block;padding:14px 24px;border-radius:10px;background:#eef5ff;border:1px solid #cfe2ff;font-family:'Courier New',Courier,monospace;font-size:30px;font-weight:bold;letter-spacing:8px;color:#111827;">${esc(code)}</div>
        </td></tr>
        <tr><td style="padding:0 32px 28px;font-family:Arial,Helvetica,sans-serif;">
          <p style="margin:0;font-size:13px;line-height:20px;color:#6b7280;">${esc(footer)}</p>
        </td></tr>
      </table>
      <p style="margin:16px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#9ca3af;">${BRAND} · This is an automated message, please do not reply.</p>
    </td></tr>
  </table>
</body>
</html>`;
}

/**
 * Email a password-reset code. In production a delivery failure is reported to
 * the caller (so the app can say so) instead of leaving the user waiting.
 */
export async function sendOtpEmail(to: string, code: string, minutes = 10): Promise<void> {
  const subject = `${code} is your ${BRAND} password reset code`;
  const intro = `Use this code to reset your ${BRAND} password. It expires in ${minutes} minutes.`;
  const footer = `If you didn't ask to reset your password, you can safely ignore this email — your password won't change. Never share this code with anyone.`;
  const text = `${BRAND}\n\n${intro}\n\nYour code: ${code}\n\n${footer}\n`;
  const html = layout({ heading: 'Reset your password', intro, code, footer });

  let sent = false;
  try {
    sent = await sendEmail(to, subject, html, text);
  } catch (err) {
    logger.error(`[email] OTP email to ${to} failed: ${(err as Error).message}`);
    if (config.isProduction) {
      throw new AppError(httpStatus.SERVICE_UNAVAILABLE, "We couldn't send the email right now. Please try again in a minute.");
    }
  }
  if (!sent && !config.isProduction) logger.info(`[auth] OTP for ${to}: ${code} (email not sent)`);
}
