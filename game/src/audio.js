// Synthesised rink sounds with WebAudio: stone rumble, granite clack,
// brush swish and a soft chime when points are counted. No audio files.
let ctx = null;
let master = null;
let rumble = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function noiseBuffer(seconds) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// Looping low rumble whose volume follows the delivered stone's speed.
export function setRumble(speed, sweeping) {
  if (!ctx) return;
  if (!rumble) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(2);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    rumble = { filter, gain };
  }
  const level = Math.min(0.34, speed * 0.09) + (sweeping ? 0.05 : 0);
  rumble.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.08);
  rumble.filter.frequency.setTargetAtTime(sweeping ? 900 : 320, ctx.currentTime, 0.1);
}

export function stopRumble() {
  if (rumble) rumble.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
}

// Granite on granite: a short bright knock, louder for harder hits.
export function playClack(impact) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1450 + Math.random() * 500, t);
  osc.frequency.exponentialRampToValueAtTime(620, t + 0.07);
  const gain = ctx.createGain();
  const level = Math.min(0.55, 0.1 + impact * 0.22);
  gain.gain.setValueAtTime(level, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + 0.12);
}

export function playRelease() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(0.35);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(500, t);
  filter.frequency.exponentialRampToValueAtTime(1600, t + 0.3);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

export function playScore(points) {
  if (!ctx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  for (let i = 0; i < Math.min(points, 4); i++) {
    const t = ctx.currentTime + i * 0.13;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = notes[i];
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + 0.55);
  }
}
