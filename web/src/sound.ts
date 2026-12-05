// Sound effects made in the browser with Web Audio: no sound files are shipped.
// Sound is off until the visitor turns it on, and stays off when reduced motion is asked for.
let ctx: AudioContext | null = null;
let on = false;

export const soundOn = () => on;
export function setSound(value: boolean) {
  on = value;
  if (on && !ctx) ctx = new AudioContext();
  if (on) void ctx?.resume();
}

/** A rush of air: filtered noise that sweeps up or down. Used when the 3D scene changes shape. */
export function whoosh(direction: 'up' | 'down' = 'up', seconds = 0.55) {
  if (!on || !ctx) return;
  const t = ctx.currentTime, n = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, n, ctx.sampleRate), data = buffer.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.Q.value = 1.4;
  const [from, to] = direction === 'up' ? [220, 2600] : [2600, 220];
  filter.frequency.setValueAtTime(from, t); filter.frequency.exponentialRampToValueAtTime(to, t + seconds);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.22, t + seconds * 0.35); gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  src.connect(filter).connect(gain).connect(ctx.destination); src.start(t);
}

/** A short low knock: parts landing in place, or a stamp coming down. */
export function thud() {
  if (!on || !ctx) return;
  const t = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = 'sine'; osc.frequency.setValueAtTime(150, t); osc.frequency.exponentialRampToValueAtTime(42, t + 0.16);
  gain.gain.setValueAtTime(0.35, t); gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  osc.connect(gain).connect(ctx.destination); osc.start(t); osc.stop(t + 0.24);
}
