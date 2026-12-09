"use client";

const MUTE_STORAGE_KEY = "freelanceflow_vault_muted";

export function isVaultSoundMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function setVaultSoundMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? "true" : "false");
  } catch {
    // Ignore storage errors in private browsing modes
  }
}

/**
 * Plays a gentle two-harmonic metallic gold coin chime using Web Audio API.
 * Respects mute setting and reduced-motion preferences without external audio assets.
 */
export function playVaultCoinChime(): void {
  if (typeof window === "undefined") return;
  if (isVaultSoundMuted()) return;

  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.08, now);
    masterGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.36);
    masterGain.connect(ctx.destination);

    // Primary bright strike
    const osc1 = ctx.createOscillator();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(1318.5, now); // E6
    osc1.frequency.exponentialRampToValueAtTime(1760, now + 0.09); // A6
    osc1.connect(masterGain);
    osc1.start(now);
    osc1.stop(now + 0.35);

    // Warm metallic harmonic shimmer
    const osc2 = ctx.createOscillator();
    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.4, now);
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(2637, now + 0.03); // E7
    osc2.connect(harmGain);
    harmGain.connect(masterGain);
    osc2.start(now + 0.03);
    osc2.stop(now + 0.3);

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 450);
  } catch {
    // Non-critical sensory enhancement; silently skip if blocked
  }
}
