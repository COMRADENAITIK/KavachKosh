import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  isSoundEnabled,
  setSoundEnabled,
  toggleSoundEnabled,
  playTap,
  playRecordStart,
  playRecordStop,
  playProofSealed,
  playTheftAlert,
  resetSoundContextForTest,
} from '../src/services/soundFx.js';

function createMockAudioContext() {
  const createNode = () => ({
    frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() },
    gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() },
    type: 'sine',
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  });

  const ctx = {
    state: 'suspended',
    currentTime: 0,
    destination: {},
    resume: vi.fn(async () => {
      ctx.state = 'running';
    }),
    createOscillator: vi.fn(() => createNode()),
    createGain: vi.fn(() => createNode()),
  };
  return ctx;
}

describe('soundFx Web Audio tactile sound synthesizer', () => {
  beforeEach(() => {
    resetSoundContextForTest();
    globalThis.localStorage?.clear?.();
    setSoundEnabled(true);
  });

  it('persists Sound Effects On/Off state and defaults to ON', () => {
    expect(isSoundEnabled()).toBe(true);
    expect(toggleSoundEnabled()).toBe(false);
    expect(isSoundEnabled()).toBe(false);
    expect(toggleSoundEnabled()).toBe(true);
    expect(isSoundEnabled()).toBe(true);
  });

  it('synthesizes tap, record start/stop, proof sealed chord, and theft alert without throwing', () => {
    const mockCtx = createMockAudioContext();
    const AudioCtxCtor = vi.fn(function MockAudioContext() {
      return mockCtx;
    });
    globalThis.window = { AudioContext: AudioCtxCtor };

    playTap();
    playRecordStart();
    playRecordStop();
    playProofSealed();
    playTheftAlert();

    expect(mockCtx.resume).toHaveBeenCalled();
    // 1 (tap) + 2 (start) + 2 (stop) + 4 (chord) + 2 (theft warning) = 11 oscillators
    expect(mockCtx.createOscillator).toHaveBeenCalledTimes(11);
    expect(mockCtx.createGain).toHaveBeenCalledTimes(11);

    delete globalThis.window;
  });

  it('produces zero audio nodes when sound effects are turned OFF', () => {
    const mockCtx = createMockAudioContext();
    globalThis.window = { AudioContext: () => mockCtx };
    setSoundEnabled(false);

    playTap();
    playProofSealed();
    playTheftAlert();

    expect(mockCtx.createOscillator).not.toHaveBeenCalled();

    delete globalThis.window;
  });
});
