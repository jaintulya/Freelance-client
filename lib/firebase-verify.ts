import { createRemoteJWKSet, jwtVerify } from "jose";

const FIREBASE_JWKS = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
  )
);

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  name: string;
  picture: string;
}

/**
 * Cryptographically verifies a Firebase ID Token against Google's official JWKS
 * for the configured Firebase project. Never trusts raw email/UID payloads.
 */
export async function verifyFirebaseIdToken(
  idToken: string
): Promise<VerifiedFirebaseUser> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  if (!projectId) {
    throw new Error(
      "Server is missing NEXT_PUBLIC_FIREBASE_PROJECT_ID for Firebase token verification."
    );
  }

  const trimmed = idToken.trim();
  if (!trimmed) {
    throw new Error("Missing Firebase authentication token.");
  }

  const { payload } = await jwtVerify(trimmed, FIREBASE_JWKS, {
    algorithms: ["RS256"],
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId,
  });

  const sub = typeof payload.sub === "string" ? payload.sub.trim() : "";
  if (!sub || sub.length > 128) {
    throw new Error("Invalid Firebase subject identifier.");
  }

  const email =
    typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const emailVerified = payload.email_verified === true;
  if (!email || !emailVerified) {
    throw new Error(
      "Google account must have a verified email address to enter FreelanceFlow."
    );
  }

  const authTime =
    typeof payload.auth_time === "number" ? payload.auth_time : 0;
  const nowSec = Math.floor(Date.now() / 1000);
  if (authTime > nowSec + 300) {
    throw new Error("Firebase token auth_time is invalid.");
  }

  const name =
    typeof payload.name === "string" && payload.name.trim().length >= 2
      ? payload.name.trim().slice(0, 100)
      : email.split("@")[0] || "Freelancer";

  const picture =
    typeof payload.picture === "string" ? payload.picture.trim() : "";

  return { uid: sub, email, name, picture };
}
