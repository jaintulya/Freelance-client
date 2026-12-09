import crypto from "crypto";

function getAssertionSecret(): string {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is required for OTP verification assertions.");
  }
  return secret;
}

export function createOtpLoginAssertion(userId: string): string {
  const expiresAt = Date.now() + 60_000;
  const nonce = crypto.randomBytes(12).toString("hex");
  const payload = `${userId}.${expiresAt}.${nonce}`;
  const signature = crypto
    .createHmac("sha256", getAssertionSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${signature}`;
}

export function verifyOtpLoginAssertion(assertion: string): string | null {
  try {
    const parts = assertion.split(".");
    if (parts.length !== 4) return null;
    const [userId, expiresAtRaw, nonce, signatureHex] = parts;
    if (!userId || !expiresAtRaw || !nonce || !signatureHex) return null;

    const expiresAt = Number(expiresAtRaw);
    if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) {
      return null;
    }

    const payload = `${userId}.${expiresAtRaw}.${nonce}`;
    const expectedHex = crypto
      .createHmac("sha256", getAssertionSecret())
      .update(payload)
      .digest("hex");

    const sigBuf = Buffer.from(signatureHex, "hex");
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

    return userId;
  } catch {
    return null;
  }
}
