import { readValue, writeValue } from './storage';

// Synthesised sound effects plus a light haptic tap. Everything is generated
// with WebAudio, so there are no audio files to load. The mute choice persists.
const KEY = 'muted';

let muted = readValue<boolean>(KEY, false);
let ctx: AudioContext | null = null;

export function isMuted(): boolean {
  return muted;
}

export function setMuted(next: boolean): void {
  muted = next;
  writeValue(KEY, next);
}

function note(freq: number, delayMs = 0, durationMs = 110, volume = 0.07, type: OscillatorType = 'triangle') {
  if (muted || typeof AudioContext === 'undefined') return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const at = ctx.currentTime + delayMs / 1000;
    const end = at + durationMs / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(end + 0.02);
  } catch {
    // Audio is a nicety - never let it break a round.
  }
}

function buzz(pattern: number | number[]) {
  if (!muted && typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(pattern);
}

// Major pentatonic steps, so a growing streak climbs a scale that never clashes.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const pitch = (semitones: number) => 440 * 2 ** (semitones / 12);

export const sfx = {
  tap() {
    note(520, 0, 45, 0.03, 'sine');
    buzz(6);
  },
  /** `streak` is the streak before this answer; each step raises the pitch. */
  correct(streak: number) {
    const step = SCALE[Math.min(streak, SCALE.length - 1)];
    note(pitch(step));
    note(pitch(step + 7), 70, 140);
    buzz(12);
  },
  wrong() {
    note(190, 0, 170, 0.08);
    note(140, 90, 220, 0.08);
    buzz([30, 40, 30]);
  },
  bonusLife() {
    [12, 16, 19, 24].forEach((s, i) => note(pitch(s), 120 + i * 70, 150));
  },
  win() {
    [0, 4, 7, 12, 16].forEach((s, i) => note(pitch(s), i * 85, 230));
    buzz([15, 40, 25]);
  },
  over() {
    [7, 4, 0].forEach((s, i) => note(pitch(s - 12), i * 130, 240));
  },
};
