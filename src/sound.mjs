import { rail, noteHz, clamp, cut } from "./score.mjs";

// Each row is a vibration mode: ratio, relative level and amplitude decay
// time in seconds. The upper modes die away before the fundamental. This is
// an original resonator model, not a recording of earthquakes or a music box.
const modes = {
  Brass: [
    [1, 0.62, 0.44],
    [1.002, 0.19, 0.36],
    [2.01, 0.048, 0.15],
    [2.997, 0.072, 0.23],
    [5.46, 0.165, 0.078],
    [6.11, 0.039, 0.12],
    [9.4, 0.034, 0.028],
  ],
  Cedar: [
    [1, 0.72, 0.166],
    [2.002, 0.026, 0.13],
    [3.941, 0.25, 0.073],
    [8.19, 0.075, 0.02],
  ],
  Glass: [
    [1, 0.55, 0.75],
    [1.0016, 0.15, 0.8],
    [2.69, 0.105, 0.32],
    [3.96, 0.12, 0.28],
    [5.43, 0.04, 0.179],
    [8.917, 0.027, 0.12],
  ],
};
const tails = { Brass: 2.1, Cedar: 1.03, Glass: 3.25 };
const pools = new Map();
export function tine(voice, midi, sampleRate = 48000) {
  const key = [voice, midi, sampleRate].join("/");
  if (pools.has(key)) return pools.get(key);
  if (
    !Object.hasOwn(modes, voice) ||
    !rail.includes(midi) ||
    !(sampleRate >= 8000 && sampleRate <= 192000)
  )
    throw Error("Bad tine");
  const hz = noteHz(midi),
    pitchFactor = Math.sqrt(460 / hz);
  const tick = (2 * Math.PI * hz) / sampleRate;
  const n = Math.ceil(tails[voice] * sampleRate * clamp(pitchFactor, 0.78, 1.14)),
    out = new Float32Array(n);
  for (const [ratio, level, tau] of modes[voice]) {
    if (ratio * hz > sampleRate * 0.46) continue;
    const w = tick * ratio,
      step = 2 * Math.cos(w),
      loss = Math.exp(-1 / (sampleRate * tau * pitchFactor));
    let a = -Math.sin(w),
      b = 0,
      volume = level;
    for (let i = 0; i < n; i++) {
      out[i] += volume * b;
      const c = step * b - a;
      a = b;
      b = c;
      volume *= loss;
    }
  }
  // A brief impulse against the body of the instrument, plus felt on the tine.
  let seed = midi * 1381479,
    noise = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const fade = clamp((n - i) / (sampleRate * 0.028));
    if (t < 0.12) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const prev = noise;
      noise = 0.66 * noise + 0.34 * (seed / 2147483648 - 1);
      out[i] += (noise - prev * 0.55) * 0.32 * Math.exp(-t * 270);
      out[i] +=
        (0.125 * Math.sin(t * 2 * Math.PI * 188) + 0.069 * Math.sin(t * 2 * Math.PI * 310)) *
        Math.exp(-t * 61);
      out[i] *= 1 - Math.exp(-t * (voice === "Cedar" ? 1900 : 1000));
    }
    out[i] *= fade * 0.64;
  }
  if (pools.size >= 64) pools.clear();
  pools.set(key, out);
  return out;
}
export function gain(note) {
  return Math.pow(note.velocity / 101, 1.25) * 0.68;
}
export function balance(note) {
  const pos = (note.pan + 1) * Math.PI * 0.25;
  return [Math.cos(pos), Math.sin(pos)];
}
export function stereo(data, note, voice, start, hz) {
  const wave = tine(voice, note.midi, hz),
    volume = gain(note);
  const at = Math.round(start * hz);
  const [L, R] = balance(note);
  for (let i = Math.max(0, -at); i < Math.min(data[0].length - at, wave.length); i++) {
    const v = wave[i] * volume;
    data[0][i + at] += L * v;
    data[1][i + at] += R * v;
  }
}
export function render(piece, rate = 48000) {
  const samples = Math.ceil((cut.beats * piece.seconds + 3.9) * rate);
  const data = [new Float32Array(samples), new Float32Array(samples)];
  for (const n of piece.notes) stereo(data, n, piece.voice, n.tick * piece.seconds + 0.03, rate);
  return data;
}

export function wav(piece, rate = 48000) {
  const data = render(piece, rate),
    frames = data[0].length;
  const b = new Uint8Array(44 + frames * 4),
    w = new DataView(b.buffer);
  const put = (i, n) => w.setUint32(i, n, true),
    s = (i, n) => w.setInt16(i, n, true);
  const str = (i, text) => b.set(new TextEncoder().encode(text), i);
  str(0, "RIFF");
  put(4, 36 + frames * 4);
  str(8, "WAVEfmt ");
  put(16, 16);
  s(20, 1);
  s(22, 2);
  put(24, rate);
  put(28, rate * 4);
  s(32, 4);
  s(34, 16);
  str(36, "data");
  put(40, frames * 4);
  let peak = 0.0001;
  for (const ch of data) for (const x of ch) peak = Math.max(peak, Math.abs(x));
  const level = Math.min(2.25, 0.91 / peak) * 32767;
  for (let i = 0; i < frames; i++)
    for (let c = 0; c < 2; c++) s(44 + 4 * i + c * 2, Math.round(data[c][i] * level));
  return b;
}

// Browser playback shares the exact oscillator data with the file export.
// Construct the real context only on a user gesture. No microphone access.
export function speaker() {
  let ctx, volume, filmBus, film;
  let level = 0.67;
  const playing = new Set(),
    buffers = new Map();
  async function arm() {
    if (!ctx) {
      ctx = new AudioContext();
      volume = ctx.createGain();
      volume.gain.value = level;
      volume.connect(ctx.destination);
      filmBus = ctx.createGain();
      filmBus.gain.value = 0.84;
    }
    if (ctx.state !== "running") await ctx.resume();
    return ctx.currentTime;
  }
  function ring(note, voice, time) {
    if (!ctx || ctx.state !== "running") return;
    const key = voice + "/" + note.midi;
    if (!buffers.has(key)) {
      const samples = tine(voice, note.midi, ctx.sampleRate);
      const b = ctx.createBuffer(1, samples.length, ctx.sampleRate);
      b.copyToChannel(samples, 0);
      buffers.set(key, b);
    }
    const n = ctx.createBufferSource(),
      p = ctx.createStereoPanner(),
      g = ctx.createGain();
    g.gain.value = gain(note);
    p.pan.value = note.pan;
    n.buffer = buffers.get(key);
    n.connect(g).connect(p).connect(volume);
    p.connect(filmBus);
    const handle = { n, g };
    playing.add(handle);
    n.onended = () => {
      playing.delete(handle);
      n.disconnect();
      g.disconnect();
      p.disconnect();
    };
    n.start(Math.max(ctx.currentTime, time));
  }
  function stop() {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const { g, n } of playing) {
      g.gain.setTargetAtTime(0.00001, t, 0.004);
      n.stop(t + 0.025);
    }
    playing.clear();
  }
  function tap() {
    if (!ctx) throw Error("Start audio before recording");
    untap();
    film = ctx.createMediaStreamDestination();
    filmBus.connect(film);
    return film.stream;
  }
  function untap() {
    if (!film) return;
    filmBus.disconnect(film);
    for (const t of film.stream.getTracks()) t.stop();
    film = null;
  }
  return {
    arm,
    ring,
    stop,
    tap,
    untap,
    now: () => ctx?.currentTime ?? 0,
    level(x) {
      level = clamp(x);
      if (ctx) volume.gain.setTargetAtTime(level, ctx.currentTime, 0.018);
    },
  };
}
