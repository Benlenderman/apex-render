/* captions.js - turns the caption plan into one paused GSAP timeline (window.__captions) that studio.mjs seeks frame by frame.

   The plan is plain JSON in the page (<script type="application/json" id="caption-plan">), so a retiming is an edit of numbers:
   {
     "seconds": 18,                       the reel's length - the timeline is closed there
     "lead": 0.08,                        a word lands this long before its time (its pop, or its spoken onset)
     "lines": [
       { "el": "#r1", "style": "ribbon", "words": [0.5, 0.66, 0.82], "leave": 2.75 },
       { "el": "#c1", "style": "big",    "words": [1.0, 1.2],         "leave": 3.1 },
       { "el": "#p1", "style": "poster", "words": [4.0, 4.3, 4.6],    "leave": 6.0 },
       { "el": "#ask-below", "style": "pin", "words": [16.95, 17.07, 17.2] }
     ]
   }
   Each element holds its words as <span class="w">; a keyword is <span class="w k">. Styles:
     ribbon  the word arrives bright and bold, steps back to dim when the next one arrives; a keyword keeps its box (the --box variable)
     big     the word rises out of a blur and stays bright
     poster  each word slides in from the side it is nearer to, condensed caps, the keyword in the accent colour (CSS)
     pin     like big, smaller rise - for the ask's lines, which are moved by scene/reel.js, never by this timeline
   Every line leaves as one: a short lift and blur, 0.2 s. */
export function buildCaptions(gsap, plan) {
  const tl = gsap.timeline({ paused: true });
  const lead = plan.lead ?? 0.08;
  const css = getComputedStyle(document.documentElement);
  const bright = css.getPropertyValue("--cap").trim() || "#fff", dim = css.getPropertyValue("--capDim").trim() || "rgba(255,255,255,0.42)";
  const enter = {
    ribbon: (el) => tl.fromTo(el, { opacity: 0, y: 14, filter: "blur(8px)", color: bright, fontWeight: 700 }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.32, ease: "power3.out" }, el._at),
    big: (el) => tl.fromTo(el, { opacity: 0, y: 24, filter: "blur(12px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.45, ease: "power4.out" }, el._at),
    poster: (el) => { const fromLeft = el.getBoundingClientRect().left < innerWidth / 2;
      tl.fromTo(el, { opacity: 0, x: fromLeft ? -60 : 60, filter: "blur(6px)" }, { opacity: 1, x: 0, filter: "blur(0px)", duration: 0.38, ease: "expo.out" }, el._at); },
    pin: (el) => tl.fromTo(el, { opacity: 0, y: 16, filter: "blur(10px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.4, ease: "power4.out" }, el._at),
  };
  for (const line of plan.lines) {
    const host = document.querySelector(line.el);
    if (!host) throw new Error(`caption plan: no element ${line.el}`);
    const words = [...host.querySelectorAll(".w")];
    if (words.length !== line.words.length) throw new Error(`caption plan: ${line.el} has ${words.length} words but ${line.words.length} times`);
    words.forEach((el, i) => {
      el._at = line.words[i] - lead;
      (enter[line.style] || enter.big)(el);
      if (line.style === "ribbon") {
        if (el.classList.contains("k")) tl.to(el, { "--box": 1, duration: 0.2 }, el._at + 0.1);
        const next = line.words[i + 1];
        if (next !== undefined) tl.to(el, { color: dim, fontWeight: el.classList.contains("k") ? 700 : 400, duration: 0.25, ease: "power2.out" }, next - lead);
      }
    });
    if (line.leave !== undefined) tl.to(words, { opacity: 0, y: -10, filter: "blur(6px)", duration: 0.2, ease: "power2.in" }, line.leave);
  }
  tl.set({}, {}, plan.seconds);
  return tl;
}

/* boot: wait for the fonts (word widths depend on them), then build from the page's plan */
export async function startCaptions() {
  await document.fonts.ready;
  const plan = JSON.parse(document.getElementById("caption-plan").textContent);
  try { window.__captions = buildCaptions(window.gsap, plan); }
  catch (e) { window.__fault = String(e.message || e); throw e; }
}
