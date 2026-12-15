import brain from "../data/arranger.json" with { type: "json" };
const { labels, terms, width, layers } = brain;
const [A, a, B, b] = layers.map((q) => Float64Array.from(q.bytes, (n) => n * q.scale));
const index = new Map(terms.map((word, j) => [word, j]));
export const options = Object.freeze(
  Object.fromEntries(Object.entries(labels).map(([slot, all]) => [slot, all.slice(1)])),
);
export const paces = Object.freeze({ Drift: 80, Walk: 120, Sprint: 168 });
export const base = Object.freeze({
  voice: "Brass",
  order: "Calendar",
  pitch: "Depth",
  pace: "Walk",
  scale: "Open",
  reverse: false,
});
export const ideas = [
  "A sleepy wooden lullaby, from west to east.",
  "Fast glass raindrops. Give stronger quakes higher notes.",
  "Bright brass bells. Go from shallow to deep, in a steady rhythm.",
  "In time order, let longitude set the pitch. Play slowly on glass.",
];

// A 12,272-parameter neural classifier. The four outputs choose OpenUI
// components and defaults. Only words in the local vocabulary affect it.
export function interpret(prompt, previous = base) {
  const words =
    prompt
      .slice(0, 240)
      .toLowerCase()
      .match(/[a-z]+|[0-9]+/g) || [];
  const grams = new Set(words.concat(words.slice(1).map((word, j) => words[j] + " " + word)));
  const known = Array.from(grams, (g) => index.get(g)).filter((k) => k !== undefined);
  const h = a.slice(),
    logits = b.slice();
  for (const j of known) for (let i = 0; i < width; i++) h[i] += A[j * width + i];
  for (let i = 0; i < width; i++)
    for (let j = 0; j < logits.length; j++) logits[j] += Math.tanh(h[i]) * B[i * logits.length + j];
  const result = { ...base, ...previous };
  const changed = [],
    picked = [];
  Object.entries(labels).forEach(([name, choices], slot) => {
    const z = logits.subarray(slot * 4, slot * 4 + 4),
      top = Math.max(...z);
    const probability = 1 / z.reduce((a, n) => a + Math.exp(n - top), 0);
    const word = choices[z.indexOf(top)];
    if (word !== "Hold" && known.length && probability >= 0.59) {
      if (result[name] !== word) changed.push(name);
      picked.push(name);
      result[name] = word;
    }
  });
  return { settings: result, changed, picked };
}

// Use only enum labels from the model or local controls. The prompt itself
// never becomes source code, HTML, a URL, an action or part of an export.
export function program({ order, voice, pitch, pace, scale, reverse }) {
  for (const [key, value] of Object.entries({ order, voice, pitch, pace })) {
    if (!options[key].includes(value)) throw Error("Invalid component type");
  }
  if (!["Open", "Full"].includes(scale) || typeof reverse !== "boolean")
    throw Error("Invalid paper options");
  return [
    "root = MusicBox(place, roll, reeds, motor, paper)",
    'place = Island("Hawaiʻi", "June 2025")',
    "roll = " + order + "Roll($reverse)",
    "reeds = " + voice + 'Comb("' + pitch + '", $scale)',
    "motor = HandCrank($tempo)",
    "paper = PaperTape(15, 41)",
    "$tempo = " + paces[pace],
    '$scale = "' + scale + '"',
    "$reverse = " + reverse,
  ].join("\n");
}
