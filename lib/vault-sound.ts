"use client";

const MUTE_STORAGE_KEY = "freelanceflow_vault_muted";
const COIN_SOUND_URL = "/sound/coin-drop.mp3";

let sharedAudioContext: AudioContext | null = null;
let cachedCoinBuffer: AudioBuffer | null = null;
let loadingCoinPromise: Promise<AudioBuffer | null> | null = null;

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioContext || sharedAudioContext.state === "closed") {
    sharedAudioContext = new AudioCtx();
  }
  return sharedAudioContext;
}

async function ensureCoinBufferLoaded(
  ctx: AudioContext
): Promise<AudioBuffer | null> {
  if (cachedCoinBuffer) return cachedCoinBuffer;
  if (loadingCoinPromise) return loadingCoinPromise;

  loadingCoinPromise = (async () => {
    try {
      const response = await fetch(COIN_SOUND_URL, { cache: "force-cache" });
      if (!response.ok) return null;
      const arrayBuf = await response.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
      cachedCoinBuffer = decoded;
      return decoded;
    } catch {
      return null;
    } finally {
      loadingCoinPromise = null;
    }
  })();

  return loadingCoinPromise;
}

function playDecodedBuffer(ctx: AudioContext, buffer: AudioBuffer): void {
  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(0.88, ctx.currentTime);

  source.connect(gainNode);
  gainNode.connect(ctx.destination);
  source.start(0);
}

function playSyntheticCoinFallback(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.14, now);
  masterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
  masterGain.connect(ctx.destination);

  const strikes: Array<{
    startOffset: number;
    freq: number;
    endFreq: number;
    duration: number;
    gain: number;
  }> = [
    { startOffset: 0, freq: 1567.98, endFreq: 2093.0, duration: 0.24, gain: 0.5 },
    { startOffset: 0.09, freq: 2093.0, endFreq: 2637.02, duration: 0.32, gain: 0.45 },
  ];

  for (const s of strikes) {
    const osc = ctx.createOscillator();
    const voiceGain = ctx.createGain();
    const t0 = now + s.startOffset;

    osc.type = "sine";
    osc.frequency.setValueAtTime(s.freq, t0);
    osc.frequency.exponentialRampToValueAtTime(s.endFreq, t0 + 0.06);

    voiceGain.gain.setValueAtTime(0.001, t0);
    voiceGain.gain.linearRampToValueAtTime(s.gain, t0 + 0.008);
    voiceGain.gain.exponentialRampToValueAtTime(0.001, t0 + s.duration);

    osc.connect(voiceGain);
    voiceGain.connect(masterGain);
    osc.start(t0);
    osc.stop(t0 + s.duration + 0.02);
  }
}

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

/** Call synchronously on a user gesture (submit/click) so async saves can play the coin MP3 immediately. */
export function unlockVaultAudio(): void {
  if (typeof window === "undefined" || isVaultSoundMuted()) return;
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    void ensureCoinBufferLoaded(ctx);
  } catch {
    // Ignore audio context unlock restrictions
  }
}

/**
 * Plays the custom `/sound/coin-drop.mp3` coin drop audio when recording a payment.
 * Uses pre-decoded Web Audio buffer for reliable post-await playback, with HTMLAudio fallback.
 */
export function playVaultCoinChime(): void {
  if (typeof window === "undefined") return;
  if (isVaultSoundMuted()) return;

  try {
    const ctx = getOrCreateAudioContext();

    if (ctx) {
      const runWithContext = async () => {
        if (ctx.state === "suspended") {
          await ctx.resume().catch(() => {});
        }
        const buffer = await ensureCoinBufferLoaded(ctx);
        if (buffer) {
          playDecodedBuffer(ctx, buffer);
          return;
        }
        // Try HTMLAudio if WebAudio fetch/decode failed
        const fallbackEl = new Audio(COIN_SOUND_URL);
        fallbackEl.volume = 0.85;
        await fallbackEl.play().catch(() => {
          playSyntheticCoinFallback(ctx);
        });
      };

      void runWithContext().catch(() => {
        const el = new Audio(COIN_SOUND_URL);
        el.volume = 0.85;
        void el.play().catch(() => {});
      });
      return;
    }

    const audio = new Audio(COIN_SOUND_URL);
    audio.volume = 0.85;
    void audio.play().catch(() => {});
  } catch {
    // Non-critical enhancement
  }
}
