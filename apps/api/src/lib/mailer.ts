import nodemailer, { type Transporter } from 'nodemailer';
import { appUrl, smtpSettings } from './runtime';

let transporter: Transporter | null = null;
let transporterFingerprint = '';
let warnedDisabled = false;

function getTransporter(): Transporter | null {
  const smtp = smtpSettings();
  if (!smtp.configured) {
    if (!warnedDisabled) {
      warnedDisabled = true;
      // One line, no secrets: the operator can see why invites/resets won't mail.
      console.log('SMTP is not configured; invite and reset emails are disabled.');
    }
    return null;
  }
  // Rebuild when the operator edits SMTP settings in the parent area.
  const fingerprint = [smtp.host, smtp.port, smtp.secure, smtp.user, smtp.pass].join('\u0000');
  if (!transporter || fingerprint !== transporterFingerprint) {
    transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
    transporterFingerprint = fingerprint;
  }
  return transporter;
}

/** Best-effort send. Never throws and never logs the recipient or body. */
export async function sendMail(opts: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<boolean> {
  const t = getTransporter();
  if (!t) return false;
  try {
    await t.sendMail({ from: smtpSettings().from, ...opts });
    return true;
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : 'unknown';
    console.error(`email send failed (${code})`);
    return false;
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function layout(title: string, body: string): string {
  return `<!doctype html><html><body style="margin:0;background:#fff7ea;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#1f2430">
  <div style="max-width:520px;margin:0 auto;padding:28px 20px">
    <div style="font-size:22px;font-weight:800;margin-bottom:6px">🧪 KidLab</div>
    <h1 style="font-size:20px;margin:0 0 14px">${escapeHtml(title)}</h1>
    <div style="background:#ffffff;border:2px solid #eadfce;border-radius:18px;padding:18px;font-size:15px;line-height:1.55">${body}</div>
    <p style="font-size:12px;color:#6b7280;margin-top:18px">This message was sent by the KidLab server you use. Nothing else leaves this server.</p>
  </div></body></html>`;
}

export function inviteEmail(input: {
  code: string;
  inviteeName: string;
  expiresAt: number;
}): { subject: string; text: string; html: string } {
  const base = appUrl();
  const link = base ? `${base}/join/${encodeURIComponent(input.code)}` : '';
  const expires = new Date(input.expiresAt).toUTCString();
  const text = [
    `You're invited to KidLab, ${input.inviteeName}!`,
    '',
    `Join code: ${input.code}`,
    link ? `Open this link: ${link}` : '',
    `The code works once and expires on ${expires}.`,
    '',
    'If you were not expecting this, you can ignore this email.',
  ]
    .filter(Boolean)
    .join('\n');
  const html = layout(
    `You're invited to KidLab!`,
    `<p>Hi ${escapeHtml(input.inviteeName)} — you're invited to learn to code on KidLab.</p>
     <p style="font-size:22px;font-weight:800;letter-spacing:2px;background:#fff1d6;border-radius:12px;padding:14px;text-align:center">${escapeHtml(input.code)}</p>
     ${link ? `<p><a href="${escapeHtml(link)}" style="display:inline-block;background:#ff6b5e;color:#fff;text-decoration:none;font-weight:700;padding:12px 18px;border-radius:12px">Join KidLab</a></p>` : ''}
     <p>The code works once and expires on ${escapeHtml(expires)}.</p>`,
  );
  return { subject: "You're invited to KidLab", text, html };
}

export function resetEmail(input: {
  username: string;
  token: string;
  expiresAt: number;
}): { subject: string; text: string; html: string } {
  const base = appUrl();
  const link = base ? `${base}/reset/${encodeURIComponent(input.token)}` : '';
  const expires = new Date(input.expiresAt).toUTCString();
  const text = [
    `Someone asked to reset the KidLab password for "${input.username}".`,
    '',
    link ? `Open this link to choose a new password: ${link}` : `Reset code: ${input.token}`,
    `The link works once and expires on ${expires}.`,
    '',
    "If this wasn't you, you can ignore this email — your password will not change.",
  ]
    .filter(Boolean)
    .join('\n');
  const html = layout(
    'Reset your KidLab password',
    `<p>A new password was requested for <strong>${escapeHtml(input.username)}</strong>.</p>
     ${link ? `<p><a href="${escapeHtml(link)}" style="display:inline-block;background:#ff6b5e;color:#fff;text-decoration:none;font-weight:700;padding:12px 18px;border-radius:12px">Choose a new password</a></p>` : ''}
     <p>The link works once and expires on ${escapeHtml(expires)}.</p>
     <p>If this wasn't you, ignore this email — your password will not change.</p>`,
  );
  return { subject: 'Reset your KidLab password', text, html };
}
