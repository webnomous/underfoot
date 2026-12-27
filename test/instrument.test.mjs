import test from "node:test";
import assert from "node:assert/strict";
import { Doc } from "../src/offline-zod.mjs";
import { z } from "zod/v4";
import {
  cut,
  events,
  island,
  rail,
  punch,
  sourceTime,
  crossed,
  noteHz,
  period,
} from "../src/score.mjs";
import { machine } from "../src/machine.mjs";
import { options, base, interpret, ideas, program, paces } from "../src/arranger.mjs";
import { midi, paper, ledger } from "../src/file.mjs";
import { wav, tine } from "../src/sound.mjs";
import { mapXY } from "../src/face.mjs";
import { readFileSync } from "node:fs";

test("the offline validator checks ordinary records without compiling code", () => {
  assert.equal(z.config().jitless, true);
  const schema = z.object({ name: z.string(), count: z.number() });
  const row = { name: "June", count: 74 };
  assert.deepEqual(schema.parse(row), row);
  assert.equal(schema.safeParse({ ...row, count: "unknown" }).success, false);
  assert.throws(() => new Doc(), /code generation is disabled/);
});

test("the snapshot contains 74 distinct, small HV events in June UTC", () => {
  assert.equal(new Set(events.map((x) => x.id)).size, 74);
  for (const n of events) {
    assert.match(n.id, /^hv\d{8}$/);
    assert(n.time >= cut.start && n.time < cut.start + 30 * 86400000);
    assert(n.mag < 2.5 && n.mag > 0);
    assert(["ml", "md"].includes(n.kind));
    const [x, y] = mapXY(n);
    assert(x > 0 && x < 336 && y > 0 && y < 310);
  }
  assert.deepEqual(island[0], island.at(-1));
  assert.equal(sourceTime(events[1]), "01 Jun 13:43:03 UTC");
});

test("a program changes the actual runtime tree, with reactive knob overrides", () => {
  const box = machine();
  assert.equal(box.value.voice, "Brass");
  assert.equal(box.value.location.name, "Hawaiʻi");
  assert.equal(box.value.strip.length, 1008);
  const first = box.value.notes;
  const cedar = box.setup(interpret(ideas[0]).settings);
  assert.equal(cedar.order, "Meridian");
  assert.equal(cedar.voice, "Cedar");
  assert.equal(cedar.bpm, 80);
  assert.notDeepEqual(cedar.notes, first);
  assert.equal(box.set("tempo", 173).seconds, 30 / 173);
  assert.equal(box.set("reverse", true).source.$reverse, true);
  assert.equal(box.set("scale", "Full").scale, "Full");
  assert.equal(box.value.source.$tempo, 173);
  assert.throws(() => box.set("tempo", 480));
  assert.throws(() => box.set("replace", false));
  assert.throws(() => box.setup({ ...base, voice: "Bad" }));
  assert.equal(box.value.voice, "Cedar");
  box.close();
});
test("all 324 combinations generate valid OpenUI trees and physical layouts", () => {
  const box = machine();
  let n = 0;
  for (const order of options.order)
    for (const voice of options.voice)
      for (const pitch of options.pitch)
        for (const pace of options.pace)
          for (const scale of ["Open", "Full"])
            for (const reverse of [true, false]) {
              const conf = { voice, order, pitch, pace, scale, reverse };
              const r = box.setup(conf);
              n++;
              assert.equal(r.order, order);
              assert.equal(r.voice, voice);
              assert.equal(r.pitch, pitch);
              assert.equal(r.bpm, paces[pace]);
              assert.equal(r.reverse, reverse);
              assert.equal(r.scale, scale);
              assert.equal(r.notes.length, 74);
              assert.equal(new Set(r.notes.map((x) => x.id)).size, 74);
              const counts = new Map();
              for (const event of r.notes) {
                assert.equal(event.midi, rail[event.lane]);
                assert.equal(event.hz, noteHz(event.midi));
                assert(event.tick >= 0 && event.tick < 120);
                assert.equal(event.row * 21 + (event.x - 4) / 8, event.tick + 4);
                assert.equal(event.y, 34.5 - 2 * event.lane);
                assert(event.x >= 4 && event.x <= 164 && event.row >= 0 && event.row < 6);
                counts.set(event.tick, (counts.get(event.tick) || 0) + 1);
                for (const t of r.notes) {
                  if (event.id === t.id) continue;
                  let delta = Math.abs(t.tick - event.tick);
                  if (delta === 0) assert(Math.abs(t.lane - event.lane) >= 2);
                  if (event.lane === t.lane) assert(Math.min(delta, 120 - delta) >= 2);
                }
              }
              assert(Math.max(...counts.values()) <= 3);
            }
  assert.equal(n, 324);
  box.close();
});
test("all 36 paper patterns mirror exactly in reverse", () => {
  for (const order of options.order)
    for (const pitch of options.pitch)
      for (const scale of ["Open", "Full"]) {
        const open = punch({ order, pitch, scale }),
          reverse = punch({ order, pitch, scale, reverse: true });
        for (const a of open) {
          const b = reverse.find((o) => o.id === a.id);
          assert.equal(a.tick + b.tick, 119);
          assert.equal(a.midi, b.midi);
          assert.equal(a.tick - a.target, b.target - b.tick);
        }
      }
});
test("manual and motor travel handle boundaries and backwards motion", () => {
  const n = punch();
  assert.equal(crossed(n, 0, 120).length, 74);
  assert.equal(crossed(n, 120, 0).length, 74);
  assert.equal(crossed(n, 0, 0).length, 0);
  assert.deepEqual(
    crossed(n, 119.7, 120.1).map((x) => x.note.id),
    [n[0].id],
  );
  assert.equal(crossed(n, -0.001, 1.999).length + crossed(n, 1.999, 119.99).length, 74);
  let at = -0.0001,
    seq = [];
  for (const delta of [1.1, 3.01, 0.2, 2.49, 0.83, 5, 8, 11, 9.13, 34, 12]) {
    const next = at + delta;
    seq.push(...crossed(n, at, next));
    at = next;
  }
  seq.push(...crossed(n, at, 119.999));
  assert.deepEqual(
    seq.map((x) => x.note.id),
    n.map((x) => x.id),
  );
});
test("learned instructions can combine choices and preserve unspecified settings", () => {
  const cases = [
    [
      "Make it a fast marimba, starting at the west coast. Set pitch by magnitude.",
      ["Cedar", "Meridian", "Magnitude", "Sprint"],
    ],
    [
      "Bright chimes with a slow pace in chronological order",
      ["Brass", "Calendar", "Depth", "Drift"],
    ],
    ["Play a brisk little rain shower in time order.", ["Glass", "Calendar", "Depth", "Sprint"]],
    ["Soft crystal with longitude for pitch", ["Glass", "Calendar", "Longitude", "Drift"]],
    ["A slow wooden lullaby, from west to east", ["Cedar", "Meridian", "Depth", "Drift"]],
  ];
  for (const [p, expect] of cases) {
    const r = interpret(p).settings;
    assert.deepEqual([r.voice, r.order, r.pitch, r.pace], expect, p);
  }
  const custom = { ...base, voice: "Cedar", reverse: true };
  assert.deepEqual(interpret("xyznope", custom).settings, custom);
  assert.equal(interpret("slower", custom).settings.voice, "Cedar");
  for (const p of ["", "🪼", "unrelated phrase", "1234".repeat(4096)]) {
    assert.deepEqual(interpret(p).picked, []);
  }
  assert.throws(() => program({ ...base, order: "Unlisted" }));
});
test("the printed and inverted strips contain all centers and the 40 mm ruler", () => {
  let box = machine();
  for (const flip of [true, false]) {
    const text = paper(box.value, flip);
    assert.match(text, /width="184mm" height="261mm"/);
    assert.match(text, /M141 1v4m0-2h40/);
    assert.equal(text.match(/data-event="/g).length, 74);
    assert.equal(text.match(/OVERLAP/g).length, 5);
    for (const n of box.value.notes) {
      const y = flip ? 41 - n.y : n.y;
      assert(text.includes("translate(" + n.x + " " + y + ')"><title>' + n.id));
    }
  }
  assert.equal(ledger(box.value).trim().split(/\r\n/).length, 75);
  box.close();
});
test("the same event becomes G5 on depth and C4 on magnitude", () => {
  const a = punch().find((n) => n.index === 1);
  const b = punch({ pitch: "Magnitude" }).find((n) => n.index === 1);
  assert.equal(a.note, "G5");
  assert.equal(b.note, "C4");
  assert.equal(a.id, b.id);
  assert.equal(a.x, 52);
  assert.equal(b.x, 52);
});
test("MIDI timeline independently decodes to the note list for all three paces", () => {
  const box = machine();
  for (const pace of options.pace) {
    const p = box.setup({ ...base, pace });
    const data = midi(p),
      v = new DataView(data.buffer);
    assert.equal(v.getUint32(0), 0x4d546864);
    assert.equal(v.getUint16(10), 1);
    assert.equal(v.getUint16(12), 480);
    assert.equal(data.length - 22, v.getUint32(18));
    let i = 22,
      clock = 0,
      tempo = 0;
    const notes = [],
      ends = [];
    function quantity() {
      let t = 0;
      do {
        t = 128 * t + (data[i] & 127);
      } while (data[i++] & 128);
      return t;
    }
    while (i < data.length) {
      clock += quantity();
      const k = data[i++];
      if (k === 255) {
        const type = data[i++],
          size = quantity();
        if (type === 81) tempo = data[i] * 65536 + data[i + 1] * 256 + data[i + 2];
        i += size;
      } else if (k === 192) i++;
      else if (k === 144 || k === 128) {
        const t = [clock / 240, data[i++], data[i++]];
        (k === 144 ? notes : ends).push(t);
      } else assert.fail("Bad MIDI event");
    }
    assert.deepEqual(
      notes,
      p.notes.map((n) => [n.tick, n.midi, n.velocity]),
    );
    assert.equal(ends.length, 74);
    assert.equal(clock, 240 * 120);
    assert.equal(tempo, Math.round(60e6 / p.bpm));
    assert.equal(period(p.bpm), p.seconds);
  }
  box.close();
});
test("each voice has a clean stereo waveform with headroom", () => {
  const box = machine();
  for (const voice of options.voice) {
    const p = box.setup({ ...base, voice });
    const rate = 16000;
    const data = wav(p, rate);
    const header = new DataView(data.buffer);
    assert.equal(header.getUint32(24, true), rate);
    assert.equal(header.getUint32(40, true), data.length - 44);
    assert.equal(header.getUint16(22, true), 2);
    let mx = 0,
      ms = 0,
      diff = 0;
    const pcm = new Int16Array(data.buffer, 44);
    for (let j = 0; j < pcm.length; j++) {
      if (j % 2) diff += Math.abs(pcm[j] - pcm[j - 1]);
      mx = Math.max(mx, Math.abs(pcm[j]));
      ms += pcm[j] ** 2;
    }
    assert(mx > 15000 && mx <= 30000);
    assert(ms / pcm.length > 1e5);
    assert(diff > 0);
    const test = tine(voice, 79, rate);
    assert.equal(Math.abs(test[0]), 0);
    assert(Math.abs(test.at(-1)) < 0.00001);
  }
  box.close();
});
test("the demo keeps its payload local and includes the instrument controls", () => {
  const base = new URL("../src/", import.meta.url);
  const markup = readFileSync(new URL("layout.html", base), "utf8");
  const scripts = readFileSync(new URL("app.mjs", base), "utf8");
  const ids = Array.from(markup.matchAll(/ id="(\w+)"/g), (x) => x[1]);
  assert.equal(ids.length, new Set(ids).size);
  for (const [, name] of scripts.matchAll(/(?:\$\(|action\()"(\w+)"/g))
    assert(ids.includes(name), name);
  for (const file of [
    "app",
    "machine",
    "face",
    "score",
    "sound",
    "file",
    "arranger",
    "performance",
  ]) {
    const src = readFileSync(new URL(file + ".mjs", base), "utf8");
    assert.doesNotMatch(
      src,
      /\bfetch\(|XMLHttpRequest|sendBeacon|localStorage|getUserMedia|WebSocket/,
    );
  }
});

test("the public west-to-east roll matches the note, clock and paper in the instrument", () => {
  const box = machine(interpret("Play a fast marimba from west to east.").settings);
  const first = box.value.notes[0];
  assert.deepEqual(
    [first.id, first.index + 1, first.note, first.row, first.x, first.y, first.depth],
    ["hv74695317", 35, "E5", 0, 36, 16.5, 11.71],
  );
  assert.equal(sourceTime(first), "12 Jun 03:07:18 UTC");
  assert.equal(box.value.bpm, 168);
  assert.equal(box.value.voice, "Cedar");
  assert.equal(box.value.order, "Meridian");
  const sheet = readFileSync(new URL("../docs/west-to-east.svg", import.meta.url), "utf8");
  assert.equal(sheet, paper(box.value));
  assert.equal(sheet.match(/<circle\b/g).length, 74);
  box.close();
});

test("the default arrangement preserves the original time of all nine shifted holes", () => {
  const score = punch();
  const shifted = score.filter((n) => n.tick !== n.target);
  assert.equal(shifted.length, 9);
  for (const n of shifted) {
    assert.equal(n.time, events[n.index].time);
    assert.equal(n.target, Math.floor((n.time - cut.start) / 21600000));
  }
});
