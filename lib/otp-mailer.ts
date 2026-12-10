import nodemailer from "nodemailer";
import { Resend } from "resend";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildOtpEmailContent(
  recipientName: string,
  otpCode: string,
  purpose: "register" | "reset-password" = "register"
) {
  const safeName = escapeHtml(recipientName || "Freelancer");
  const safeCode = escapeHtml(otpCode);

  const isReset = purpose === "reset-password";
  const subject = isReset
    ? `${otpCode} is your FreelanceFlow password reset code`
    : `${otpCode} is your FreelanceFlow Vault verification code`;

  const heading = isReset
    ? "Reset your Vault password"
    : "Confirm your email address";

  const introLine = isReset
    ? `Hi ${safeName}, enter this 6-digit security code to choose a new FreelanceFlow password:`
    : `Hi ${safeName}, enter this 6-digit verification code to unlock your new FreelanceFlow workspace:`;

  const text = [
    `Hi ${recipientName || "Freelancer"},`,
    "",
    isReset
      ? `Your FreelanceFlow password reset code is: ${otpCode}`
      : `Your FreelanceFlow verification code is: ${otpCode}`,
    "",
    "This code expires in 5 minutes. Do not share it with anyone.",
    isReset
      ? "If you did not request a password reset, you can safely ignore this email."
      : "If you did not request this account registration, you can safely ignore this email.",
  ].join("\n");

  const html = `
    <div style="margin:0;padding:32px 16px;background:#0E0E10;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#F2EEE6;">
      <div style="max-width:480px;margin:0 auto;border:1px solid #3A3326;border-radius:20px;background:#161618;padding:32px;">
        <div style="display:inline-block;padding:4px 12px;border-radius:99px;border:1px solid #4A4233;color:#D9B876;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;">
          FreelanceFlow Vault
        </div>
        <h1 style="margin:18px 0 8px;font-size:24px;font-weight:400;color:#F2EEE6;">
          ${heading}
        </h1>
        <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#8E8A83;">
          ${introLine}
        </p>
        <div style="padding:18px;border-radius:14px;border:1px solid #4A4233;background:#211D14;text-align:center;">
          <span style="font-family:monospace;font-size:32px;font-weight:700;letter-spacing:0.28em;color:#D9B876;">
            ${safeCode}
          </span>
        </div>
        <p style="margin:20px 0 0;font-size:12px;line-height:1.6;color:#8E8A83;">
          This code expires in 5 minutes (max 3 attempts). If you didn&apos;t request this, ignore this email safely.
        </p>
      </div>
    </div>
  `.trim();

  return { subject, text, html };
}

export async function sendOtpVerificationEmail(params: {
  toEmail: string;
  recipientName: string;
  otpCode: string;
  purpose?: "register" | "reset-password";
}): Promise<void> {
  const { subject, text, html } = buildOtpEmailContent(
    params.recipientName,
    params.otpCode,
    params.purpose ?? "register"
  );

  const resendKey = process.env.RESEND_API_KEY?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();

  let resendFailureReason: string | null = null;

  if (resendKey) {
    const fromEmail =
      process.env.RESEND_FROM_EMAIL?.trim() ||
      "FreelanceFlow <onboarding@resend.dev>";
    const resend = new Resend(resendKey);
    const { error } = await resend.emails.send({
      from: fromEmail,
      to: params.toEmail,
      subject,
      text,
      html,
    });

    if (!error) {
      return;
    }

    resendFailureReason = error.message;
    // Fall through cleanly to SMTP if configured (useful when Resend sandbox restricts recipients)
    if (!smtpUser || !smtpPass) {
      throw new Error(
        `Unable to deliver OTP via Resend: ${error.message}. Verify your sender domain in Resend or add SMTP_USER / SMTP_PASS in .env.local.`
      );
    }
  }

  if (smtpUser && smtpPass) {
    const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
    const port = Number(process.env.SMTP_PORT?.trim() || "465");
    const fromAddress = process.env.SMTP_FROM?.trim() || smtpUser;

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    await transporter.sendMail({
      from: `"FreelanceFlow Vault" <${fromAddress}>`,
      to: params.toEmail,
      subject,
      text,
      html,
    });
    return;
  }

  throw new Error(
    resendFailureReason ||
      "Email OTP delivery is not configured. Add RESEND_API_KEY or Gmail SMTP (SMTP_USER & SMTP_PASS) in .env.local."
  );
}
