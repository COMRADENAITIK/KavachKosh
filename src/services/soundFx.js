const SOUND_STORAGE_KEY = 'kavachkosh.sound_enabled';

let audioCtx = null;
let memoryEnabled = true;

function getStorage() {
  try {
    const ls = globalThis.localStorage;
    if (ls && typeof ls.getItem === 'function' && typeof ls.setItem === 'function') {
      return ls;
    }
    return null;
  } catch {
    return null;
  }
}

export function isSoundEnabled() {
  const storage = getStorage();
  if (!storage) return memoryEnabled;
  try {
    const raw = storage.getItem(SOUND_STORAGE_KEY);
    if (raw === null || raw === undefined) return memoryEnabled;
    return raw !== 'false';
  } catch {
    return memoryEnabled;
  }
}

export function setSoundEnabled(enabled) {
  const value = Boolean(enabled);
  memoryEnabled = value;
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(SOUND_STORAGE_KEY, String(value));
    } catch {
      /* ignore storage errors in restricted contexts */
    }
  }
  return value;
}

export function toggleSoundEnabled() {
  return setSoundEnabled(!isSoundEnabled());
}

export function resetSoundContextForTest() {
  audioCtx = null;
}

function getAudioContext() {
  if (typeof globalThis.window === 'undefined') return null;
  const Ctor = globalThis.window.AudioContext || globalThis.window.webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
    try {
      const maybePromise = audioCtx.resume();
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
      }
    } catch {
      /* ignore gesture resume error */
    }
  }
  return audioCtx;
}

export function unlockAudio() {
  return getAudioContext();
}

function scheduleTone({
  ctx,
  freqStart,
  freqEnd = freqStart,
  duration = 0.08,
  delay = 0,
  type = 'sine',
  peakGain = 0.08,
}) {
  if (!ctx) return;
  try {
    const startAt = (ctx.currentTime || 0) + delay;
    const stopAt = startAt + duration;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startAt);
    if (freqEnd !== freqStart && typeof osc.frequency.exponentialRampToValueAtTime === 'function') {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), stopAt);
    }

    gain.gain.setValueAtTime(0.0001, startAt);
    if (typeof gain.gain.linearRampToValueAtTime === 'function') {
      gain.gain.linearRampToValueAtTime(peakGain, startAt + Math.min(0.015, duration * 0.25));
    }
    if (typeof gain.gain.exponentialRampToValueAtTime === 'function') {
      gain.gain.exponentialRampToValueAtTime(0.0001, stopAt);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startAt);
    osc.stop(stopAt + 0.01);
  } catch {
    /* ignore Web Audio scheduling errors */
  }
}

function withAudio(fn) {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  fn(ctx);
}

/** Subtle soft click on button and tab taps. */
export function playTap() {
  withAudio((ctx) => {
    scheduleTone({
      ctx,
      freqStart: 560,
      freqEnd: 420,
      duration: 0.032,
      type: 'triangle',
      peakGain: 0.04,
    });
  });
}

/** Crisp rising dual-tone when recording starts. */
export function playRecordStart() {
  withAudio((ctx) => {
    scheduleTone({ ctx, freqStart: 440, duration: 0.075, delay: 0, type: 'sine', peakGain: 0.075 });
    scheduleTone({ ctx, freqStart: 660, duration: 0.11, delay: 0.07, type: 'sine', peakGain: 0.085 });
  });
}

/** Crisp falling dual-tone when recording stops. */
export function playRecordStop() {
  withAudio((ctx) => {
    scheduleTone({ ctx, freqStart: 587.33, duration: 0.075, delay: 0, type: 'sine', peakGain: 0.075 });
    scheduleTone({ ctx, freqStart: 392, duration: 0.12, delay: 0.07, type: 'sine', peakGain: 0.075 });
  });
}

/** Warm celebratory triad shimmer when SHA-256 Proof Sealed triggers. */
export function playProofSealed() {
  withAudio((ctx) => {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      scheduleTone({
        ctx,
        freqStart: freq,
        duration: idx === notes.length - 1 ? 0.28 : 0.18,
        delay: idx * 0.055,
        type: 'triangle',
        peakGain: 0.07,
      });
    });
  });
}

/** Distinct gentle warning chime on Wage Theft Alert. */
export function playTheftAlert() {
  withAudio((ctx) => {
    scheduleTone({ ctx, freqStart: 698.46, duration: 0.11, delay: 0, type: 'triangle', peakGain: 0.085 });
    scheduleTone({ ctx, freqStart: 523.25, duration: 0.16, delay: 0.12, type: 'triangle', peakGain: 0.09 });
  });
}
