/* =========================================================================
 * NR resource grid explorer (theory page, #grid-explorer). Drawing only: an
 * example schedule, not the output of the simulator.
 *
 * FDD, 15 kHz SCS, 25 PRB (5 MHz), 30 ms = 30 slots from an odd frame.
 *   SSB    20 PRB x 4 symbols, 20 ms period, candidate 0 of case A (symbol 2)
 *   PRACH  format 0, 6 PRB x 1 ms, TS 38.211 Table 6.3.3.2-2 index 14:
 *          odd frames, subframe 7
 *   PUSCH  DMRS on symbols 2 and 11, as in js/phy/pusch.js
 * ========================================================================= */

const NS = "http://www.w3.org/2000/svg";
const N_SLOT = 30, N_SYM = 14, N_PRB = 25;
const SSB_SLOTS = [0, 20], SSB_PRB = 2, SSB_SYM = 2;
const PRACH_SLOTS = [7, 27], PRACH_PRB = 3;
const DMRS_SYMS = [2, 11];
const CP_MS = 3168 / 30720, SEQ_MS = 0.8;      // format 0, in ms

const INK = "#1c2b4a", MUTED = "#5b6472", RULE = "#9aa3b2";
const COL = {
  pss: "#2e7d32", sss: "#7b4fa3", pbch: "#b9d8bb",
  prach: "#b7c8ec", cp: "#7f97cc", pusch: "#f3e3c0", dmrs: "#2c3e63", pucch: "#e9a77c",
};

/* A block: link, first PRB, PRBs, start and length in symbols, kind, groups. */
function blocksOf(slot) {
  const out = [];
  const add = (link, prb, n, t, len, kind, ...groups) =>
    out.push({ link, prb, n, t, len, kind, groups });
  if (SSB_SLOTS.includes(slot)) {
    // PSS and SSS: 127 subcarriers from 56; PBCH: 240, and 48 on each side of SSS
    const s = SSB_SYM, p = SSB_PRB;
    add("dl", p + 56 / 12, 127 / 12, s, 1, "pss", "ssb");
    add("dl", p, 20, s + 1, 1, "pbch", "ssb");
    add("dl", p, 4, s + 2, 1, "pbch", "ssb");
    add("dl", p + 56 / 12, 127 / 12, s + 2, 1, "sss", "ssb");
    add("dl", p + 16, 4, s + 2, 1, "pbch", "ssb");
    add("dl", p, 20, s + 3, 1, "pbch", "ssb");
  }
  add("ul", 0, 1, 0, N_SYM, "pucch", "pucch");
  add("ul", N_PRB - 1, 1, 0, N_SYM, "pucch", "pucch");
  const ro = PRACH_SLOTS.indexOf(slot);
  const pusch = (prb, n) => {
    add("ul", prb, n, 0, N_SYM, "pusch", "pusch");
    for (const s of DMRS_SYMS) add("ul", prb, n, s, 1, "dmrs", "dmrs", "pusch");
  };
  if (ro >= 0) {
    add("ul", PRACH_PRB, 6, 0, CP_MS * N_SYM, "cp", `ro${ro + 1}`);
    add("ul", PRACH_PRB, 6, CP_MS * N_SYM, SEQ_MS * N_SYM, "prach", `ro${ro + 1}`);
  } else if (slot % 2 === 0) pusch(PRACH_PRB, 6);          // UE2
  if (slot % 3 !== 2) pusch(11, 12);                       // UE1
  return out;
}

const VIEWS = [
  { id: "all", label: "All" },
  { id: "ssb", label: "SSB", slot: 0,
    note: "SSB: PSS, SSS and PBCH, 20 PRB × 4 symbols, sent again after 20 ms." },
  { id: "ro1", label: "PRACH 1", slot: 7,
    note: "First PRACH occasion: 6 PRB for the whole of slot 7, one CP and one 800 µs symbol." },
  { id: "ro2", label: "PRACH 2", slot: 27,
    note: "Second PRACH occasion: slot 27, 20 ms (two frames) after the first." },
  { id: "pusch", label: "PUSCH", slot: 4,
    note: "PUSCH: UE₁ on 12 PRB, UE₂ on the 6 PRB that PRACH uses in slots 7 and 27." },
  { id: "dmrs", label: "DMRS", slot: 4,
    note: "PUSCH DMRS: symbols 2 and 11, every second subcarrier." },
  { id: "pucch", label: "PUCCH", slot: 4,
    note: "PUCCH: one PRB at each band edge, drawn without frequency hopping." },
];

function el(name, attrs, parent, text) {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

const label = (svg, x, y, text, attrs = {}) =>
  el("text", { x, y, "font-size": 11, fill: MUTED, ...attrs }, svg, text);

function newSvg(host, height, title) {
  const svg = el("svg", { viewBox: `0 0 900 ${height}`, role: "img", "aria-label": title,
    "font-family": "IBM Plex Sans, sans-serif" });
  host.replaceChildren(svg);
  return svg;
}

/* Draw the blocks of one slot; x0 = left edge, sw = symbol width. */
function drawBlocks(svg, slot, link, x0, sw, yTop, rowH, view) {
  for (const b of blocksOf(slot)) {
    if (b.link !== link) continue;
    const on = view === "all" || b.groups.includes(view);
    el("rect", {
      x: x0 + b.t * sw, y: yTop + (N_PRB - b.prb - b.n) * rowH,
      width: b.len * sw, height: b.n * rowH,
      fill: COL[b.kind], opacity: on ? 1 : 0.15, "data-kind": b.kind,
    }, svg);
  }
}

function drawOverview(host, state, pick) {
  const X = 84, W = 780, SW = W / N_SLOT, RH = 5, H = N_PRB * RH;
  const svg = newSvg(host, 372, "30 ms of the NR downlink and uplink grids, 30 slots by 25 PRB each");
  const panels = [["dl", 44, "Downlink"], ["ul", 202, "Uplink"]];
  label(svg, X, 18, "30 ms — three frames, 30 slots, 25 PRB", { "font-size": 12.5, "font-weight": 700, fill: INK });
  for (const [link, y, name] of panels) {
    el("rect", { x: X, y, width: W, height: H, fill: "#fff" }, svg);
    for (let s = 0; s < N_SLOT; s++) drawBlocks(svg, s, link, X + s * SW, SW / N_SYM, y, RH, state.view);
    for (let s = 0; s <= N_SLOT; s++)
      el("line", { x1: X + s * SW, x2: X + s * SW, y1: y, y2: y + H,
        stroke: s % 10 ? "#e2e1da" : RULE, "stroke-width": s % 10 ? 0.7 : 1.3 }, svg);
    el("rect", { x: X, y, width: W, height: H, fill: "none", stroke: RULE }, svg);
    label(svg, X - 10, y + H / 2, name, { "text-anchor": "end", "font-weight": 600, fill: INK });
    label(svg, X - 10, y + H / 2 + 14, "25 PRB", { "text-anchor": "end", "font-size": 10 });
  }
  for (let f = 0; f < 3; f++)
    label(svg, X + (f * 10 + 5) * SW, 38, `frame n${f ? "+" + f : " (odd)"}`, { "text-anchor": "middle" });
  SSB_SLOTS.forEach((s) => label(svg, X + s * SW + 2, 184, "SSB", { "font-weight": 600, fill: COL.pss }));
  PRACH_SLOTS.forEach((s, i) => label(svg, X + (s + 0.5) * SW, 196, `PRACH ${i + 1}`,
    { "text-anchor": "middle", "font-weight": 600, fill: INK }));
  for (let t = 0; t <= 30; t += 5)
    label(svg, X + t * SW, 344, t === 30 ? "30 ms" : t, { "text-anchor": "middle" });
  for (const [, y] of panels)
    el("rect", { x: X + state.slot * SW, y: y - 2, width: SW, height: H + 4, fill: "none",
      stroke: "#c05717", "stroke-width": 2, class: "rg-cursor" }, svg);
  label(svg, X, 363, "Orange frame = the slot drawn below. Click a slot to select it.");
  const hit = el("rect", { x: X, y: 44, width: W, height: 283, fill: "transparent", style: "cursor:pointer" }, svg);
  hit.addEventListener("click", (e) => {
    const r = hit.getBoundingClientRect();
    pick(Math.min(N_SLOT - 1, Math.max(0, Math.floor((e.clientX - r.left) / r.width * N_SLOT))));
  });
}

function drawSlot(host, state) {
  const W = 364, SW = W / N_SYM, RH = 10, Y = 48, H = N_PRB * RH;
  const svg = newSvg(host, 350, `Slot ${state.slot}: downlink and uplink, 14 symbols by 25 PRB`);
  label(svg, 84, 18, `Slot ${state.slot} — ${state.slot} to ${state.slot + 1} ms`,
    { "font-size": 12.5, "font-weight": 700, fill: INK });
  for (const [link, x, name] of [["dl", 84, "Downlink"], ["ul", 500, "Uplink"]]) {
    label(svg, x, 40, name, { "font-weight": 600, fill: INK });
    el("rect", { x, y: Y, width: W, height: H, fill: "#fff" }, svg);
    for (let s = 1; s < N_SYM; s++)
      el("line", { x1: x + s * SW, x2: x + s * SW, y1: Y, y2: Y + H, stroke: "#eceae3" }, svg);
    for (let p = 1; p < N_PRB; p++)
      el("line", { x1: x, x2: x + W, y1: Y + p * RH, y2: Y + p * RH, stroke: "#eceae3", "stroke-width": 0.7 }, svg);
    drawBlocks(svg, state.slot, link, x, SW, Y, RH, state.view);
    el("rect", { x, y: Y, width: W, height: H, fill: "none", stroke: RULE }, svg);
    for (let s = 0; s < N_SYM; s++)
      label(svg, x + (s + 0.5) * SW, Y + H + 14, s, { "text-anchor": "middle", "font-size": 10 });
    label(svg, x + W / 2, Y + H + 30, "OFDM symbol (15 kHz)", { "text-anchor": "middle" });
    for (const p of [0, 12, 24])
      label(svg, x - 6, Y + (N_PRB - p) * RH - 1, p, { "text-anchor": "end", "font-size": 10 });
  }
  label(svg, 24, Y + H / 2, "PRB", {});
  if (SSB_SLOTS.includes(state.slot)) {
    const mid = (i) => 84 + (SSB_SYM + i + 0.5) * SW;
    const y = Y + (N_PRB - SSB_PRB - 10) * RH;
    [["PSS", 0, "#fff"], ["PBCH", 1, INK], ["SSS", 2, "#fff"], ["PBCH", 3, INK]].forEach(([t, i, c]) =>
      label(svg, mid(i), y, t, { "text-anchor": "middle", "font-weight": 600, fill: c,
        transform: `rotate(-90 ${mid(i)} ${y}) translate(0 4)` }));
  } else {
    label(svg, 84 + W / 2, Y + H / 2, "no SSB in this slot", { "text-anchor": "middle" });
  }
  if (PRACH_SLOTS.includes(state.slot)) {
    const y = Y + (N_PRB - PRACH_PRB - 3) * RH + 4, c = { "text-anchor": "middle", "font-weight": 600, fill: INK };
    label(svg, 500 + CP_MS * W / 2, y, "CP", c);
    label(svg, 500 + (CP_MS + SEQ_MS / 2) * W, y, "PRACH: one 800 µs symbol, not 14", c);
  }
}

const CSS = `
#grid-explorer .rg-ctl { display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin:0 0 12px; }
#grid-explorer .rg-ctl button { font:inherit; font-size:13px; padding:5px 12px; cursor:pointer;
  color:var(--navy); background:var(--paper-alt); border:1px solid var(--rule); border-radius:7px; }
#grid-explorer .rg-ctl button[aria-pressed=true] { color:#fff; background:var(--navy-soft); border-color:var(--navy-soft); }
#grid-explorer .rg-ctl label { font-size:13px; color:var(--muted); }
#grid-explorer .rg-ctl input { flex:1 1 200px; min-width:0; accent-color:var(--navy-soft); }
#grid-explorer .rg-ctl output { font-size:13px; min-width:56px; font-variant-numeric:tabular-nums; }
#grid-explorer .rg-note { font-size:13.5px; color:var(--muted); min-height:3.2em; margin:0 0 8px; }
#grid-explorer .rg-key { display:flex; flex-wrap:wrap; gap:4px 16px; margin:10px 0 16px; font-size:12.5px; color:var(--muted); }
#grid-explorer .rg-key i { display:inline-block; width:12px; height:12px; margin-right:5px; vertical-align:-1px; border:1px solid var(--rule); }
#grid-explorer .diagram-card + .diagram-card { margin-top:12px; }`;

function init(root) {
  const $ = (q) => root.querySelector(q);
  const state = { view: "all", slot: 0 };
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: CSS }));
  const slider = $("#rg-slot"), buttons = $("#rg-views"), note = $(".rg-note");

  const draw = () => {
    drawOverview($("#rg-overview"), state, (slot) => { state.slot = slot; draw(); });
    drawSlot($("#rg-detail"), state);
    slider.value = state.slot;
    $("output").textContent = `slot ${state.slot}`;
    for (const b of buttons.children) b.setAttribute("aria-pressed", b.dataset.view === state.view);
    note.textContent = VIEWS.find((v) => v.id === state.view).note
      ?? "Choose a channel to highlight it and jump to a slot that contains it.";
  };
  for (const v of VIEWS) {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: v.label });
    b.dataset.view = v.id;
    b.addEventListener("click", () => {
      state.view = v.id;
      if (v.slot !== undefined) state.slot = v.slot;
      draw();
    });
    buttons.appendChild(b);
  }
  slider.addEventListener("input", () => { state.slot = +slider.value; draw(); });
  $(".rg-key").innerHTML = [["pss", "PSS"], ["sss", "SSS"], ["pbch", "PBCH"], ["cp", "PRACH CP"],
    ["prach", "PRACH symbol"], ["pusch", "PUSCH data"], ["dmrs", "PUSCH DMRS"], ["pucch", "PUCCH"]]
    .map(([k, t]) => `<span><i style="background:${COL[k]}"></i>${t}</span>`).join("");
  draw();
}

const root = document.getElementById("grid-explorer");
if (root) init(root);
