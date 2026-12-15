import { cut, sourceTime } from "./score.mjs";

// Film only what this page draws and synthesizes. The two live canvases
// are the real island and mechanism. The video contains no browser pixels,
// free text, microphone, camera, screen capture or system audio.
export function codec() {
  if (
    !globalThis.MediaRecorder ||
    !globalThis.MediaStream ||
    typeof HTMLCanvasElement.prototype.captureStream !== "function"
  )
    return "";
  return (
    [
      "video/webm;codecs=vp8,opus",
      "video/mp4;codecs=avc1.42001E,mp4a.40.2",
      "video/mp4",
      "video/webm",
    ].find((t) => MediaRecorder.isTypeSupported(t)) || ""
  );
}
const head = '"Bricolage Grotesque",Arial,sans-serif',
  body = '"DM Sans",Arial,sans-serif',
  mono = '"IBM Plex Mono",monospace';
function label(c, t, x, y, size = 24, ink = "#1d2e31", w = 500, font = body, align = "left") {
  c.fillStyle = ink;
  c.font = w + " " + size + "px " + font;
  c.textAlign = align;
  c.fillText(t, x, y);
}
function panel(c, x, y, w, h, r, p) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = p;
  c.fill();
}
function stroke(c, x, y, x2, y2, p, l = 1) {
  c.beginPath();
  c.lineWidth = l;
  c.strokeStyle = p;
  c.moveTo(x, y);
  c.lineTo(x2, y2);
  c.stroke();
}
function view(c, canvas, x, y, w, h, aspect) {
  const width = Math.min(Math.round(canvas.height * aspect), canvas.width);
  c.save();
  c.beginPath();
  c.roundRect(x, y, w, h, 11);
  c.clip();
  c.drawImage(canvas, (canvas.width - width) / 2, 0, width, canvas.height, x, y, w, h);
  c.restore();
}
const sequences = { Calendar: "by date", Meridian: "west to east", Descent: "shallow to deep" };
export function filmFrame(c, { map, roll, piece, focus, cursor, playing }) {
  const ink = "#192d30",
    muted = "#526763",
    accent = "#de4d26",
    paper = "#f6f3e8";
  c.fillStyle = paper;
  c.fillRect(0, 0, 1920, 1080);
  panel(c, 84, 57, 74, 74, 40, "#ea582d");
  c.beginPath();
  c.lineJoin = "round";
  c.lineCap = "round";
  [
    [94, 94],
    [102, 94],
    [107, 84],
    [113, 109],
    [122, 73],
    [129, 113],
    [136, 87],
    [140, 94],
    [147, 94],
  ].forEach(([x, y]) => c.lineTo(x, y));
  c.lineWidth = 4.5;
  c.strokeStyle = "#fff5da";
  c.stroke();
  label(c, "Underfoot", 178, 121, 79, ink, 800, head);
  stroke(c, 616, 66, 616, 124, "#a4a894", 2);
  label(c, "A SEISMIC MUSIC BOX", 646, 90, 22, ink, 500, mono);
  label(c, "WEBNOMOUS  /  OPENUI", 646, 121, 22, muted, 500, mono);
  label(c, "74 tiny earthquakes in Hawaiʻi", 1834, 97, 42, ink, 650, head, "right");
  label(c, "JUNE 2025    /    USGS HVO", 1832, 134, 21, muted, 500, mono, "right");
  c.save();
  c.shadowColor = "#26312c55";
  c.shadowBlur = 28;
  c.shadowOffsetY = 12;
  panel(c, 80, 177, 1760, 591, 26, "#0d1b21");
  c.restore();
  const g = c.createLinearGradient(90, 178, 155, 752);
  g.addColorStop(0, "#425153");
  g.addColorStop(0.3, "#273638");
  g.addColorStop(1, "#172829");
  panel(c, 80, 173, 1760, 589, 26, g);
  panel(c, 115, 199, 146, 12, 4, "#0d1b1e");
  const mic = playing ? "#dcf6b1" : "#f8bb72";
  panel(c, 116, 199, 144, 11, 4, mic);
  label(
    c,
    playing ? "PLAYING" : cursor >= cut.beats ? "FINISHED" : "HAND CRANK",
    282,
    213,
    20,
    "#d7e1d1",
    500,
    mono,
  );
  for (let i = 446; i < 1415; i += 7) stroke(c, i, 203, i, 211, "#182a2c", 3);
  label(
    c,
    piece.voice.toUpperCase() + "   /   " + piece.strip.keys + " TINES   /   " + piece.bpm + " BPM",
    1804,
    213,
    21,
    "#e4dfc9",
    500,
    mono,
    "right",
  );
  panel(c, 109, 227, 491, 455, 15, "#0b1719");
  panel(c, 616, 227, 1195, 455, 15, "#0b1719");
  view(c, map, 115, 233, 479, 443, 336 / 310);
  view(c, roll, 622, 233, 1183, 443, 830 / 310);
  const color = "#e1e6d7";
  label(c, String(focus.index + 1).padStart(2, "0") + " / 74", 118, 728, 25, color, 500, mono);
  label(c, sourceTime(focus).toUpperCase(), 305, 728, 25, color, 500, mono);
  label(c, "M " + focus.mag.toFixed(2), 695, 728, 25, "#ffd59a", 500, mono);
  label(c, focus.depth.toFixed(2) + " km", 842, 728, 25, color, 500, mono);
  label(c, focus.note, 1030, 728, 28, "#ffbc7b", 500, mono);
  for (const note of piece.notes) {
    const x = 1130 + (note.tick + 0.5) * 5.55;
    const h = 7 + (note.mag - 1) * 8;
    stroke(c, x, 717 - h, x, 717 + h, note.tick <= cursor ? "#ff9265" : "#748f85", 3);
  }
  stroke(c, 1130 + cursor * 5.55, 694, 1130 + cursor * 5.55, 740, "#fff9d9", 3);
  const tag = piece.reverse ? "  ·  Reversed" : "";
  label(c, piece.voice + " · " + sequences[piece.order] + tag, 87, 846, 48, ink, 700, head);
  label(
    c,
    "Pitch by " +
      piece.pitch.toLowerCase() +
      "   /   " +
      (piece.scale === "Open" ? "Pentatonic" : "All 15 notes"),
    88,
    901,
    27,
    muted,
    550,
    body,
  );
  label(c, "OPENUI  /  LIVE SCORE", 1014, 823, 22, accent, 500, mono);
  const code = piece.code.split("\n");
  label(c, code[2], 1014, 861, 25, ink, 500, mono);
  label(c, code[3], 1014, 899, 25, ink, 500, mono);
  stroke(c, 86, 936, 1834, 936, "#bbbda9", 1.5);
  label(c, "webnomous.github.io/underfoot", 88, 994, 24, ink, 500, mono);
  label(
    c,
    "Catalog courtesy of USGS HVO   /   Coastline from Natural Earth",
    1834,
    994,
    23,
    muted,
    500,
    body,
    "right",
  );
}

export function capture({ sound, get, done, badge, error }) {
  const type = codec();
  if (!type) throw Error("Recording unavailable");
  const canvas = document.createElement("canvas");
  canvas.width = 1920;
  canvas.height = 1080;
  const c = canvas.getContext("2d", { alpha: false });
  const video = canvas.captureStream(24);
  const stream = new MediaStream([...video.getVideoTracks(), ...sound.getAudioTracks()]);
  const parts = [];
  let timer = 0,
    step = 0,
    prev = -100,
    lastCount = -1,
    closed = false,
    recorder;
  function release() {
    cancelAnimationFrame(step);
    clearTimeout(timer);
    for (const t of stream.getTracks()) t.stop();
  }
  try {
    recorder = new MediaRecorder(stream, {
      mimeType: type,
      videoBitsPerSecond: 7600000,
      audioBitsPerSecond: 160000,
    });
    const begin = performance.now();
    const finish = () => {
      if (closed) return;
      closed = true;
      if (recorder.state !== "inactive") recorder.stop();
      cancelAnimationFrame(step);
    };
    recorder.onerror = () => {
      closed = true;
      release();
      error();
    };
    recorder.ondataavailable = (e) => {
      if (e.data.size) parts.push(e.data);
    };
    recorder.onstop = () => {
      release();
      if (parts.length) done(new Blob(parts, { type: recorder.mimeType || type }));
      else error();
    };
    function draw(time) {
      if (closed) return;
      if (time - prev >= 1000 / 26) {
        filmFrame(c, get());
        prev = time;
        const count = Math.floor((time - begin) / 1000);
        if (count !== lastCount) {
          lastCount = count;
          badge(count);
        }
      }
      step = requestAnimationFrame(draw);
    }
    recorder.start(1000);
    draw(begin);
    timer = setTimeout(finish, 65000);
    return finish;
  } catch (e) {
    release();
    throw e;
  }
}
