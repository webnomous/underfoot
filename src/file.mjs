import { cut, sourceTime } from "./score.mjs";

function quantity(value) {
  let rest = value >>> 7,
    bytes = [value & 127];
  while (rest) {
    bytes.unshift(128 | (rest & 127));
    rest >>>= 7;
  }
  return bytes;
}
const word = (v) => [(v >>> 8) & 255, v & 255];
const long = (v) => [...word(v >>> 16), ...word(v)];
const text = (s) => Array.from(new TextEncoder().encode(s));
const timedText = (tag, s) => [255, tag, ...quantity(text(s).length), ...text(s)];

export function midi(piece) {
  // Format 0, one track. All notes fit in a single 15-tine diatonic comb.
  const ticks = 480,
    step = ticks / 2;
  const tempo = Math.round(60_000_000 / piece.bpm);
  const program = { Brass: 10, Cedar: 12, Glass: 8 }[piece.voice]; // zero-based General MIDI
  const track = [
    0,
    ...timedText(3, "Underfoot / June 2025 / " + piece.voice),
    0,
    ...timedText(1, "Webnomous. Earthquake records courtesy of USGS HVO."),
    0,
    255,
    81,
    3,
    ...long(tempo).slice(1),
    0,
    255,
    88,
    4,
    4,
    2,
    24,
    8,
    0,
    192,
    program,
  ];
  const events = [];
  for (const n of piece.notes) {
    const at = n.tick * step;
    events.push({ at, d: [144, n.midi, n.velocity] });
    events.push({ at: at + Math.floor(0.89 * step), d: [128, n.midi, 0] });
  }
  let pos = 0;
  for (const e of events.sort((a, b) => a.at - b.at)) {
    track.push(...quantity(e.at - pos), ...e.d);
    pos = e.at;
  }
  track.push(...quantity(cut.beats * step - pos), 255, 47, 0);
  return new Uint8Array([
    ...text("MThd"),
    ...long(6),
    0,
    0,
    0,
    1,
    ...word(ticks),
    ...text("MTrk"),
    ...long(track.length),
    ...track,
  ]);
}

export function ledger(piece) {
  return (
    [
      "event_id,time_utc,lon,lat,catalog_depth_km,magnitude,mag_type,position_0_119,shift,note,midi,paper_section,center_x_mm,center_y_mm",
      ...piece.notes.map((n) =>
        [
          n.id,
          new Date(n.time).toISOString(),
          n.lon,
          n.lat,
          n.depth,
          n.mag,
          n.kind,
          n.tick,
          n.tick - n.target,
          n.note,
          n.midi,
          n.row + 1,
          n.x,
          n.y,
        ].join(","),
      ),
    ].join("\r\n") + "\r\n"
  );
}

function xml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
function t(x, y, s, sz = 2.18, fill = "#172c34", align = "start") {
  return (
    '<text x="' +
    x +
    '" y="' +
    y +
    '" font-size="' +
    sz +
    '" fill="' +
    fill +
    '" text-anchor="' +
    align +
    '">' +
    xml(s) +
    "</text>"
  );
}

// A self-contained, dimensioned printable SVG. The main line is exactly
// 6 * 21 * 8 = 1,008 mm excluding the overlap tabs. Fit both A4 and US Letter.
export function paper(piece, flipped = false) {
  const w = 184,
    h = 261,
    segment = cut.perRun * cut.step,
    strip = cut.width;
  const letters = ["A", "B", "C", "D", "E", "F"];
  const ink = "#153132",
    ink2 = "#4b6366",
    rasp = "#ab4327";
  const path = (d, s = 0.2, stroke = ink) =>
    '<path d="' + d + '" fill="none" stroke="' + stroke + '" stroke-width="' + s + '"/>';
  let out = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
      w +
      " " +
      h +
      '" width="' +
      w +
      'mm" height="' +
      h +
      'mm" font-family="Arial, Helvetica, sans-serif" font-weight="600">',
    "<title>Underfoot | June 2025 | 15-note paper score</title>",
    "<desc>Prototype strip. Print at actual size. Verify ruler and compare the low C edge with your mechanism. Trim, join A to F, then punch through any overlaps.</desc>",
    '<rect width="184" height="261" fill="white"/>',
    t(1, 3.5, "UNDERFOOT    /    15 NOTES     +     JUNE 2025", 3.05),
    t(
      1,
      7.1,
      "Print at 100%. Check the 40 mm line and low C edge on your box. Trim, join A to F, then punch all circles.",
      2.32,
      ink2,
    ),
    path("M141 1v4m0-2h40m0-2v4m-30-2v1.6m10-1.6v1.6m10-1.6v1.6", 0.24),
    t(161, 7.1, "40 mm", 2, ink, "middle"),
  ];
  for (let r = 0; r < cut.runs; r++) {
    const y = 9 + 42 * r;
    out.push('<g transform="translate(4 ' + y + ')">');
    const tab = r === cut.runs - 1 ? 0 : 8;
    if (tab)
      out.push(
        '<rect x="' + segment + '" width="8" height="41" fill="#eaecea"/>',
        path("M168 0v41", 0.22, rasp),
        '<g transform="translate(173 20.5) rotate(-90)">',
        t(0, 0, "OVERLAP   " + letters[r + 1], 2.1, ink2, "middle"),
        "</g>",
      );
    for (let i = 0; i < piece.strip.keys; i++) {
      const yy = flipped ? cut.margin + i * cut.pitch : strip - cut.margin - i * cut.pitch;
      out.push(
        path("M0 " + yy + "H168", i % 7 === 0 ? 0.15 : 0.095, i % 7 === 0 ? "#70878a" : "#bbc3c0"),
      );
    }
    for (let i = 0; i < cut.perRun; i++) {
      const x = (i + 0.5) * cut.step;
      out.push(
        path(
          "M" + x + " 5.5v30",
          0.11,
          (r * cut.perRun + i - cut.lead) % 4 === 0 ? "#9da79e" : "#d7dacf",
        ),
      );
    }
    out.push(
      t(2, 3.45, letters[r] + "    ←   " + (r ? "JOIN" : "FEED FIRST"), 2.4, ink),
      t(
        30,
        3.45,
        piece.order.toUpperCase() +
          "   /   " +
          piece.pitch.toUpperCase() +
          "   /   " +
          piece.scale.toUpperCase() +
          (piece.reverse ? "   /   REVERSE" : ""),
        2.02,
        ink2,
      ),
      t(166, 3.45, flipped ? "LOW C4" : "HIGH C6", 2.04, ink2, "end"),
      t(2, 39.45, "WEBNOMOUS    /    DATA COURTESY OF USGS HVO", 1.94, ink2),
      t(85, 39.45, "41 mm × 168 mm    /    8 mm step    /    Ø 2 mm", 1.95, ink2, "middle"),
      t(166, 39.45, flipped ? "HIGH C6" : "LOW C4", 2.04, ink2, "end"),
    );
    for (const n of piece.notes.filter((n) => n.row === r)) {
      const yy = flipped ? strip - n.y : n.y;
      out.push(
        '<g transform="translate(' +
          n.x +
          " " +
          yy +
          ')"><title>' +
          xml(n.id + " / " + sourceTime(n) + " / " + n.note) +
          "</title>",
        '<circle data-event="' +
          n.id +
          '" r="1" fill="white" stroke="' +
          ink +
          '" stroke-width=".24"/>',
        path("M-.48 0h.96M0 -.48v.96", 0.15, rasp),
        "</g>",
      );
    }
    out.push(
      '<rect width="' +
        (segment + tab) +
        '" height="' +
        strip +
        '" fill="none" stroke="' +
        ink +
        '" stroke-width=".22"/>',
      "</g>",
    );
  }
  out.push("</svg>");
  return out.join("\n");
}
