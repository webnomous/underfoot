import { defineComponent, createLibrary } from "@openuidev/lang-core";
import { createRendererRuntime } from "@openuidev/lang-core/runtime";
import { z } from "zod";
import { options, program, base } from "./arranger.mjs";
import { cut, punch, period } from "./score.mjs";

// A canvas-and-audio port. The evaluated children control the geometry,
// the transport clock, the material that rings and the physical output.
function part(name, shape, description, component) {
  return defineComponent({ name, props: z.object(shape), description, component });
}

const island = part(
  "Island",
  { name: z.string(), month: z.string() },
  "Show the source coast and event locations.",
  ({ name, month }) => ({ name, month }),
);
const rolls = options.order.map((order) =>
  part(
    order + "Roll",
    { reverse: z.boolean() },
    "Use " + order + " order for the hand-cranked tape.",
    ({ reverse }) => ({ order, reverse }),
  ),
);
const combs = options.voice.map((voice) =>
  part(
    voice + "Comb",
    { pitch: z.enum(options.pitch), scale: z.enum(["Full", "Open"]) },
    "Pluck " + voice + " tines with a specified pitch mapping.",
    ({ pitch, scale }) => ({ voice, pitch, scale }),
  ),
);
const crank = part(
  "HandCrank",
  { bpm: z.number().min(60).max(200) },
  "Turn the roll by hand or at this tempo.",
  ({ bpm }) => ({ bpm, seconds: period(bpm) }),
);
const tape = part(
  "PaperTape",
  { keys: z.literal(15), width: z.literal(41) },
  "Cut a strip on the 15-note grid.",
  ({ keys, width }) => ({ keys, width, length: cut.perRun * cut.step * cut.runs }),
);

const box = part(
  "MusicBox",
  {
    place: island.ref,
    roll: z.union(rolls.map((c) => c.ref)),
    reeds: z.union(combs.map((c) => c.ref)),
    motor: crank.ref,
    paper: tape.ref,
  },
  "Build the music box from a place, a roll, a comb, a drive and a paper guide.",
  ({ place, roll, reeds, motor, paper }) => {
    const settings = { ...partValue(roll), ...partValue(reeds), ...partValue(motor) };
    return {
      ...settings,
      location: partValue(place),
      strip: partValue(paper),
      notes: punch(settings),
    };
  },
);

export const library = createLibrary({
  components: [box, island, ...rolls, ...combs, crank, tape],
  root: "MusicBox",
});
function partValue(node) {
  if (!node || node.type !== "element" || node.partial) throw Error("Unfinished instrument");
  const part = library.components[node.typeName];
  if (!part) throw Error("Unknown component");
  // References have already been resolved to nodes by OpenUI's evaluator.
  const props = node.typeName === "MusicBox" ? node.props : part.props.parse(node.props);
  return part.component(props);
}

// The decoder accepts no free-form source. Only complete enum-checked
// programs are mounted. A model change gets a fresh runtime, physical knobs
// update reactive bindings on that instance.
export function machine(initial = base) {
  let code, rt, source, settings, live;
  function read() {
    const { view, tree } = rt.render(code, false);
    rt.commit();
    const parsed = rt.getParseResult();
    if (
      tree.queryErrors.length ||
      parsed?.meta?.errors?.length ||
      parsed?.meta?.incomplete ||
      parsed?.meta?.unresolved?.length
    )
      throw Error("Could not resolve this OpenUI score");
    const plate = partValue(tree.root);
    source = { ...view.store.getSnapshot() };
    return (live = Object.freeze({ ...plate, code, source }));
  }
  function setup(next) {
    const valid = program(next);
    rt?.unmount();
    code = valid;
    settings = { ...next };
    rt = createRendererRuntime({ library });
    // The first commit seeds declared variables. The next render resolves them.
    rt.render(code, false);
    rt.mount();
    rt.commit();
    return read();
  }
  function set(key, value) {
    if (key === "tempo" && (!Number.isInteger(value) || value < 60 || value > 200))
      throw Error("Invalid speed");
    if (key === "scale" && !["Full", "Open"].includes(value)) throw Error("Invalid scale");
    if (key === "reverse" && typeof value !== "boolean") throw Error("Invalid direction");
    if (!["tempo", "reverse", "scale"].includes(key))
      throw Error("Use a new program to change the component");
    if (key !== "tempo") settings[key] = value;
    rt.render(code, false).view.store.set("$" + key, value);
    return read();
  }
  setup(initial);
  return {
    get value() {
      return live;
    },
    get settings() {
      return { ...settings };
    },
    setup,
    set,
    close() {
      rt.unmount();
    },
  };
}
