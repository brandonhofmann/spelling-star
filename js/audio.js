let audioCtx = null;
let muted = false;
const buffers = {};

function getCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

export async function loadSound(name, url) {
  try {
    const resp = await fetch(url);
    const data = await resp.arrayBuffer();
    buffers[name] = await getCtx().decodeAudioData(data);
  } catch (e) {
    console.warn(`Could not load sound: ${name}`, e);
  }
}

export function playSound(name) {
  if (muted || !buffers[name]) return;
  const ctx = getCtx();
  const source = ctx.createBufferSource();
  source.buffer = buffers[name];
  source.connect(ctx.destination);
  source.start(0);
}

export function playTone(freq = 440, duration = 0.15, type = 'sine') {
  if (muted) return;
  const ctx = getCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.3, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

export function playCorrect() {
  if (buffers.correct) { playSound('correct'); } else { playTone(880, 0.15); playTone(1100, 0.15); }
}

export function playWrong() {
  if (buffers.wrong) { playSound('wrong'); } else { playTone(220, 0.2, 'square'); }
}

export function playCelebrate() {
  if (buffers.celebrate) { playSound('celebrate'); } else {
    playTone(523, 0.12); setTimeout(() => playTone(659, 0.12), 120);
    setTimeout(() => playTone(784, 0.12), 240); setTimeout(() => playTone(1047, 0.3), 360);
  }
}

export function playTap() {
  if (buffers.tap) { playSound('tap'); } else { playTone(600, 0.05); }
}

export function setMuted(val) { muted = val; }
export function isMuted() { return muted; }

export function unlockAudio() {
  const ctx = getCtx();
  if (ctx.state === 'suspended') {
    ctx.resume();
  }
}
