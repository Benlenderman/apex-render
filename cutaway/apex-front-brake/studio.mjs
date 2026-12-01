#!/usr/bin/env node
/* studio.mjs - the Cutaway reel tool. Six verbs:

     node studio.mjs prepare                    after `npm install`: puts GSAP in lib/ and checks ffmpeg, Python and a browser
     node studio.mjs plan                       checks the caption plan and the cuts before anything is drawn: PASS or FAIL

     node studio.mjs watch                      a player in your browser: sound, scrubbing, frame steps, cut markers on the timeline
     node studio.mjs inspect [--every 0.1]      loads the reel and samples it: build faults, fonts, missing files, text past the frame,
                                                text inside the platform UI zones, text on text, text contrast against the 3D picture
     node studio.mjs frame --at 3,6.7 [--sheet] full-size stills in renders/frames/ (--samples 8 = as exported; --sheet tiles them)
     node studio.mjs export [options]           the reel as renders/reel.mp4, in chunks: resumable, parallel, re-rendered only when changed
     node studio.mjs export --draft             half size, one exposure per frame, stamped DRAFT - the version to show before the final

   export options: --out FILE  --from S --to S  --samples N (motion-blur samples, default 8)  --chunk S (seconds per chunk, default 2)
                   --workers N (browsers in parallel, default 1)  --audio FILE|none  --crf N  --fresh (ignore finished chunks)
   every verb:     --page index.html  --browser chrome  --zone instagram|tiktok|shorts|none (inspect)

   The reel page promises (scene/reel.js and index.html keep these):
     an element with data-seconds, data-w, data-h, data-fps · window.__captions, a paused GSAP timeline for the HTML layer ·
     window.__draw(t), async, draws the 3D frame for time t with its motion-blur samples · window.__built when ready ·
     window.__fault with a message if the build failed · ?samples=N sets the samples · optional window.__marks = [{t, label}]
     for the player's timeline · elements under data-lint="skip" are left out of inspect · the soundtrack is the first <audio src>.
   Needs Node 18+, ffmpeg and ffprobe on the PATH, Playwright (`npm run setup`), and Playwright's Chromium or Google Chrome. */
import http from "node:http";
import fsp from "node:fs/promises";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";

/** arguments */
const [verb, ...argv] = process.argv.slice(2);
const opts = {};
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith("--")) continue;
  const key = argv[i].slice(2), next = argv[i + 1];
  opts[key] = next === undefined || next.startsWith("--") ? true : (i++, next);
}
const num = (k, d) => (opts[k] === undefined ? d : Number(opts[k]));
const VERBS = { prepare, plan, watch, inspect, frame, export: exportReel };
if (!VERBS[verb]) {
  console.error("studio: use one of  prepare | plan | watch | inspect | frame --at T,T | export   (see the header of studio.mjs)");
  process.exit(2);
}
const ROOT = path.resolve(opts.dir || ".");
const PAGE = opts.page || "index.html";
const die = (msg) => { console.error("studio: " + msg); process.exit(1); };
const rel = (p) => path.relative(process.cwd(), p) || ".";

/** a static file server for the reel folder (byte ranges for the player's audio) */
const MIME = new Map(Object.entries({ html: "text/html; charset=utf-8", js: "text/javascript", mjs: "text/javascript", json: "application/json",
  css: "text/css", ttf: "font/ttf", otf: "font/otf", woff: "font/woff", woff2: "font/woff2", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg",
  webp: "image/webp", svg: "image/svg+xml", wav: "audio/wav", mp3: "audio/mpeg", m4a: "audio/mp4", mp4: "video/mp4" }));
function startServer(extraRoutes = {}) {
  const srv = http.createServer(async (req, res) => {
    const url = decodeURIComponent(req.url.split("?")[0]);
    if (extraRoutes[url]) return extraRoutes[url](req, res);
    const file = path.normalize(path.join(ROOT, url));
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    let st;
    try { st = await fsp.stat(file); } catch { res.writeHead(404); return res.end(); }
    if (!st.isFile()) { res.writeHead(404); return res.end(); }
    const type = MIME.get(path.extname(file).slice(1).toLowerCase()) || "application/octet-stream";
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
    if (m) {
      const a = m[1] ? +m[1] : 0, b = m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1;
      res.writeHead(206, { "Content-Type": type, "Accept-Ranges": "bytes", "Content-Range": `bytes ${a}-${b}/${st.size}`, "Content-Length": b - a + 1 });
      return fs.createReadStream(file, { start: a, end: b }).pipe(res);
    }
    res.writeHead(200, { "Content-Type": type, "Accept-Ranges": "bytes", "Content-Length": st.size });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((ok) => srv.listen(Number(opts.port || 0), "127.0.0.1", () => ok({ srv, base: `http://127.0.0.1:${srv.address().port}/` })));
}

/** prepare: copy GSAP into lib/ and look over the machine */
async function prepare() {
  const req = createRequire(path.join(ROOT, "package.json"));
  const row = (ok, what, fix) => console.log(`  ${ok ? "ok  " : "MISS"}  ${what}${ok || !fix ? "" : "  ->  " + fix}`);
  let gsapOk = false;
  try {
    const src = path.join(path.dirname(req.resolve("gsap/package.json")), "dist", "gsap.min.js");
    fs.mkdirSync(path.join(ROOT, "lib"), { recursive: true });
    fs.copyFileSync(src, path.join(ROOT, "lib", "gsap.min.js")); gsapOk = true;
  } catch {}
  const v = (m) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "node_modules", m, "package.json"), "utf8")).version; } catch { return null; } };
  const has = (cmd, args) => spawnSync(cmd, args, { encoding: "utf8" }).status === 0;
  console.log("prepare:");
  row(gsapOk, `GSAP ${v("gsap") || "?"} in lib/gsap.min.js`, "npm install");
  row(!!v("three"), `three.js ${v("three") || "-"}`, "npm install");
  row(!!v("playwright"), `Playwright ${v("playwright") || "-"}`, "npm install");
  row(has("ffmpeg", ["-version"]) && has("ffprobe", ["-version"]), "ffmpeg and ffprobe", "brew install ffmpeg · winget install Gyan.FFmpeg · sudo apt install ffmpeg");
  const py = ["python3", "python"].find((p) => has(p, ["-c", "import numpy, PIL"]));
  row(!!py, "Python 3 with numpy and Pillow", "python3 -m pip install numpy pillow");
  let browser = false;
  try { const { chromium } = req("playwright"); browser = fs.existsSync(chromium.executablePath()); } catch {}
  const chrome = ["/Applications/Google Chrome.app", "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "/usr/bin/google-chrome", "/opt/google/chrome/chrome"].some((p) => fs.existsSync(p));
  row(browser || chrome, browser ? "Playwright's Chromium" : chrome ? "Google Chrome (used as the drawing browser)" : "a browser to draw with", "npx playwright install chromium");
}

/** plan: the caption plan and the ladder, checked from the page's text alone - no browser, a second to run
   FAILs: a line with more than 8 words · a ribbon line without exactly one keyword · word times that go backwards or past the end ·
   a line that is still leaving when the next line in its slot starts arriving · a shot (rung) shorter than 2 s or longer than 10 s ·
   a cut inside a spoken word (with a voice: from its word file; without: within 0.12 s of a caption word) · a plan that cannot be read. */
async function plan() {
  const fails = [], notes = [];
  const pass = (ok, what) => { if (!ok) fails.push(what); return ok; };
  let html, P;
  try { html = fs.readFileSync(path.join(ROOT, PAGE), "utf8"); P = JSON.parse(/<script[^>]*id="caption-plan"[^>]*>([\s\S]*?)<\/script>/.exec(html)[1]); }
  catch (e) { console.log("plan: FAIL  the caption plan could not be read (" + e.message + ")"); process.exitCode = 1; return; }
  const seconds = P.seconds, lead = P.lead ?? 0.08, cuts = P.cuts || [];
  const bodyOf = (sel) => { const id = sel.replace(/^#/, ""); const m = new RegExp(`<(\\w+)[^>]*\\bid="${id}"[^>]*>([\\s\\S]*?)</\\1>`).exec(html); return m ? m[2] : null; };
  const slots = new Map();                                     /* lines that share a place on screen, by their style */
  for (const L of P.lines) {
    const body = bodyOf(L.el);
    if (!pass(body !== null, `${L.el}: no such element in ${PAGE}`)) continue;
    const words = (body.match(/class="w( k)?"/g) || []).length, keys = (body.match(/class="w k"/g) || []).length;
    pass(words === L.words.length, `${L.el}: ${words} words on the page, ${L.words.length} times in the plan`);
    pass(L.words.length <= 8, `${L.el}: ${L.words.length} words - a caption line holds 8 at most`);
    if (L.style === "ribbon") pass(keys === 1, `${L.el}: ${keys} keywords - a ribbon line has exactly one`);
    pass(L.words.every((t, i) => i === 0 || t > L.words[i - 1]), `${L.el}: word times go backwards`);
    pass(L.words.every((t) => t >= 0 && t <= seconds), `${L.el}: a word time outside 0-${seconds} s`);
    if (L.leave !== undefined) pass(L.leave >= L.words[L.words.length - 1] + 0.5, `${L.el}: leaves ${(L.leave - L.words[L.words.length - 1]).toFixed(2)} s after its last word - give it 0.5 s to be read`);
    const slot = L.style === "pin" ? L.el : L.style;
    if (!slots.has(slot)) slots.set(slot, []);
    slots.get(slot).push({ el: L.el, from: L.words[0] - lead, to: L.leave === undefined ? seconds : L.leave + 0.2 });
  }
  for (const [, ls] of slots) {
    ls.sort((a, b) => a.from - b.from);
    for (let i = 1; i < ls.length; i++) pass(ls[i].from >= ls[i - 1].to - 1e-6,
      `${ls[i].el} starts arriving at ${ls[i].from.toFixed(2)} s while ${ls[i - 1].el} is still leaving (gone at ${ls[i - 1].to.toFixed(2)} s)`);
  }
  const edges = [0, ...cuts, seconds];
  for (let i = 1; i < edges.length; i++) {
    const len = edges[i] - edges[i - 1];
    pass(len >= 2, `shot ${i} (${edges[i - 1]}-${edges[i]} s) lasts ${len.toFixed(2)} s - under 2 s it cannot be read`);
    pass(len <= 10, `shot ${i} (${edges[i - 1]}-${edges[i]} s) lasts ${len.toFixed(2)} s - over 10 s on one rung, climb the ladder`);
  }
  let spoken = null;
  if (P.voice) {
    try { spoken = JSON.parse(fs.readFileSync(path.join(ROOT, P.voice), "utf8")).map((w) => [w.start, w.end]); }
    catch { fails.push(`the voice's word file ${P.voice} could not be read`); }
  }
  for (const c of cuts) {
    if (spoken) pass(!spoken.some(([a, b]) => c > a + 0.02 && c < b - 0.02), `the cut at ${c} s falls inside a spoken word - move it into a pause`);
    else pass(!P.lines.some((L) => L.words.some((t) => Math.abs(t - c) < 0.12)), `the cut at ${c} s lands on a caption word - move it off by 0.12 s or more`);
  }
  if (!P.voice) notes.push("no voice in the plan: cuts are checked against the caption words instead");
  console.log(`plan: ${P.lines.length} lines, ${cuts.length} cuts, ${seconds} s`);
  for (const n of notes) console.log("  note  " + n);
  for (const f of fails) console.log("  FAIL  " + f);
  console.log(fails.length ? `plan: FAIL (${fails.length})` : "plan: PASS");
  if (fails.length) process.exitCode = 1;
}

/** a browser session on the reel page */
function loadPlaywright() {
  try { return createRequire(path.join(ROOT, "package.json"))("playwright"); }
  catch { die("Playwright is not installed here - run `npm run setup` in the reel folder"); }
}
/* STUDIO_GPU_ARGS (space separated) replaces these on a cloud box whose GPU needs other flags */
const GPU_ARGS = process.env.STUDIO_GPU_ARGS ? process.env.STUDIO_GPU_ARGS.split(" ") : ["--use-angle=default", "--use-gl=angle", "--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--enable-unsafe-swiftshader"];
async function launchBrowser() {
  const { chromium } = loadPlaywright();
  const tries = opts.browser === "chrome" ? [{ channel: "chrome" }] : [{}, { channel: "chrome" }];
  for (const t of tries) {
    try { return await chromium.launch({ ...t, args: GPU_ARGS }); } catch (e) { if (t === tries[tries.length - 1]) die("no browser - `npx playwright install chromium`, or install Google Chrome (" + e.message.split("\n")[0] + ")"); }
  }
}
class Session {
  constructor(browser, base, samples) { this.browser = browser; this.base = base; this.samples = samples; this.faults = []; this.missing = []; }
  async open() {
    const p = (this.page = await this.browser.newPage());
    p.on("pageerror", (e) => this.faults.push(String(e.message || e)));
    p.on("console", (m) => { if (m.type() === "error" && !m.text().includes("Failed to load resource")) this.faults.push(m.text()); });
    p.on("response", (r) => { if (r.status() >= 400) this.missing.push(r.status() + " " + r.url().replace(this.base, "")); });
    await p.goto(`${this.base}${PAGE}?samples=${this.samples}`, { waitUntil: "load" });
    this.info = await p.evaluate(async () => {
      const root = document.querySelector("[data-seconds]");
      if (!root) return { fault: "no element carries data-seconds" };
      await Promise.allSettled(Array.from(document.fonts, (face) => face.load()));
      await document.fonts.ready;
      /* returns a plain boolean: a GSAP timeline is a thenable, so returning it from an async function would wait for it to finish */
      const wait = async (ok, ms) => { const end = performance.now() + ms; while (!ok() && performance.now() < end) await new Promise((r) => setTimeout(r, 30)); return Boolean(ok()); };
      if (!(await wait(() => window.__captions || window.__fault, 8000))) return { fault: "window.__captions never appeared" };
      if (window.__draw && !(await wait(() => window.__built || window.__fault, 90000))) return { fault: "the scene never finished building (window.__built)" };
      if (window.__fault) return { fault: "build fault: " + window.__fault };
      const a = document.querySelector("audio[src]");
      return { w: +root.dataset.w, h: +root.dataset.h, seconds: +root.dataset.seconds, fps: +root.dataset.fps || 30,
        timeline: window.__captions.duration(), paused: window.__captions.paused(), audio: a && a.getAttribute("src"),
        fonts: Array.from(document.fonts, ({ family, status }) => ({ family: family.replaceAll('"', "").replaceAll("'", ""), status })) };
    });
    if (this.info.fault) die(this.info.fault);
    await p.setViewportSize({ width: this.info.w, height: this.info.h });
    await p.addStyleTag({ content: `html,body{margin:0;overflow:hidden;width:${this.info.w}px;height:${this.info.h}px}` });
    await p.evaluate(() => { for (const media of document.querySelectorAll("audio,video")) { media.muted = true; media.pause(); } });
    return this;
  }
  /* the HTML layer first (GSAP), then the 3D frame with all its samples */
  seek(t) { return this.page.evaluate(async (s) => { window.__captions.seek(s, false); if (window.__draw) await window.__draw(s); }, t); }
  shot(type = "png") { return this.page.screenshot({ type, animations: "disabled", caret: "hide", timeout: 180000 }); }   /* a heavy frame on a slow CPU can take a minute */
}

/** export: chunks of a few seconds, each its own mp4; finished chunks are kept and reused while the sources are unchanged */
async function exportReel() {
  const draft = !!opts.draft;                                     /* half size, one exposure, stamped DRAFT: to show before the final */
  const samples = num("samples", draft ? 1 : 8);
  const { srv, base } = await startServer();
  const browser = await launchBrowser();
  const lead = await new Session(browser, base, samples).open();
  const { seconds, w, h } = lead.info;
  const fps = num("fps", lead.info.fps), from = num("from", 0), to = Math.min(num("to", seconds), seconds), span = num("chunk", 2);
  const out = path.resolve(ROOT, opts.out || (draft ? "renders/draft.mp4" : "renders/reel.mp4"));
  /* a fingerprint of everything that can change a frame: when it changes, old chunks are not reused */
  const hash = crypto.createHash("sha1");
  for (const f of listSources()) hash.update(f).update(fs.readFileSync(path.join(ROOT, f)));
  hash.update(JSON.stringify({ samples, fps, w, h, crf: opts.crf || 16 }));
  const store = path.join(ROOT, "renders", ".chunks", hash.digest("hex").slice(0, 12));
  if (opts.fresh) fs.rmSync(store, { recursive: true, force: true });
  fs.mkdirSync(store, { recursive: true });
  const frame0 = Math.round(from * fps), frame1 = Math.round(to * fps), per = Math.max(1, Math.round(span * fps));
  const chunks = [];
  for (let f = frame0, i = 0; f < frame1; f += per, i++) chunks.push({ i, a: f, b: Math.min(frame1, f + per), file: path.join(store, `c${String(i).padStart(4, "0")}-${f}.mp4`) });
  const todo = chunks.filter((c) => !chunkIsWhole(c.file, c.b - c.a));
  console.log(`export: ${chunks.length} chunks of ${span} s, ${chunks.length - todo.length} reused, ${todo.length} to draw · ${w}x${h} ${fps} fps · ${samples} samples`);
  const started = Date.now(); let drawn = 0;
  const total = todo.reduce((s, c) => s + (c.b - c.a), 0);
  const tick = () => { const el = (Date.now() - started) / 1000, left = drawn ? (el / drawn) * (total - drawn) : 0; process.stdout.write(`\rframes ${drawn}/${total}  ${el.toFixed(0)} s elapsed  ~${left.toFixed(0)} s left   `); };
  const workers = [lead];
  for (let k = 1; k < Math.min(num("workers", 1), todo.length); k++) workers.push(await new Session(browser, base, samples).open());
  const queue = [...todo];
  await Promise.all(workers.map(async (s) => {
    for (let c = queue.shift(); c; c = queue.shift()) {
      const tmp = c.file + ".part";
      const enc = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(fps), "-i", "-", "-c:v", "libx264", "-preset", "slow",
        "-crf", String(opts.crf || 16), "-pix_fmt", "yuv420p", "-r", String(fps), "-f", "mp4", tmp], { stdio: ["pipe", "ignore", "inherit"] });
      enc.on("error", () => die("ffmpeg is not on the PATH"));
      const closed = new Promise((r) => enc.on("close", r));
      for (let f = c.a; f < c.b; f++) {
        await s.seek(f / fps);
        if (!enc.stdin.write(await s.shot())) await new Promise((r) => enc.stdin.once("drain", r));
        drawn++; if (drawn % 10 === 0) tick();
      }
      enc.stdin.end();
      if ((await closed) !== 0) die(`ffmpeg failed on chunk ${c.i}`);
      fs.renameSync(tmp, c.file);
    }
  }));
  tick(); process.stdout.write("\n");
  /* join the chunks without re-encoding, then lay the soundtrack under them */
  const list = path.join(store, "list.txt");
  fs.writeFileSync(list, chunks.map((c) => `file '${c.file.replace(/'/g, "'\\''")}'`).join("\n"));
  const audioOpt = opts.audio || lead.info.audio || "none";
  const audio = audioOpt === "none" ? null : path.resolve(ROOT, audioOpt);
  if (audio && !fs.existsSync(audio)) console.warn(`studio: ${audioOpt} not found - exporting without sound (run the mixer first)`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const join = ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list];
  if (audio && fs.existsSync(audio)) join.push("-ss", String(from), "-t", String(to - from), "-i", audio, "-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "192k", "-shortest");
  if (draft) {                                                    /* the draft is re-encoded small with its stamp; the final is joined untouched */
    const font = path.join(ROOT, "fonts", "Manrope-Variable.ttf").replace(/\\/g, "/").replace(/:/g, "\\:");
    const stamp = hasFilter("drawtext") ? `,drawtext=fontfile='${font}':text='DRAFT':fontsize=56:fontcolor=white@0.85:box=1:boxcolor=black@0.45:boxborderw=14:x=(w-text_w)/2:y=h*0.06` : "";
    if (!stamp) console.warn("studio: this ffmpeg has no drawtext filter - the draft is half size but not stamped");
    join.push("-vf", `scale=iw/2:-2${stamp}`, "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out);
  } else join.push("-c:v", "copy", "-movflags", "+faststart", out);
  if (spawnSync("ffmpeg", join, { stdio: "inherit" }).status !== 0) die("joining the chunks failed");
  const faults = [...new Set(workers.flatMap((s) => s.faults))];
  if (faults.length) console.warn("page faults while drawing:\n  " + faults.slice(0, 8).join("\n  "));
  console.log(`${rel(out)}  ${frame1 - frame0} frames  ${w}x${h}  ${fps} fps  ${audio && fs.existsSync(audio) ? "with sound" : "silent"}  ${((Date.now() - started) / 1000).toFixed(0)} s`);
  await browser.close(); srv.close();
}
function hasFilter(name) { return new RegExp(`\\s${name}\\s`).test(spawnSync("ffmpeg", ["-hide_banner", "-filters"], { encoding: "utf8" }).stdout || ""); }
function listSources() {
  const out = [];
  const walk = (d) => { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!["node_modules", "renders", "chk", ".git"].includes(e.name)) walk(p); }
    else if (/\.(html|js|mjs|json|ttf|otf|woff2?|png|jpe?g|webp|svg)$/i.test(e.name) && e.name !== "package-lock.json") out.push(p);
  } };
  walk("."); return out.sort();
}
function chunkIsWhole(file, frames) {
  if (!fs.existsSync(file)) return false;
  const r = spawnSync("ffprobe", ["-v", "error", "-count_packets", "-select_streams", "v:0", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", file], { encoding: "utf8" });
  return Number(r.stdout.trim()) === frames;
}

/** frame: full-size stills, optionally tiled into one sheet */
async function frame() {
  const { srv, base } = await startServer();
  const browser = await launchBrowser();
  const s = await new Session(browser, base, num("samples", 1)).open();
  const times = String(opts.at || "0").split(",").map(Number).filter((t) => t >= 0 && t <= s.info.seconds);
  const dir = path.resolve(ROOT, opts.out || "renders/frames");
  fs.mkdirSync(dir, { recursive: true });
  const files = [];
  for (const t of times) {
    await s.seek(Math.min(t, s.info.seconds - 1 / s.info.fps));
    const f = path.join(dir, `at-${t.toFixed(2)}s.png`);
    fs.writeFileSync(f, await s.shot()); files.push(f); console.log(rel(f));
  }
  if (opts.sheet && files.length > 1) {
    const sheet = path.join(dir, "sheet.jpg"), tw = s.info.h > s.info.w ? 360 : 640;
    const ins = files.flatMap((f) => ["-i", f]);
    const scale = files.map((_, i) => `[${i}]scale=${tw}:-2[s${i}]`).join(";");
    const r = spawnSync("ffmpeg", ["-v", "error", "-y", ...ins, "-filter_complex", `${scale};${files.map((_, i) => `[s${i}]`).join("")}hstack=inputs=${files.length}`, "-q:v", "3", sheet]);
    if (r.status === 0) console.log(rel(sheet));
  }
  if (s.faults.length) console.warn("page faults:\n  " + [...new Set(s.faults)].slice(0, 8).join("\n  "));
  await browser.close(); srv.close();
}

/** inspect: what a careful viewer would complain about, found by sampling the reel */
const ZONES = {   /* platform UI in a 1080x1920 frame: px from each edge where buttons, names and the caption sit */
  instagram: { top: 120, bottom: 340, left: 40, right: 130 }, tiktok: { top: 130, bottom: 380, left: 40, right: 150 },
  shorts: { top: 120, bottom: 300, left: 40, right: 130 }, none: { top: 0, bottom: 0, left: 0, right: 0 } };
async function inspect() {
  const { srv, base } = await startServer();
  const browser = await launchBrowser();
  const s = await new Session(browser, base, 1).open();
  const { w, h, seconds } = s.info;
  const zone = { ...(ZONES[opts.zone || (h > w ? "instagram" : "none")] || ZONES.none) };
  const scale = h > w ? w / 1080 : 1;
  for (const k in zone) zone[k] *= scale;
  const findings = new Map();
  const add = (kind, what, t) => { const key = kind + " " + what; if (!findings.has(key)) findings.set(key, { kind, what, at: [] }); findings.get(key).at.push(t); };
  const every = num("every", 0.1);
  for (let t = 0; t < seconds - 1e-6; t = Math.round((t + every) * 1000) / 1000) {
    await s.seek(t);
    const blocks = await s.page.evaluate(({ W, H, Z }) => {
      const gl = document.querySelector("canvas");
      /* read the 3D picture itself (the canvas keeps its drawing buffer) - the text never covers what we measure */
      let px = null;
      if (gl) { const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(gl, 0, 0, W, H); px = g; }
      const lum = (r, g2, b) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g2) + 0.0722 * f(b); };
      const seen = (el) => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const cs = getComputedStyle(e);
        if (e.dataset.lint === "skip" || cs.display === "none" || cs.visibility === "hidden") return 0; o *= +cs.opacity;
        if (/blur\((?!0)/.test(cs.filter)) return 0; } return o; };
      const blockOf = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).display !== "inline" && getComputedStyle(e).display !== "inline-block") return e; return el; };
      const name = (el) => (el.id ? "#" + el.id : el.tagName.toLowerCase() + "." + [...el.classList].join(".")) + ` "${el.textContent.trim().replace(/\s+/g, " ").slice(0, 30)}"`;
      const out = new Map();
      for (const el of document.body.querySelectorAll("*")) {
        if (el.closest("script,style,svg,title")) continue;
        if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
        if (seen(el) < 0.9) continue;
        const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
        const b = blockOf(el), key = name(b);
        const box = out.get(key) || { name: key, l: 1e9, t: 1e9, r: -1e9, b: -1e9, worst: 99 };
        box.l = Math.min(box.l, r.left); box.t = Math.min(box.t, r.top); box.r = Math.max(box.r, r.right); box.b = Math.max(box.b, r.bottom);
        if (px && r.right > 0 && r.bottom > 0 && r.left < W && r.top < H) {   /* contrast of this run of text against the picture behind it */
          const ink = (getComputedStyle(el).color.match(/[\d.]+/g) || []).map(Number);
          if (ink.length >= 3) {
            const x = Math.max(0, Math.floor(r.left)), y = Math.max(0, Math.floor(r.top)), ww = Math.min(W - x, Math.ceil(r.width)), hh = Math.min(H - y, Math.ceil(r.height));
            const d = px.getImageData(x, y, ww, hh).data, L = [];
            for (let i = 0; i < d.length; i += 16) L.push(lum(d[i], d[i + 1], d[i + 2]));
            L.sort((a, c) => a - c);
            const lt = lum(ink[0], ink[1], ink[2]), lb = lt > 0.5 ? L[Math.floor(L.length * 0.9)] : L[Math.floor(L.length * 0.1)] ?? 0;
            box.worst = Math.min(box.worst, (Math.max(lt, lb) + 0.05) / (Math.min(lt, lb) + 0.05));
          }
        }
        out.set(key, box);
      }
      return [...out.values()].map((b) => ({ ...b,
        past: b.l < -1 || b.t < -1 || b.r > W + 1 || b.b > H + 1,
        inZone: b.t < Z.top || b.b > H - Z.bottom || b.l < Z.left || b.r > W - Z.right }));
    }, { W: w, H: h, Z: zone });
    for (const b of blocks) {
      if (b.past) add("edge", `${b.name} runs past the frame`, t);
      else if (b.inZone) add("zone", `${b.name} sits inside the platform UI zone`, t);
      if (b.worst < 3) add("contrast", `${b.name} under 3:1 against the picture (${b.worst.toFixed(1)}:1)`, t);
    }
    for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) {
      const a = blocks[i], c = blocks[j];
      const ox = Math.min(a.r, c.r) - Math.max(a.l, c.l), oy = Math.min(a.b, c.b) - Math.max(a.t, c.t);
      if (ox > 4 && oy > 4) add("overlap", `${a.name} covers ${c.name}`, t);
    }
  }
  const hard = [];
  for (const f of s.info.fonts) { if (f.status !== "loaded") hard.push(`font "${f.family}" did not load`); if (/^(sans|serif|mono|sans-serif|monospace|system-ui)$/i.test(f.family)) hard.push(`font-face named "${f.family}" - give it its real family name`); }
  if (!s.info.paused) hard.push("the caption timeline is playing - create it with { paused: true }");
  if (Math.abs(s.info.timeline - seconds) > 0.02) hard.push(`the caption timeline is ${s.info.timeline.toFixed(2)} s, data-seconds is ${seconds}`);
  if (!s.info.audio) console.log("  note   no <audio> element - exports will be silent");
  else if (!fs.existsSync(path.resolve(ROOT, s.info.audio))) console.log(`  note   ${s.info.audio} missing - run the mixer`);
  for (const m of new Set(s.missing)) hard.push("not loaded: " + m);
  for (const e of new Set(s.faults)) hard.push("page fault: " + e);
  /* a finding only counts when it lasts: a word crossing an edge for one sample is motion */
  const spans = (ts) => ts.reduce((acc, t) => { const last = acc[acc.length - 1]; if (last && t - last[1] <= every * 1.5) last[1] = t; else acc.push([t, t]); return acc; }, []);
  console.log(`inspect: ${w}x${h}, ${seconds} s, every ${every} s, UI zone ${opts.zone || (h > w ? "instagram" : "none")}`);
  for (const m of hard) console.log("  FAULT  " + m);
  let looks = 0;
  for (const f of findings.values()) {
    const long = spans(f.at).filter(([a, b]) => b - a >= 0.25);
    if (!long.length) continue;
    looks++;
    console.log(`  ${f.kind.padEnd(8)} ${f.what}  at ${long.map(([a, b]) => `${a.toFixed(1)}-${b.toFixed(1)} s`).join(", ")}`);
  }
  console.log(hard.length ? `inspect: ${hard.length} fault(s)` : looks ? `inspect: no faults, ${looks} thing(s) to look at on the frames` : "inspect: clean");
  if (hard.length) process.exitCode = 1;
  await browser.close(); srv.close();
}

/** watch: a player around the reel; reads window.__marks for markers on the timeline */
async function watch() {
  const html = fs.readFileSync(path.join(ROOT, PAGE), "utf8");
  const size = Object.fromEntries(Array.from(html.matchAll(/\bdata-([wh])="(\d+)"/g), ([, side, px]) => [side, Number(px)]));
  const W = size.w || 1080, H = size.h || 1920;
  const { base } = await startServer({ "/": (q, r) => { r.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); r.end(playerPage(W, H)); } });
  console.log(`watch: ${base}   space play · ←/→ one frame · shift+←/→ one second · M next marker · L loop · Ctrl+C to stop`);
  if (!opts["no-open"]) {
    const cmd = process.platform === "darwin" ? ["open", [base]] : process.platform === "win32" ? ["cmd", ["/c", "start", "", base]] : ["xdg-open", [base]];
    spawn(cmd[0], cmd[1], { stdio: "ignore", detached: true }).on("error", () => {}).unref();
  }
}
function playerPage(W, H) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>studio · watch</title><style>
:root{--bg:#101012;--ink:#e8e6e3;--dim:#8a8890;--acc:#f0b34a}
*{box-sizing:border-box} html,body{margin:0;height:100%;background:var(--bg);color:var(--ink);font:13px/1.4 system-ui,sans-serif}
#stage{position:absolute;inset:0 0 72px 0;display:grid;place-items:center;overflow:hidden}
#fit{width:${W}px;height:${H}px;transform-origin:center} #fit iframe{width:${W}px;height:${H}px;border:0;background:#000;display:block}
#deck{position:absolute;left:0;right:0;bottom:0;height:72px;padding:10px 16px;background:#18181b;display:grid;grid-template-columns:auto 1fr auto;gap:14px;align-items:center}
#go{width:44px;height:44px;border-radius:50%;border:0;background:var(--acc);color:#111;font-size:16px;cursor:pointer}
#track{position:relative;height:36px;cursor:pointer} #rail{position:absolute;left:0;right:0;top:16px;height:4px;background:#333;border-radius:2px}
#fill{position:absolute;left:0;top:16px;height:4px;background:var(--acc);border-radius:2px;width:0}
.mk{position:absolute;top:8px;width:2px;height:20px;background:var(--dim)} .mk span{position:absolute;top:-2px;left:4px;font-size:10px;color:var(--dim);white-space:nowrap}
#clock{font-variant-numeric:tabular-nums;color:var(--dim);min-width:190px;text-align:right}
</style></head><body><div id="stage"><div id="fit"><iframe id="reel" src="${PAGE}?samples=1"></iframe></div></div>
<div id="deck"><button id="go">▶</button><div id="track"><div id="rail"></div><div id="fill"></div></div><div id="clock">loading…</div></div>
<script>
const $=(id)=>document.getElementById(id), fr=$("reel"), track=$("track");
const P={tl:null,draw:null,len:1,fps:30,t:0,on:false,loop:false,au:null,t0:0,w0:0,marks:[]};
const fit=()=>{const k=Math.min(innerWidth/${W},(innerHeight-72)/${H});$("fit").style.transform="scale("+k+")"};addEventListener("resize",fit);fit();
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
fr.onload=async()=>{const w=fr.contentWindow,d=fr.contentDocument,root=d.querySelector("[data-seconds]");
  if(!root){$("clock").textContent="no data-seconds on the page";return}
  P.len=+root.dataset.seconds;P.fps=+root.dataset.fps||30;
  for(let i=0;i<600&&!(w.__captions&&(!w.__draw||w.__built))&&!w.__fault;i++)await sleep(30);
  if(w.__fault){$("clock").textContent=w.__fault;return}
  P.tl=w.__captions;P.draw=w.__draw||null;P.marks=w.__marks||[];
  for(const m of P.marks){const e=document.createElement("div");e.className="mk";e.style.left=(m.t/P.len*100)+"%";e.innerHTML="<span>"+(m.label||"")+"</span>";track.appendChild(e)}
  const a=d.querySelector("audio[src]");if(a){a.muted=true;a.pause();P.au=new Audio(a.getAttribute("src"))}
  show(0)};
function show(x){P.t=Math.max(0,Math.min(P.len,x));if(P.tl)P.tl.seek(P.t,false);if(P.draw)P.draw(P.t);
  $("fill").style.width=(P.t/P.len*100)+"%";$("clock").textContent=P.t.toFixed(2)+" / "+P.len.toFixed(2)+" s · frame "+Math.round(P.t*P.fps)+(P.loop?" · loop":"")}
function play(){if(!P.tl)return;if(P.t>=P.len-1e-3)show(0);P.on=true;$("go").textContent="❚❚";P.t0=P.t;P.w0=performance.now();if(P.au){P.au.currentTime=P.t;P.au.play().catch(()=>{})}requestAnimationFrame(run)}
function stop(){P.on=false;$("go").textContent="▶";if(P.au)P.au.pause()}
function run(){if(!P.on)return;const x=P.au&&!P.au.paused?P.au.currentTime:P.t0+(performance.now()-P.w0)/1000;
  if(x>=P.len){if(P.loop){show(0);play();return}show(P.len);stop();return}show(x);requestAnimationFrame(run)}
$("go").onclick=()=>P.on?stop():play();
track.onpointerdown=(e)=>{stop();const r=track.getBoundingClientRect();show((e.clientX-r.left)/r.width*P.len)};
addEventListener("keydown",(e)=>{const f=1/P.fps;
  if(e.code==="Space"){e.preventDefault();P.on?stop():play()}
  else if(e.key==="ArrowRight"){stop();show(P.t+(e.shiftKey?1:f))} else if(e.key==="ArrowLeft"){stop();show(P.t-(e.shiftKey?1:f))}
  else if(e.key==="m"||e.key==="M"){const n=P.marks.find(m=>m.t>P.t+1e-3);if(n){stop();show(n.t)}}
  else if(e.key==="l"||e.key==="L"){P.loop=!P.loop;show(P.t)}});
</script></body></html>`;
}

await VERBS[verb]();
