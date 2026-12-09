import { getApp, getApps, initializeApp, type FirebaseOptions } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
} from "firebase/auth";

function getFirebaseConfig(): FirebaseOptions | null {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim();

  if (!apiKey || !authDomain || !projectId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    ...(appId ? { appId } : {}),
  };
}

export function isFirebaseGoogleConfigured(): boolean {
  return getFirebaseConfig() !== null;
}

export async function signInWithFirebaseGoogle(): Promise<{
  idToken: string;
  email: string;
  name: string;
}> {
  const config = getFirebaseConfig();
  if (!config) {
    throw new Error(
      "Firebase Google Sign-In is not configured yet. Add NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, and NEXT_PUBLIC_FIREBASE_PROJECT_ID in .env.local."
    );
  }

  const app = getApps().length > 0 ? getApp() : initializeApp(config);
  const auth = getAuth(app);
  const provider = new GoogleAuthProvider();
  provider.addScope("email");
  provider.addScope("profile");
  provider.setCustomParameters({ prompt: "select_account" });

  try {
    const result = await signInWithPopup(auth, provider);
    const idToken = await result.user.getIdToken(true);
    const email = result.user.email ?? "";
    const name = result.user.displayName ?? "";

    // Keep Auth.js HTTP-only JWT cookie as the single source of session truth
    await firebaseSignOut(auth).catch(() => {});

    if (!idToken || !email) {
      throw new Error("Google did not return a verified email address.");
    }

    return { idToken, email, name };
  } catch (err) {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code ?? "")
        : "";

    if (code === "auth/popup-closed-by-user") {
      throw new Error("Google sign-in popup was closed before completing.");
    }
    if (code === "auth/popup-blocked") {
      throw new Error(
        "Browser blocked the Google sign-in popup. Allow popups for localhost and try again."
      );
    }
    if (code === "auth/unauthorized-domain") {
      throw new Error(
        "This domain is not authorized in Firebase Console -> Authentication -> Settings -> Authorized domains."
      );
    }
    if (err instanceof Error) {
      throw err;
    }
    throw new Error("Unable to sign in with Google right now.");
  }
}
