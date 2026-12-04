import { getState } from "../store/store";

export function haptic(pattern: number | number[]) {
  if (!getState().settings.haptics) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* unsupported */
  }
}

let audio: AudioContext | null = null;

function ctx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!audio) audio = new AC();
  if (audio.state === "suspended") void audio.resume();
  return audio;
}

function tone(freq: number, start: number, dur: number, gain = 0.12, type: OscillatorType = "sine") {
  const ac = ctx();
  if (!ac) return;
  const t0 = ac.currentTime + start;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sound = {
  tick() {
    if (getState().settings.sound) tone(880, 0, 0.09, 0.08, "triangle");
  },
  go() {
    if (!getState().settings.sound) return;
    tone(660, 0, 0.12, 0.12, "triangle");
    tone(990, 0.12, 0.22, 0.12, "triangle");
  },
  check() {
    if (!getState().settings.sound) return;
    tone(520, 0, 0.08, 0.07, "sine");
    tone(780, 0.06, 0.12, 0.07, "sine");
  },
  win() {
    if (!getState().settings.sound) return;
    [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.35, 0.1, "triangle"));
  },
};
