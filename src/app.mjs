import { codec, capture } from "./performance.mjs";
import { base, interpret, ideas } from "./arranger.mjs";
import { machine } from "./machine.mjs";
import { cut, sourceTime, wrap, clamp, crossed } from "./score.mjs";
import {
  panel,
  mapPlate,
  drawIsland,
  bodyPlate,
  drawMotor,
  mapXY,
  stage,
  recent,
} from "./face.mjs";
import { paper, midi, ledger } from "./file.mjs";
import { speaker, wav } from "./sound.mjs";

const $ = (id) => document.getElementById(id);
const say = (n, s) => {
  if ($(n).textContent !== s) $(n).textContent = s;
};
const pressed = (k, v) => $(k).setAttribute("aria-pressed", String(v));
const action = (key, f) => $(key).addEventListener("click", f);
const clock = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
const sizePicker = matchMedia("(max-width:630px)");
const steady = matchMedia("(prefers-reduced-motion:reduce)");
const audio = speaker();
const device = machine();
let piece = device.value,
  cursor = 0,
  focus = piece.notes[0],
  history = [];
let face,
  roll,
  mini,
  offset = 0,
  compact = false,
  replay = false,
  playing = false,
  drag = null;
let frame = 0,
  starting = 0,
  origin = 0,
  from = 0,
  through = 0,
  skipHead = false;
let lastEntry = "",
  loudness = 67,
  quiet = false;
let finishFilm = null,
  filmUrl = "",
  tailTimer = 0;
function cancelTail() {
  clearTimeout(tailTimer);
  tailTimer = 0;
}
// Include the decay of the last pluck without padding a short performance
// out to the whole recording limit. A new gesture can continue the take.
function endOfRoll() {
  light(false);
  if (!finishFilm) return;
  const active = finishFilm;
  cancelTail();
  tailTimer = setTimeout(() => {
    if (!playing && cursor >= cut.beats && finishFilm === active) active();
  }, { Brass: 2460, Cedar: 1240, Glass: 3780 }[piece.voice]);
}

function surfaces() {
  compact = sizePicker.matches;
  const d = clamp((window.devicePixelRatio || 1) * 1.25, 1.5, 2.5);
  const b = $("map").getBoundingClientRect();
  // A minimized webview or a just-closed print preview may report an
  // intermediate zero-sized box. Never make a zero-sized drawing surface.
  if (b.width < 1 || b.height < 1) return;
  const w = compact ? clamp(Math.round((b.width / b.height) * 310), 336, 1600) : 336;
  offset = (w - 336) / 2;
  face = panel(
    $("map"),
    w,
    310,
    (c) => {
      if (compact) {
        c.fillStyle = "#102e35";
        c.fillRect(0, 0, w, 310);
        for (let i = 0; i < w; i += 37) {
          c.fillStyle = "#82baa716";
          c.fillRect(i, 0, 1, 310);
        }
        for (let i = 0; i < 310; i += 37) c.fillRect(0, i, w, 1);
      }
      c.save();
      c.translate(offset, 0);
      mapPlate(c);
      c.restore();
    },
    d,
  );
  roll = panel($("roll"), stage.w, stage.h, bodyPlate, d);
  const m = $("overview").getBoundingClientRect();
  $("overview").width = Math.max(180, Math.round(m.width * d));
  $("overview").height = Math.round(m.height * d);
  mini = $("overview").getContext("2d");
  paint();
}

function overview() {
  const c = mini,
    w = c.canvas.width,
    h = c.canvas.height;
  c.clearRect(0, 0, w, h);
  const x = clamp(cursor / cut.beats) * w;
  for (let j = 0; j <= 30; j++) {
    c.fillStyle = "#add3c229";
    c.fillRect((w * j) / 30, 0, 1, h);
  }
  const hair = Math.max(1, w / 720);
  c.fillStyle = "#6b949054";
  c.fillRect(0, h * 0.5, w, hair * 0.64);
  for (const n of piece.notes) {
    const nx = ((n.tick + 0.27) * w) / cut.beats;
    const y = (0.075 + (0.33 * (n.mag - 1)) / 1.5) * h;
    c.fillStyle = focus?.id === n.id ? "#ffba6b" : n.tick < cursor ? "#ff8750" : "#95bcb1";
    c.fillRect(nx, h * 0.5 - y, Math.max(1.35, w / 340), y * 2);
  }
  c.fillStyle = "#ffeab4";
  c.fillRect(clamp(x, 0, w - 2 * hair), 0, 2 * hair, h);
}

function paint() {
  if (!face || !roll || !mini) return;
  const glows = recent(history, audio.now(), steady.matches);
  const c = face();
  c.save();
  c.translate(offset, 0);
  drawIsland(c, piece, focus, glows);
  c.restore();
  if (compact && offset > 92) {
    c.textAlign = "center";
    c.font = '500 22px "IBM Plex Mono"';
    c.fillStyle = "#e4eed9";
    c.fillText("JUNE", offset / 2, 75);
    c.fillText("2025", offset / 2, 103);
    c.font = '700 43px "Bricolage Grotesque"';
    c.fillStyle = "#ffd299";
    c.fillText(focus.note, offset / 2, 190);
    c.fillStyle = "#a5c8bb";
    c.font = '500 19px "IBM Plex Mono"';
    c.fillText("PLUCK", offset / 2, 219);
    const x = offset * 1.5 + 336;
    c.fillText("EVENT", x, 86);
    c.fillText("OF 74", x, 168);
    c.font = '700 40px "Bricolage Grotesque"';
    c.fillStyle = "#ffbf82";
    c.fillText(String(focus.index + 1).padStart(2, "0"), x, 133);
    c.font = '500 19px "IBM Plex Mono"';
    c.fillStyle = "#b5ceba";
    c.fillText("M " + focus.mag.toFixed(2), x, 231);
  }
  drawMotor(roll(), piece, steady.matches ? Math.round(cursor) : cursor, focus, glows);
  overview();
  $("seek").value = String(Math.floor(cursor));
  $("seek").setAttribute(
    "aria-valuetext",
    clock(cursor * piece.seconds) + " of " + clock(piece.seconds * cut.beats),
  );
  say("elapsed", clock(cursor * piece.seconds));
  refreshFocus();
}

function refreshFocus() {
  const n = focus;
  if (lastEntry === n.id) return;
  lastEntry = n.id;
  $("notePick").value = n.id;
  say("noteIndex", String(n.index + 1).padStart(2, "0") + " / 74");
  say("date", sourceTime(n).slice(0, 12).toUpperCase() + " UTC");
  say("depth", n.depth.toFixed(2) + " km");
  say("tone", n.note);
  say("picked", sourceTime(n) + "  ·  " + n.note);
  say(
    "geo",
    n.lat.toFixed(4) +
      "° N, " +
      Math.abs(n.lon).toFixed(4) +
      "° W. Catalog depth " +
      n.depth.toFixed(2) +
      " km. Magnitude " +
      n.mag.toFixed(2) +
      " (" +
      n.kind.toUpperCase() +
      ").",
  );
  const diff = n.tick - n.target;
  say(
    "fit",
    "Hole " +
      String.fromCharCode(65 + n.row) +
      " at " +
      n.x +
      " mm. " +
      (diff === 0
        ? "On its original grid position."
        : "Moved " +
          Math.abs(diff) +
          " step" +
          (Math.abs(diff) === 1 ? "" : "s") +
          " " +
          (diff > 0 ? "later" : "earlier") +
          " to leave room for another hole."),
  );
  $("catalog").href = "https://earthquake.usgs.gov/earthquakes/eventpage/" + n.id + "/executive";
}

function light(y) {
  playing = y;
  document.querySelector(".deck").toggleAttribute("data-playing", y);
  say(
    "transportMsg",
    y ? "PLAYING" : cursor >= cut.beats ? "FINISHED" : cursor === 0 ? "READY" : "PAUSED",
  );
  $("playicon").toggleAttribute("hidden", y);
  $("pauseicon").toggleAttribute("hidden", !y);
  $("play").setAttribute("aria-label", y ? "Pause" : "Play");
  say("playtext", y ? "Pause" : "Play");
}
function stop(hush = true) {
  cancelTail();
  ++starting;
  light(false);
  if (hush) {
    audio.stop();
    history = [];
  }
  if (face) paint();
}
function kick() {
  if (!frame) frame = requestAnimationFrame(tick);
}
function cue(note, at) {
  audio.ring(note, piece.voice, at);
  history.push({ note, at });
}
function tick() {
  frame = 0;
  const now = audio.now();
  if (playing) {
    const position = from + Math.max(0, now - origin) / piece.seconds;
    const ahead = position + 0.125 / piece.seconds;
    const high = replay ? ahead : Math.min(ahead, cut.beats - 0.00001);
    through = Math.max(through, position - 0.064 / piece.seconds); // don't burst after a stalled frame
    if (high > through) {
      for (const { note, at } of crossed(piece.notes, through, high)) {
        cue(note, origin + (at - from) * piece.seconds);
      }
      through = high;
    }
    cursor = replay ? wrap(position) : Math.min(position, cut.beats);
    if (position >= cut.beats && !replay) endOfRoll();
  }
  history = history.filter((p) => p.at > now - 0.72);
  for (const hit of history)
    if (!hit.seen && hit.at <= now) {
      hit.seen = true;
      focus = hit.note;
    }
  paint();
  if (playing || history.length) kick();
}

function soundError() {
  say(
    "notice",
    "Sound couldn’t start. Allow audio for this page and press Play. You can also download the WAV.",
  );
}
async function start(delay = 0.028) {
  cancelTail();
  const key = ++starting;
  try {
    await audio.arm();
    if (key !== starting) return;
    say("notice", "");
    if (cursor >= cut.beats) {
      cursor = 0;
      skipHead = false;
      focus = piece.notes[0];
    }
    origin = audio.now() + delay;
    from = cursor;
    through = cursor - (skipHead ? 0 : 1e-6);
    skipHead = false;
    light(true);
    kick();
  } catch {
    if (key === starting) soundError();
  }
}
function toggle() {
  if (playing) {
    skipHead = true;
    stop();
  } else start();
}
function rewind() {
  cursor = 0;
  skipHead = false;
  focus = piece.notes[0];
  stop();
}
function listen(n) {
  if (!n) return;
  say("notice", "");
  stop();
  focus = n;
  cursor = n.tick;
  skipHead = false;
  const attempt = starting;
  audio
    .arm()
    .then(() => {
      if (attempt !== starting) return;
      cue(n, audio.now());
      kick();
    })
    .catch(soundError);
  light(false);
  paint();
}
function nudge(d) {
  const k = wrap(focus.index + d, piece.notes.length);
  listen(piece.notes.find((n) => n.index === k));
}
function jog(change, looping = true) {
  if (!change) return;
  say("notice", "");
  const goal = looping ? cursor + change : clamp(cursor + change, 0, cut.beats);
  let popped = crossed(piece.notes, cursor, goal);
  if (!looping && goal === cut.beats) popped = popped.filter((x) => x.at < cut.beats);
  if (popped.length > 5) popped = popped.slice(-3);
  for (const hit of popped) cue(hit.note, audio.now());
  if (popped.length) focus = popped.at(-1).note;
  cursor = looping ? wrap(goal) : goal;
  skipHead = false;
  light(false);
  paint();
  kick();
}
function pointer(c, e) {
  const b = c.getBoundingClientRect();
  return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height];
}
function crank(e) {
  const [x, y] = pointer($("roll"), e);
  const tx = x * stage.w,
    ty = y * stage.h;
  return { x: tx, y: ty, angle: Math.atan2(ty - stage.cy, tx - stage.cx) };
}
$("roll").addEventListener("pointerdown", (e) => {
  if (drag || e.button !== 0) return;
  e.preventDefault();
  stop();
  audio.arm().catch(soundError);
  $("roll").setPointerCapture(e.pointerId);
  const p = crank(e);
  drag = { ...p, id: e.pointerId, wheel: p.x > 640, start: p.x, moved: 0 };
});
$("roll").addEventListener("pointermove", (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const p = crank(e);
  const delta = p.angle - drag.angle;
  const steps = drag.wheel
    ? (Math.atan2(Math.sin(delta), Math.cos(delta)) * 16) / (2 * Math.PI)
    : (drag.x - p.x) / stage.step;
  drag.moved += Math.abs(steps);
  Object.assign(drag, p);
  if (Math.abs(steps) > 0.0001) jog(steps);
});
$("roll").addEventListener("pointerup", (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  if (drag.moved < 0.12) {
    if (drag.wheel) jog(2);
    else if (drag.start < 218) {
      const row = clamp(Math.round(7 - (drag.y - 155) / 13.9), 0, 14);
      const best = piece.notes
        .filter((n) => n.lane === row)
        .sort((a, b) => wrap(a.tick - cursor) - wrap(b.tick - cursor))[0];
      if (best) listen(best);
      else say("notice", "No holes for this tine in the current arrangement. Try another one.");
    } else {
      const dx = (drag.start - stage.offset) / stage.step;
      const dist = (n) =>
        Math.hypot(
          (wrap(n.tick - cursor + 5) - 5 - dx) * stage.step,
          155 + (7 - n.lane) * 13.9 - drag.y,
        );
      const n = [...piece.notes].sort((a, b) => dist(a) - dist(b))[0];
      if (dist(n) < 24) listen(n);
      else jog(dx);
    }
  }
  drag = null;
});
$("roll").addEventListener("lostpointercapture", () => {
  drag = null;
});
$("map").addEventListener("click", (e) => {
  const [x, y] = pointer($("map"), e);
  const closest = (n) => {
    const [ex, ey] = mapXY(n);
    return Math.hypot(ex + offset - x * (336 + 2 * offset), ey - y * 310);
  };
  const n = piece.notes.slice().sort((a, b) => closest(a) - closest(b))[0];
  if (closest(n) < 36) listen(n);
});

function redraw(next, { fromStart = false } = {}) {
  const prior = focus?.id;
  piece = next;
  if (fromStart) {
    cursor = 0;
    skipHead = false;
    focus = piece.notes[0];
  } else focus = piece.notes.find((n) => n.id === prior) || piece.notes[0];
  lastEntry = "";
  for (const name of ["voice", "order", "pitch"]) $(name).value = piece[name];
  $("bpm").value = String(piece.bpm);
  say("bpmLabel", piece.bpm + " bpm");
  say("duration", clock(piece.seconds * cut.beats));
  say(
    "plateTitle",
    piece.voice.toUpperCase() +
      "  /  " +
      piece.strip.keys +
      " TINES  ·  " +
      piece.strip.width +
      " MM",
  );
  pressed("full", piece.scale === "Full");
  pressed("back", piece.reverse);
  say("lang", piece.code);
  say(
    "reactive",
    "Current bindings · " +
      piece.bpm +
      " bpm, " +
      (piece.scale === "Open" ? "pentatonic" : "all 15 notes") +
      ", " +
      (piece.reverse ? "backwards" : "forward") +
      ". " +
      piece.notes.filter((n) => n.target !== n.tick).length +
      " holes shifted.",
  );
  $("preview").replaceChildren();
  say("notice", "");
  light(playing);
  if (face) paint();
}
function adjust(fn, resetPosition = false) {
  const resume = playing;
  stop();
  redraw(fn(), { fromStart: resetPosition });
  if (resume) start();
}
function choose(action) {
  for (const b of $("ideas").children)
    b.setAttribute("aria-pressed", String(b.dataset.text === action));
}
function arrange(text) {
  if (!text.trim()) {
    say("help", "Describe a sound, an order or a pace. You can also try one of the examples.");
    $("ask").focus();
    return;
  }
  const result = interpret(text, device.settings);
  if (!result.picked.length) {
    say("help", "I need a musical cue. Try brass, cedar, glass, slow or west to east.");
    return;
  }
  const savedSpeed = piece.bpm,
    wasPlaying = playing;
  adjust(() => {
    const parsed = device.setup(result.settings);
    return !result.picked.includes("pace") ? device.set("tempo", savedSpeed) : parsed;
  }, true);
  choose(text);
  const label = { Calendar: "by date", Meridian: "west to east", Descent: "by depth" };
  const readable = {
    voice: piece.voice,
    order: label[piece.order],
    pitch: "pitch by " + piece.pitch.toLowerCase(),
    pace: piece.bpm + " bpm",
  };
  say(
    "help",
    "Heard " +
      result.picked.map((k) => readable[k]).join(" · ") +
      ". " +
      (wasPlaying ? "Playing your arrangement." : "Press Play or turn the crank."),
  );
}
for (const [i, text] of ideas.entries()) {
  const b = document.createElement("button");
  b.textContent = ["Wooden lullaby", "Glass rain", "Brass descent", "Island drift"][i];
  b.dataset.text = text;
  b.title = text;
  b.setAttribute("aria-pressed", "false");
  b.addEventListener("click", () => {
    $("ask").value = text;
    arrange(text);
  });
  $("ideas").append(b);
}
action("arrange", () => arrange($("ask").value));
$("ask").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.isComposing) arrange($("ask").value);
});
$("ask").addEventListener("input", () => choose(""));
function manual() {
  choose("");
  say("help", "Adjusted by hand. Save the new score or try another mood.");
}
for (const key of ["voice", "order", "pitch"]) {
  $(key).onchange = () => {
    const bpm = piece.bpm,
      value = $(key).value;
    adjust(() => {
      device.setup({ ...device.settings, [key]: value });
      return device.set("tempo", bpm);
    }, key === "order");
    manual();
  };
}
$("bpm").oninput = () => {
  const rate = Number($("bpm").value);
  adjust(() => device.set("tempo", rate));
  manual();
};
action("full", () => {
  adjust(() => device.set("scale", piece.scale === "Open" ? "Full" : "Open"));
  manual();
});
action("back", () => {
  adjust(() => device.set("reverse", !piece.reverse), true);
  manual();
});
action("clear", () => {
  stop();
  redraw(device.setup(base), { fromStart: true });
  $("ask").value = "";
  choose("");
  say("help", "Back to the original arrangement. One grid step represents six hours.");
});
action("play", toggle);
action("reset", rewind);
action("prev", () => nudge(-1));
action("next", () => nudge(1));
action("loop", () => {
  replay = !replay;
  pressed("loop", replay);
  if (playing) {
    stop();
    start();
  }
});
for (const n of piece.notes.slice().sort((a, b) => a.index - b.index)) {
  const opt = new Option(
    String(n.index + 1).padStart(2, "0") + " · " + sourceTime(n) + " · M " + n.mag.toFixed(2),
    n.id,
  );
  $("notePick").add(opt);
}
$("notePick").onchange = (e) => listen(piece.notes.find((n) => n.id === e.target.value));
function volume() {
  const x = quiet ? 0 : loudness;
  $("volume").value = String(x);
  audio.level(x / 100);
  pressed("mute", !x);
  $("mute").setAttribute("aria-label", x ? "Mute" : "Unmute");
}
$("volume").oninput = () => {
  quiet = false;
  loudness = Number($("volume").value);
  volume();
};
action("mute", () => {
  if (loudness === 0) {
    loudness = 67;
    quiet = false;
  } else quiet = !quiet;
  volume();
});
$("seek").oninput = (e) => {
  const v = Number(e.target.value),
    old = cursor;
  stop();
  skipHead = false;
  const now = starting;
  const direction = Math.sign(v - old);
  const list = piece.notes.filter((n) => n.tick === v);
  let closest = piece.notes[0];
  for (const n of piece.notes) if (n.tick <= v) closest = n;
  focus = direction < 0 && list.length ? list[0] : closest;
  cursor = v;
  light(false);
  paint();
  audio
    .arm()
    .then(() => {
      if (now !== starting) return;
      for (const n of list) cue(n, audio.now());
      kick();
    })
    .catch(soundError);
};
action("see", () => {
  const open = $("under").hidden;
  $("under").hidden = !open;
  $("see").setAttribute("aria-expanded", String(open));
  say("insideMark", open ? "−" : "+");
});
function display(id) {
  if (playing) stop();
  $(id).showModal();
}
action("about", () => display("aboutPanel"));
action("aboutMobile", () => display("aboutPanel"));
action("openSave", () => {
  $("performer").hidden = !codec() || Boolean(finishFilm);
  $("flip").checked = false;
  paintPage();
  say(
    "exportNotes",
    piece.voice +
      " · " +
      piece.bpm +
      " bpm · " +
      piece.notes.length +
      " notes · " +
      piece.strip.keys +
      " tines",
  );
  say("saveStatus", "");
  display("savePanel");
});
function paintPage() {
  const sheet = paper(piece, $("flip").checked);
  $("preview").innerHTML = sheet;
  $("enlarged").innerHTML = sheet;
  $("printing").innerHTML = sheet;
}
$("flip").onchange = paintPage;
action("preview", () => display("fullSheet"));
for (const el of document.querySelectorAll("[data-dismiss]"))
  el.onclick = () => el.closest("dialog").close();
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.onclose = () => {
    if (dialog.id === "fullSheet") $("preview").focus();
  };
  dialog.addEventListener("click", (e) => {
    const b = dialog.getBoundingClientRect();
    if (
      e.target === dialog &&
      (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
    )
      dialog.close();
  });
}
function download(suffix, type, make) {
  try {
    const data = make();
    const url = URL.createObjectURL(new Blob([data], { type }));
    const a = document.createElement("a");
    a.download =
      "underfoot-" + piece.voice.toLowerCase() + "-" + piece.order.toLowerCase() + "." + suffix;
    a.href = url;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    say("saveStatus", suffix.toUpperCase() + " ready. Check your browser’s downloads.");
  } catch {
    say("saveStatus", "This file could not be made. Try again in a current desktop browser.");
  }
}
action("wav", () => download("wav", "audio/wav", () => wav(piece)));
action("mid", () => download("mid", "audio/midi", () => midi(piece)));
action("csv", () => download("csv", "text/csv;charset=utf-8", () => ledger(piece)));
action("svg", () =>
  download("svg", "image/svg+xml;charset=utf-8", () => paper(piece, $("flip").checked)),
);
action("print", () => {
  paintPage();
  $("savePanel").close();
  window.print();
});
window.addEventListener("beforeprint", paintPage);
window.addEventListener("keydown", (e) => {
  if (
    e.code === "Space" &&
    !e.repeat &&
    !document.querySelector("dialog[open]") &&
    !e.target.closest("input,button,select,textarea,a,[contenteditable]")
  ) {
    e.preventDefault();
    toggle();
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    finishFilm?.();
    if (playing) stop();
    history = [];
  }
});
window.addEventListener("pagehide", () => stop());
window.addEventListener("resize", surfaces);
document.fonts.ready.then(surfaces);
redraw(piece);
surfaces();
volume();
function failedFilm() {
  cancelTail();
  audio.untap();
  finishFilm = null;
  say("notice", "Video is unavailable in this browser. The music and paper exports still work.");
  $("session").hidden = !filmUrl;
  $("filmSave").hidden = !filmUrl;
  $("endFilm").hidden = true;
  say("filmStatus", "Previous performance");
}
action("record", async () => {
  if (finishFilm) return;
  $("savePanel").close();
  try {
    await audio.arm();
    $("session").hidden = false;
    $("filmSave").hidden = true;
    $("endFilm").hidden = false;
    say("notice", "");
    say("filmInfo", "The recording includes music when playback is muted.");
    finishFilm = capture({
      sound: audio.tap(),
      get: () => ({ map: $("map"), roll: $("roll"), piece, focus, cursor, playing }),
      badge: (s) => say("filmStatus", "Recording · " + clock(s) + " / 1:05"),
      error: failedFilm,
      done: (blob) => {
        cancelTail();
        audio.untap();
        finishFilm = null;
        const suffix = blob.type.startsWith("video/mp4") ? "mp4" : "webm";
        if (filmUrl) URL.revokeObjectURL(filmUrl);
        filmUrl = URL.createObjectURL(blob);
        $("filmSave").href = filmUrl;
        $("filmSave").download = "underfoot-performance." + suffix;
        $("filmSave").hidden = false;
        $("endFilm").hidden = true;
        say("filmStatus", "Performance ready");
        say("filmInfo", "Save before recording again or leaving the page.");
      },
    });
    start(0.55);
  } catch {
    failedFilm();
  }
});
action("endFilm", () => {
  if (finishFilm) {
    finishFilm();
    stop();
  }
});
