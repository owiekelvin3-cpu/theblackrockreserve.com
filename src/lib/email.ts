import nodemailer from "nodemailer";
import type SMTPTransport from "nodemailer/lib/smtp-transport";

export type SendEmailOptions = {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  attachments?: Array<{
    filename: string;
    content: Buffer;
    cid?: string;
    contentType?: string;
  }>;
};

export type EmailProvider = "smtp" | "resend" | "none";

const SUPPORT_INBOX = "blackrockreservesupport@gmail.com";

let smtpTransporter: nodemailer.Transporter<SMTPTransport.SentMessageInfo> | null = null;

/** Google app passwords are often copied with spaces — strip them. */
export function normalizeSmtpPassword(raw: string | undefined): string {
  return (raw ?? "").replace(/\s+/g, "");
}

export function getSmtpUser(): string | null {
  const user = process.env.GMAIL_USER?.trim() || process.env.SMTP_USER?.trim();
  return user || null;
}

export function getSmtpPassword(): string | null {
  const pass = normalizeSmtpPassword(
    process.env.GMAIL_APP_PASSWORD ?? process.env.SMTP_PASSWORD
  );
  return pass || null;
}

function getResendApiKey(): string | null {
  return process.env.RESEND_API_KEY?.trim() || null;
}

export function getEmailProvider(): EmailProvider {
  if (getSmtpUser() && getSmtpPassword()) return "smtp";
  if (getResendApiKey()) return "resend";
  return "none";
}

export function isEmailConfigured(): boolean {
  return getEmailProvider() !== "none";
}

export function getSupportReplyTo(): string {
  return (
    process.env.NOTIFY_EMAIL?.trim() ||
    process.env.GMAIL_USER?.trim() ||
    SUPPORT_INBOX
  );
}

function looksLikeGmailAddress(value: string) {
  return /@gmail\.com\s*>?$/i.test(value) || /@googlemail\.com\s*>?$/i.test(value);
}

export function getFromAddress(): string {
  const provider = getEmailProvider();
  const configured = process.env.EMAIL_FROM?.trim();
  const smtpUser = getSmtpUser();

  if (provider === "smtp") {
    if (configured && smtpUser && configured.toLowerCase().includes(smtpUser.toLowerCase())) {
      return configured;
    }
    if (smtpUser) return `"Blackrock Reserve" <${smtpUser}>`;
  }

  if (provider === "resend") {
    if (configured && !looksLikeGmailAddress(configured)) return configured;
    return "Blackrock Reserve <onboarding@resend.dev>";
  }

  if (configured) return configured;
  return `"Blackrock Reserve" <${SUPPORT_INBOX}>`;
}

function getSmtpTransporter() {
  if (smtpTransporter) return smtpTransporter;

  const user = getSmtpUser();
  const pass = getSmtpPassword();

  if (!user || !pass) {
    throw new Error(
      "SMTP not configured. Set GMAIL_USER and GMAIL_APP_PASSWORD (or SMTP_USER and SMTP_PASSWORD)."
    );
  }

  const host = process.env.SMTP_HOST?.trim();
  if (host) {
    const port = Number(process.env.SMTP_PORT ?? 587);
    smtpTransporter = nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === "true" || port === 465,
      auth: { user, pass },
    });
  } else {
    smtpTransporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user, pass },
    });
  }

  return smtpTransporter;
}

async function sendViaSmtp(options: SendEmailOptions) {
  await getSmtpTransporter().sendMail({
    from: getFromAddress(),
    to: options.to,
    replyTo: options.replyTo ?? getSupportReplyTo(),
    subject: options.subject,
    html: options.html,
    text: options.text,
    attachments: options.attachments?.map((file) => ({
      filename: file.filename,
      content: file.content,
      contentType: file.contentType,
      cid: file.cid,
      contentDisposition: file.cid ? "inline" : "attachment",
    })),
  });
}

async function sendViaResend(options: SendEmailOptions) {
  const key = getResendApiKey();
  if (!key) throw new Error("RESEND_API_KEY is not set");

  const payload: Record<string, unknown> = {
    from: getFromAddress(),
    to: [options.to],
    reply_to: options.replyTo ?? getSupportReplyTo(),
    subject: options.subject,
    html: options.html,
    text: options.text,
  };

  if (options.attachments?.length) {
    payload.attachments = options.attachments.map((file) => ({
      filename: file.filename,
      content: file.content.toString("base64"),
      content_type: file.contentType,
      content_id: file.cid,
    }));
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Email send failed (${res.status}): ${body.slice(0, 400)}`);
  }
}

export async function sendEmail(
  options: SendEmailOptions
): Promise<{ sent: boolean; dev?: boolean; provider?: EmailProvider }> {
  const provider = getEmailProvider();

  if (provider === "none") {
    if (process.env.NODE_ENV === "development") {
      console.log(`\n[DEV EMAIL]\nTo: ${options.to}\nSubject: ${options.subject}\n${options.text}\n`);
      return { sent: true, dev: true, provider: "none" };
    }
    throw new Error(
      "Email service is not configured. Set GMAIL_USER and GMAIL_APP_PASSWORD, or RESEND_API_KEY."
    );
  }

  if (provider === "smtp") {
    await sendViaSmtp(options);
  } else {
    await sendViaResend(options);
  }
  return { sent: true, provider };
}

export function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}
