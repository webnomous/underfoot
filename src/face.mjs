import { cut, island, wrap, clamp, names } from "./score.mjs";
const TAU = Math.PI * 2;
const mono = '"IBM Plex Mono",monospace';
const dial = (ctx, x, y, r, fill, stroke = null, line = 1) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = line;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
};
function line(c, x, y, x1, y1, p, w = 1) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x1, y1);
  c.strokeStyle = p;
  c.lineWidth = w;
  c.stroke();
}
function r(c, x, y, w, h, r, fill, stroke = null, line = 1) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = line;
    c.stroke();
  }
}
function rect(c, x, y, w, h, p) {
  c.fillStyle = p;
  c.fillRect(x, y, w, h);
}
function ramp(c, x, y, dx, dy, colors) {
  const g = c.createLinearGradient(x, y, x + dx, y + dy);
  colors.forEach((q, i) =>
    Array.isArray(q) ? g.addColorStop(...q) : g.addColorStop(i / (colors.length - 1), q),
  );
  return g;
}
function solar(c, x, y, size, colors) {
  const g = c.createRadialGradient(x, y, 0, x, y, size);
  colors.forEach((q, i) => g.addColorStop(i / (colors.length - 1), q));
  return g;
}
function tag(c, x, y, text, ink = "#f0eddd", size = 12, align = "left", weight = 500, font = mono) {
  c.font = weight + " " + size + "px " + font;
  c.textAlign = align;
  c.fillStyle = ink;
  c.fillText(text, x, y);
}
function grain(c, x, y, w, h, n, alpha, seed = 31) {
  // Fixed-seed light and dark fibers. Never generated in the animation loop.
  let value = seed;
  function ran() {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  }
  c.save();
  c.globalAlpha = alpha;
  for (let i = 0; i < n; i++)
    rect(
      c,
      x + ran() * w,
      y + ran() * h,
      0.35 + ran() * 1.6,
      0.3 + ran() * 0.65,
      ran() < 0.55 ? "#250c00" : "#fffad2",
    );
  c.restore();
}
function bolt(c, x, y, size = 5, angle = -0.52) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  dial(c, 0, 0, size + 1.6, "#0c141669", "#ffeece54", 0.6);
  dial(
    c,
    0,
    0,
    size,
    ramp(c, 0, -size, 0, 2 * size, ["#fff4c9", "#b4a683", "#615947", "#dccda7"]),
    "#5e503b",
    0.75,
  );
  r(c, -size * 0.72, -0.82, size * 1.44, 1.64, 0.35, "#413e32", "#f8eed16b", 0.5);
  c.restore();
}

// Proportional equirectangular map at the latitude of the island.
// The halo follows the silhouette and does not represent elevation.
export const mapXY = ({ lon, lat }) => [165 + (lon + 155.53) * 178, 155 - (lat - 19.59) * 189];
export function mapPlate(c) {
  rect(c, 0, 0, 336, 310, ramp(c, 0, 0, 336, 310, ["#0c2933", "#123941", "#0d2e36", "#08252e"]));
  for (let j = 0; j < 2; j++) {
    for (let i = -10; i <= 10; i++) {
      const x = 165 + 44.5 * i,
        y = 155 + i * 47.25;
      if (j === 0) line(c, x, 0, x, 310, "#c4f2e61c", 0.78);
      else line(c, 0, y, 336, y, "#c4f2e61c", 0.78);
    }
  }
  const land = () => {
    c.beginPath();
    for (const [lon, lat] of island) {
      const [x, y] = mapXY({ lon, lat });
      c.lineTo(x, y);
    }
    c.closePath();
  };
  c.save();
  land();
  c.lineJoin = "round";
  for (const [w, p] of [
    [31, "#5ad7cd08"],
    [19, "#58d3c20a"],
    [9, "#58d3c21e"],
    [3, "#9ee4cf26"],
  ]) {
    c.lineWidth = w;
    c.strokeStyle = p;
    c.stroke();
  }
  c.fillStyle = ramp(c, 65, 35, 192, 235, ["#325d58", "#245957", "#336a61", "#1a5557"]);
  c.fill();
  c.lineWidth = 1.15;
  c.strokeStyle = "#72aca0";
  c.stroke();
  c.clip();
  for (let i = -200; i < 372; i += 4) line(c, i, 0, i + 161, 320, "#a5f4cf14", 0.9);
  grain(c, 36, 42, 265, 250, 6800, 0.14);
  c.restore();
  for (let i = 0; i < 310; i += 3.5) line(c, 0, i, 336, i, "#00181722", 0.86);
  grain(c, 0, 0, 336, 310, 17600, 0.046, 77);
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 320 : 16,
      y = i < 2 ? 16 : 294;
    line(c, x - 4, y, x + 4, y, "#8ac6bc80", 1);
    line(c, x, y - 4, x, y + 4, "#8ac6bc80", 1);
  }
  tag(c, 29, 34, "HAWAIʻI", "#d6eee2", 16);
  tag(c, 29, 52, "JUN 2025", "#99c5bb", 12);
  tag(c, 300, 41, "N", "#accbc4", 11, "center");
  c.beginPath();
  c.moveTo(300, 49);
  c.lineTo(306, 65);
  c.lineTo(300, 62);
  c.lineTo(294, 65);
  c.closePath();
  c.fillStyle = "#aaccbf";
  c.fill();
  tag(c, 305, 283, "USGS / HV", "#9ec7bb", 12, "right");
  line(c, 29, 279, 70, 279, "#b4d2cb", 1.4);
  line(c, 29, 275, 29, 282, "#b4d2cb", 1.4);
  line(c, 70, 275, 70, 282, "#b4d2cb", 1.4);
  tag(c, 29, 271, "24 km", "#b6d3ca", 10);
  rect(c, 0, 0, 336, 310, solar(c, 162, 163, 227, ["#00000000", "#00000000", "#020e1959"]));
  rect(c, 0, 0, 336, 310, ramp(c, 0, 0, 145, 290, ["#b5e7ee12", "#ffffff00", "#ffffff03"]));
}
export function drawIsland(c, piece, focus, glows) {
  for (const n of piece.notes) {
    const [x, y] = mapXY(n);
    const radius = n.mag * 1.53 + 0.27;
    dial(c, x, y, radius, "#f9d684ce", "#112e36", 0.68);
  }
  for (const { note, life } of glows) {
    const [x, y] = mapXY(note);
    c.save();
    c.globalAlpha = life;
    dial(c, x, y, 7 + (1 - life) * 24, null, "#ffd886", 1.9);
    dial(c, x, y, 4.4, "#fff1b4");
    c.restore();
  }
  if (!focus) return;
  const [x, y] = mapXY(focus);
  line(c, x, 0, x, 310, "#ffa47772", 0.95);
  line(c, 0, y, 336, y, "#ffa47772", 0.95);
  dial(c, x, y, 23, solar(c, x, y, 23, ["#ff4d1ab0", "#ff511829", "#ff460200"]));
  dial(c, x, y, 10, null, "#ff8d61", 1.65);
  dial(c, x, y, 5.55, "#fc592b", "#fff1c7", 1.8);
  const labelX = x > 218 ? x - 91 : x + 17,
    labelY = y > 235 ? y - 37 : y + 14;
  r(c, labelX, labelY, 74, 25, 3, "#113039ed", "#ffb994b5", 1);
  tag(c, labelX + 37, labelY + 17, "M " + focus.mag.toFixed(2), "#ffbd87", 14, "center");
}
export const stage = { w: 830, h: 310, cx: 735, cy: 150, offset: 219, paperTop: 11, step: 56 };
const centerY = (lane) => 155 + (7 - lane) * 13.9;
const stripStart = 23,
  stripEnd = 633;
const paperY = 13,
  paperH = 284;
const metal = [
  "#433328",
  "#8e7953",
  "#e3c284",
  "#ffe9a7",
  "#cd9e60",
  "#b88c49",
  "#8a6a3c",
  "#52442e",
];
export function bodyPlate(c) {
  rect(c, 0, 0, 830, 310, ramp(c, 0, 0, 0, 310, ["#19282b", "#0c1c22", "#26383b"]));
  rect(c, 6, 3, 642, 304, "#020c11");
  r(c, 11, 8, 626, 294, 5, "#152930", "#061013", 2);
  r(c, 21, 11, 614, 288, 2, "#6d634f");
  rect(
    c,
    stripStart,
    paperY,
    stripEnd - stripStart,
    paperH,
    ramp(c, 0, paperY, 0, paperH, [
      [0, "#8b805f"],
      [0.028, "#c4ad81"],
      [0.07, "#e7dabc"],
      [0.16, "#f8edd4"],
      [0.36, "#f5e8cb"],
      [0.68, "#efe1c2"],
      [0.92, "#ecdebe"],
      [0.98, "#bcaa7c"],
      [1, "#7f6a42"],
    ]),
  );
  grain(c, stripStart, paperY, 610, paperH, 34400, 0.097);
  for (let i = 0; i < 15; i++)
    line(
      c,
      stripStart,
      centerY(i),
      stripEnd,
      centerY(i),
      i % 7 === 0 ? "#ae725788" : "#6c755e63",
      i % 7 === 0 ? 1.32 : 1,
    );
  for (let y of [44, 266]) line(c, stripStart, y, stripEnd, y, "#89785396");
  rect(c, 640, 0, 190, 310, ramp(c, 640, 0, 116, 280, ["#3d5052", "#26373b", "#14232b"]));
  grain(c, 640, 0, 190, 310, 12300, 0.097);
  rect(c, 641, 0, 3, 310, "#000a0e7f");
  rect(c, 644, 0, 1, 310, "#cdfff342");
  bolt(c, 660, 18, 4.4);
  bolt(c, 811, 18, 4.4, -1.8);
  bolt(c, 660, 292, 4.4, -0.93);
  bolt(c, 811, 292, 4.4, 0.34);
  const { cx, cy } = stage;
  tag(c, cx, 37, "HAND CRANK", "#f2e9cd", 14, "center");
  for (let i = 0; i < 48; i++) {
    const q = (i / 48) * TAU;
    const l = i % 4 === 0 ? 87 : 83,
      k = 78.8;
    line(
      c,
      cx + Math.sin(q) * k,
      cy - Math.cos(q) * k,
      cx + Math.sin(q) * l,
      cy - Math.cos(q) * l,
      i === 0 ? "#ff7347" : "#c3cfbaaf",
      i % 4 === 0 ? 1.65 : 1,
    );
  }
  dial(c, cx, cy + 4, 74, "#030e14", "#142429", 1.5);
  dial(
    c,
    cx,
    cy,
    74,
    ramp(c, cx - 30, cy - 79, 61, 160, ["#efe5c0", "#666b63", "#363c3c", "#77817a"]),
  );
  dial(c, cx, cy, 69, "#091519", "#17242a", 1.6);
  tag(c, cx, 266, "TURN TO PLAY", "#b3c4bb", 12, "center");
  line(c, cx - 55, 274, cx + 55, 274, "#c9d0b95a", 0.6);
}

function paper(c, piece, cursor, selected, glows) {
  const { step, offset } = stage;
  c.save();
  c.beginPath();
  c.rect(stripStart, paperY, stripEnd - stripStart, paperH);
  c.clip();
  for (let beat = Math.floor(cursor) - 4; beat <= Math.floor(cursor) + 8; beat++) {
    const x = (beat - cursor) * step + offset,
      slot = wrap(beat);
    const major = slot % 4 === 0;
    for (let k = 1; k < 4; k++)
      line(c, x + (k * step) / 4, 50, x + (k * step) / 4, 260, "#89775620", 0.76);
    line(c, x, 44, x, 266, major ? "#9b503c89" : "#88765480", major ? 1.35 : 0.92);
    if (major) {
      const stamp =
        piece.order === "Calendar" && !piece.reverse
          ? String(slot / 4 + 1).padStart(2, "0") + " JUN"
          : "# " + String(slot + 1).padStart(3, "0");
      tag(c, x + 14, 34, stamp, "#785338", 11, "center");
    } else
      for (const d of [-1, 0, 1]) {
        if (d === -1 && slot % 4 === 1) continue;
        r(c, x + d * 14 - 3.8, 26.5, 7.6, 6.7, 1.85, "#182926", "#fffce4", 0.7);
      }
    for (let d = 0; d < 2; d++) {
      const p = x + (d * step) / 2;
      r(c, p - 4.1, 275, 8.2, 6.65, 1.65, "#193335", "#fef6df", 0.6);
      line(c, p - 3, 275, p + 3, 275, "#463621", 1.55);
    }
    if (slot === 0) {
      line(c, x - 28, 14, x - 28, 296, "#b34a3266", 1.25);
      line(c, x - 26, 14, x - 26, 296, "#fff9d8", 0.9);
    }
  }
  for (const n of piece.notes) {
    const x = offset + step * (wrap(n.tick - cursor + 5) - 5),
      y = centerY(n.lane);
    if (x < 10 || x > 641) continue;
    const hot = glows.find((h) => h.note.id === n.id)?.life || 0;
    dial(c, x, y + 0.96, 6.87, "#fffce8");
    dial(c, x, y, 6.65, "#63583e");
    dial(c, x, y, 6.2, ramp(c, x, y - 6.25, 0, 12.5, ["#090f13", "#0e1c1f", "#253631"]));
    if (selected?.id === n.id || hot > 0.1) {
      dial(c, x, y, 8.1, null, "#e5502a", 1.6);
      if (hot > 0) {
        c.globalAlpha = hot;
        dial(c, x, y, 6.1, "#ff5522");
        c.globalAlpha = 1;
      }
    }
  }
  rect(
    c,
    24,
    12,
    259,
    286,
    ramp(c, 29, 0, 254, 0, ["#1d0d08c9", "#42351f64", "#58431f71", "#d4b66b00"]),
  );
  rect(c, 563, 12, 75, 286, ramp(c, 563, 0, 75, 0, ["#39271400", "#33293213", "#161b18b8"]));
  c.restore();
}

// A brass bridge, fifteen tines of graded length and a stationary pluck line.
function comb(c, voice, glows) {
  const soft = voice === "Cedar",
    ice = voice === "Glass";
  const plate = soft
    ? ["#4e2517", "#b46d36", "#f3ac67", "#a55634", "#754127", "#3d1c11"]
    : ice
      ? ["#659198", "#e6f7f3", "#9ddbdc", "#75acb6", "#284e5c"]
      : metal;
  rect(
    c,
    0,
    0,
    31,
    310,
    ramp(c, 0, 0, 31, 0, ["#020e0d", "#c6baa0", "#514849", "#242724", "#40453b", "#131e1f"]),
  );
  r(
    c,
    24,
    12,
    165,
    286,
    4,
    ramp(c, 30, 0, 157, 0, ["#605a4b", "#131f22", "#1c2526", "#0d1717"]),
    "#7a6749",
    1.7,
  );
  for (let i = 0; i < 15; i++) {
    const y = centerY(i);
    const life = glows.filter((x) => x.note.lane === i).reduce((m, x) => Math.max(m, x.life), 0);
    const press = life > 0 ? Math.sin(life * 31) * life * 1.3 : 0;
    const begin = 57 + i * 4.52;
    r(c, begin - 4, y - 5.7, 213 - begin, 11.4, 1, "#03100f");
    r(c, begin - 1, y - 2.9, 214 - begin, 9, 1.7, "#100f0ac2");
    r(
      c,
      begin,
      y - 4.9 + press,
      213 - begin,
      9.9,
      1.45,
      ramp(c, 0, y - 5 + press, 0, 10.5, plate),
      ice ? "#eefcf765" : "#fff3bc5b",
      0.8,
    );
    line(c, begin + 2, y - 2.2 + press, 211, y - 2.2 + press, "#fff2cd61", 0.94);
    r(c, 204, y - 4.2 + press, 8.7, 8.6, 1.3, ice ? "#d6f6ee88" : "#ffefa578");
    if (life > 0) {
      c.globalAlpha = life;
      r(c, begin, y - 4.7 + press, 213 - begin, 9.36, 2, "#fc6428");
      line(c, begin, y - 2 + press, 210, y - 2 + press, "#ffda97", 1.6);
      c.globalAlpha = 1;
    }
    tag(
      c,
      40.5,
      y + 4,
      names[i],
      life > 0.2 ? "#ff9367" : i % 7 === 0 ? "#ffe9b8" : "#a4b3ad",
      11,
      "center",
    );
  }
  for (let j = 0; j < 14; j++) {
    const x = 52 + 4.5 * j;
    line(c, x, centerY(j) - 5.6, x + 5, centerY(j) - 5.6, "#302517", 1.4);
  }
  r(c, 52, 48, 14, 214, 2, ramp(c, 52, 0, 14, 0, metal), "#4b3721", 1);
  for (let y of [53, 155, 257]) bolt(c, 59, y, 4.7, y * 0.032);
  for (let y of [18, 270]) {
    r(
      c,
      39,
      y,
      162,
      22,
      3,
      ramp(c, 0, y, 0, 22, ["#a49775", "#504834", "#403b31", "#736c55"]),
      "#111b18",
      1,
    );
    bolt(c, 50, y + 11, 5.6, 0.44);
    bolt(c, 189, y + 11, 5.6, -1.12);
    tag(
      c,
      120,
      y + 15,
      y === 18 ? voice.toUpperCase() + "  /  15" : "UF · 15",
      "#f4dfaa",
      11,
      "center",
    );
  }
  rect(c, 218, 40, 1.95, 230, "#eb5227e3");
  for (const y of [35, 275]) {
    c.beginPath();
    c.moveTo(211, y);
    c.lineTo(227, y);
    c.lineTo(219, y < 100 ? 45 : 265);
    c.fillStyle = "#cd4223";
    c.fill();
  }
  rect(
    c,
    622,
    0,
    19,
    310,
    ramp(c, 622, 0, 19, 0, ["#283133", "#857d68", "#b9b296", "#545c53", "#111d22"]),
  );
  for (const y of [8, 282]) r(c, 620, y, 23, 20, 3, ramp(c, 620, 0, 23, 0, metal), "#191f1d");
}

export const wheelAngle = (cursor) => (cursor * TAU) / 16 - 0.83;
function wheel(c, cursor) {
  const { cx, cy } = stage;
  c.save();
  c.translate(cx, cy);
  const a = wheelAngle(cursor);
  dial(
    c,
    0,
    0,
    64,
    ramp(c, -54, -50, 102, 103, ["#74847c", "#283b3b", "#1c2d2e", "#607169"]),
    "#a6ad97",
    1,
  );
  dial(c, 0, 0, 55, "#152424", "#818981", 1.5);
  for (let s = 0; s < 48; s++) {
    const theta = (TAU * s) / 48 + a;
    const x = Math.cos(theta),
      y = Math.sin(theta);
    line(c, x * 57, y * 57, x * 63.4, y * 63.4, "#141f21", 1.36);
    line(c, x * 57 + 0.86, y * 57 + 0.9, x * 63.4 + 0.86, y * 63.4 + 0.9, "#dfdabc4a", 1);
  }
  dial(c, 0, 0, 46, ramp(c, -34, -43, 45, 81, ["#1f3334", "#4b5b54", "#182a2b"]), "#070d11", 2);
  c.save();
  c.translate(1, 8);
  c.rotate(a);
  r(c, -17, -14, 84, 28, 14, "#0009097c");
  dial(c, 55, 0, 24, "#000a0d8b");
  c.restore();
  c.save();
  c.rotate(a);
  r(c, -16, -13, 84, 26, 13, ramp(c, 0, -13, 0, 26, metal), "#080f0d", 2);
  r(
    c,
    -11,
    -6.7,
    71,
    13.4,
    6.7,
    ramp(c, 0, -7, 0, 14, ["#6b5030", "#bc9759", "#f2cd83"]),
    "#ffffc276",
    1,
  );
  dial(c, 0, 0, 16, "#baa46e", "#593c1f", 1.2);
  bolt(c, 0, 0, 10, -0.25);
  c.restore();
  const x = Math.cos(a) * 54,
    y = Math.sin(a) * 54;
  dial(c, x, y + 4.5, 22, "#351e1a", "#100b0e6e", 1);
  dial(
    c,
    x,
    y,
    22,
    ramp(c, x, y - 22, 0, 44, ["#ffa067", "#dd481c", "#992f1b", "#fc6537"]),
    "#3b160e",
    1,
  );
  dial(
    c,
    x,
    y - 2,
    19.5,
    solar(c, x - 5, y - 10, 32, ["#ffb278", "#fd6d40", "#e64921", "#8c3124"]),
    "#ffb17e",
    0.9,
  );
  dial(c, x, y - 2, 13.5, null, "#ae351c69", 0.8);
  dial(c, x, y - 1.6, 12.4, null, "#ffddae5e", 0.85);
  c.restore();
}

export function drawMotor(c, piece, cursor, focus, glows) {
  paper(c, piece, cursor, focus, glows);
  comb(c, piece.voice, glows);
  wheel(c, cursor);
}
export function recent(history, now, lowMotion) {
  return history
    .filter((x) => x.at <= now && x.at > now - (lowMotion ? 0.135 : 0.63))
    .map((x) => ({ ...x, life: clamp(1 - (now - x.at) / (lowMotion ? 0.135 : 0.63)) }));
}
export function sprite(width, height, ratio, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(ratio * width));
  canvas.height = Math.max(1, Math.round(ratio * height));
  const c = canvas.getContext("2d", { alpha: false });
  c.scale(ratio, ratio);
  draw(c);
  return canvas;
}
export function panel(canvas, width, height, base, ratio) {
  const cache = sprite(width, height, ratio, base);
  canvas.width = cache.width;
  canvas.height = cache.height;
  const c = canvas.getContext("2d", { alpha: false });
  c.scale(ratio, ratio);
  return () => {
    c.drawImage(cache, 0, 0, width, height);
    return c;
  };
}
