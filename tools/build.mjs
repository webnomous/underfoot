import { machine } from "../src/machine.mjs";
import { interpret } from "../src/arranger.mjs";
import { paper } from "../src/file.mjs";
import { build } from "esbuild";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { createServer } from "node:http";

const root = fileURLToPath(new URL("../", import.meta.url));
const get = (path, type = "utf8") => readFile(resolve(root, path), type);
const fonts = [
  [
    "Bricolage Grotesque",
    "@fontsource-variable/bricolage-grotesque",
    "bricolage-grotesque-latin-wght-normal",
    "200 800",
  ],
  ["DM Sans", "@fontsource-variable/dm-sans", "dm-sans-latin-wght-normal", "100 1000"],
  ["IBM Plex Mono", "@fontsource/ibm-plex-mono", "ibm-plex-mono-latin-500-normal", "500"],
];

async function make() {
  const src = await build({
    entryPoints: [resolve(root, "src/app.mjs")],
    absWorkingDir: root,
    bundle: true,
    metafile: true,
    plugins: [
      {
        name: "offline-zod",
        setup(builder) {
          // jitless alone still ships the compiler. Omit it from the portable HTML.
          builder.onResolve({ filter: /^\.\/doc\.js$/ }, ({ importer }) => {
            if (/[\\/]zod[\\/]v4[\\/]core[\\/]/.test(importer)) {
              return { path: fileURLToPath(new URL("../src/offline-zod.mjs", import.meta.url)) };
            }
          });
        },
      },
    ],
    format: "iife",
    write: false,
    legalComments: "inline",
    minify: true,
    define: { "process.env.NODE_ENV": '"production"' },
    platform: "browser",
    target: "es2022",
  });
  const inputs = Object.keys(src.metafile.inputs);
  if (!inputs.includes("src/offline-zod.mjs") || inputs.some(p => p.endsWith("/zod/v4/core/doc.js"))) {
    throw new Error("Check the Zod compiler path before publishing this build.");
  }
  const js = src.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
  const css = [];
  for (const [family, pkg, file, weight] of fonts) {
    const bytes = await get("node_modules/" + pkg + "/files/" + file + ".woff2", "base64");
    css.push(
      '@font-face{font-family:"' +
        family +
        '";font-style:normal;font-display:swap;font-weight:' +
        weight +
        ";src:url(data:font/woff2;base64," +
        bytes +
        ') format("woff2")}',
    );
  }
  const notices = [];
  for (const name of [...fonts.map((f) => f[1]), "@openuidev/lang-core", "zod"]) {
    notices.push(name + "\n" + (await get("node_modules/" + name + "/LICENSE")));
  }
  const document = [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<meta name="description" content="Wind a month of small Hawaiʻi earthquakes into a music box. Make a score on your device, hear it, then print a 15-note paper roll.">',
    '<meta name="referrer" content="no-referrer"><meta name="theme-color" content="#f2f0e5">',
    '<meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; script-src &#39;unsafe-inline&#39;; style-src &#39;unsafe-inline&#39;; font-src data:; img-src data:; media-src blob:; connect-src &#39;none&#39;; base-uri &#39;none&#39;; form-action &#39;none&#39;">',
    '<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 30 30%22%3E%3Ccircle cx=%2215%22 cy=%2215%22 r=%2215%22 fill=%22%23e9532d%22/%3E%3Cpath d=%22M3 15h5l2-5 3 11 3-15 3 18 2-10 2 1h4%22 fill=%22none%22 stroke=%22white%22 stroke-width=%222%22/%3E%3C/svg%3E">',
    "<title>Underfoot · A seismic music box</title><style>",
    ...css,
    await get("src/style.css"),
    "</style></head><body>",
    await get("src/layout.html"),
    "<script>" + js + "</script>",
    "<!-- Third-party notices\n" + notices.join("\n\n").replaceAll("-->", "-- >") + "\n-->",
    "</body></html>\n",
  ].join("\n");
  await mkdir(resolve(root, "docs"), { recursive: true });
  await writeFile(resolve(root, "docs/index.html"), document);
  // Match the west-to-east example in the README and walkthrough.
  const box = machine(interpret("Play a fast marimba from west to east.").settings);
  await writeFile(resolve(root, "docs/west-to-east.svg"), paper(box.value));
  box.close();
  console.log("Built standalone docs/index.html · " + Buffer.byteLength(document) + " bytes");
}
await make();
if (process.argv.includes("--serve")) {
  const port = Number(process.env.PORT || 4186);
  const server = createServer(async (req, res) => {
    if (req.method !== "GET" || !["/", "/index.html"].includes(req.url)) {
      res.writeHead(404);
      return res.end();
    }
    const body = await get("docs/index.html");
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    res.end(body);
  });
  server.listen(port, "127.0.0.1", () =>
    console.log("Listening at http://127.0.0.1:" + port + "/"),
  );
}
