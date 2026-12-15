import rows from "../data/june.json" with { type: "json" };
import coast from "../data/island.json" with { type: "json" };

export const cut = Object.freeze({
  start: Date.UTC(2025, 5, 1),
  days: 30,
  beats: 120,
  lead: 4,
  runs: 6,
  perRun: 21,
  pitch: 2,
  step: 8,
  width: 41,
  margin: 6.5,
});
export const rail = Object.freeze([60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84]);
export const names = Object.freeze(rail.map((k, i) => "CDEFGAB"[i % 7] + (Math.floor(k / 12) - 1)));
export const island = coast;
export const events = Object.freeze(
  rows.map(([id, time, lon, lat, depth, mag, kind], index) =>
    Object.freeze({ id, time, lon, lat, depth, mag, kind, index }),
  ),
);
export const round = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(x, a));
export const wrap = (x, n = cut.beats) => ((x % n) + n) % n;
export const noteHz = (midi) => 440 * 2 ** ((midi - 69) / 12);
export const period = (bpm) => 30 / bpm; // seconds per eighth note

const simple = [0, 1, 2, 4, 5, 7, 8, 9, 11, 12, 14];
const full = Array.from(rail.keys());
const dateRank = (e) => (e.time - cut.start) / 21600000; // one position per six hours
const orderFns = { Calendar: dateRank, Meridian: (e) => e.lon, Descent: (e) => e.depth };
const pitchFns = { Depth: (e) => -e.depth, Longitude: (e) => e.lon, Magnitude: (e) => e.mag };
const whens = new Map();
for (const fn of [...Object.values(orderFns), ...Object.values(pitchFns)]) {
  const v = events.map(fn);
  whens.set(fn, [Math.min(...v), Math.max(...v)]);
}
function relative(e, fn) {
  const [a, b] = whens.get(fn);
  return clamp((fn(e) - a) / (b - a));
}

// Keep the hole coordinates on the paper grid. Separate the same reed by two
// eighth notes. Adjacent pitches never share a beat, so cut edges don't touch.
// The end checks are circular because the digital box can loop.
function place(slots, desired, lane) {
  function available(at) {
    return (
      slots[at].length < 3 &&
      !slots[at].some((k) => Math.abs(k - lane) < 2) &&
      !slots[wrap(at - 1)].includes(lane) &&
      !slots[wrap(at + 1)].includes(lane)
    );
  }
  for (let distance = 0; distance < cut.beats; distance++) {
    for (const tick of distance === 0 ? [desired] : [desired + distance, desired - distance]) {
      if (tick < 0 || tick >= cut.beats || !available(tick)) continue;
      slots[tick].push(lane);
      return tick;
    }
  }
  throw Error("The paper has no space for this note");
}

export function punch({
  order = "Calendar",
  pitch = "Depth",
  scale = "Open",
  reverse = false,
} = {}) {
  const timing = orderFns[order],
    tonal = pitchFns[pitch];
  if (
    typeof timing !== "function" ||
    typeof tonal !== "function" ||
    !whens.has(tonal) ||
    !whens.has(timing) ||
    !["Full", "Open"].includes(scale)
  )
    throw Error("Invalid score settings");
  const keys = scale === "Open" ? simple : full;
  const slots = Array.from({ length: cut.beats }, () => []);
  return events
    .slice()
    .sort((a, b) => timing(a) - timing(b) || a.time - b.time)
    .map((e, i) => {
      // Geographic and depth orders use equally spaced ranks to keep dense clusters audible.
      const wanted =
        timing === dateRank
          ? Math.floor(dateRank(e))
          : Math.round((i * (cut.beats - 1)) / (events.length - 1));
      const lane = keys[Math.round(relative(e, tonal) * (keys.length - 1))];
      const slot = place(slots, wanted, lane);
      const tick = reverse ? cut.beats - 1 - slot : slot;
      const box = cut.lead + tick;
      return {
        ...e,
        lane,
        tick,
        target: reverse ? cut.beats - 1 - wanted : wanted,
        midi: rail[lane],
        note: names[lane],
        hz: noteHz(rail[lane]),
        // Perceptual accent only. No attempt is made to represent physical energy.
        velocity: Math.round(57 + 44 * relative(e, pitchFns.Magnitude)),
        pan: relative(e, pitchFns.Longitude) * 1.35 - 0.675,
        row: Math.floor(box / cut.perRun),
        x: ((box % cut.perRun) + 0.5) * cut.step,
        y: cut.width - cut.margin - lane * cut.pitch,
      };
    })
    .sort((a, b) => a.tick - b.tick || a.midi - b.midi || a.time - b.time);
}

// (-time,+time] boundaries, identical for manual and motor playback.
// "from" and "to" are continuous, unwrapped tape positions in eighth notes.
export function crossed(notes, from, to) {
  if (!Number.isFinite(from) || !Number.isFinite(to) || from === to) return [];
  if (Math.abs(to - from) > cut.beats * 2)
    throw Error("Seek before scheduling more than two turns");
  const step = Math.sign(to - from),
    result = [];
  const first = Math.floor(Math.min(from, to) / cut.beats);
  const last = Math.floor(Math.max(from, to) / cut.beats);
  for (let lap = first; lap <= last; lap++)
    for (const note of notes) {
      const at = note.tick + lap * cut.beats;
      if ((at - from) * step > 0 && (to - at) * step >= 0) result.push({ at, note });
    }
  return result.sort((a, b) => step * (a.at - b.at));
}

export function sourceTime(e) {
  const iso = new Date(e.time).toISOString();
  return iso.slice(8, 10) + " Jun " + iso.slice(11, 19) + " UTC";
}
