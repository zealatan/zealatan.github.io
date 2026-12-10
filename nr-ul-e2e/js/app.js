/* =========================================================================
 * NTN NR UL E2E — controller.  Two modes over the same NTN channel:
 *   PRACH: ZC preamble TX -> channel -> gNB correlation detector
 *   PUSCH: DFT-s-OFDM slot -> channel -> DMRS CE + EQ -> BER/EVM
 * Every panel reads from the single latest end-to-end run.
 * ========================================================================= */
import { cplx, fftRadix2 } from "./phy/dsp.js";
import { PRACH, NCS_CHOICES, preambleMap, prachModulate, zcSequence } from "./phy/prach.js";
import { PUSCH, MODS, puschTransmit } from "./phy/pusch.js";
import { NTN_PROFILES, ntnChannel } from "./channel/ntn.js";
import { detect, pdpForRoot, prachBins, noiseFloor } from "./receiver/prach_rx.js";
import { puschReceive } from "./receiver/pusch_rx.js";
import * as P from "./visualization/plots.js";

const $ = (id) => document.getElementById(id);

/* demo root list (public example values; receiver searches all of them) */
const ROOTS = [129, 710, 140, 699, 120, 719, 210, 629];

const S = {
  mode: "prach",
  pre: 23, ncs: 46, gammaDb: 12, epsRepro: 0.3,
  mod: "16QAM", nRb: 8, precode: true, eq: "mmse",
  profile: "NTN-TDL-C", dsNs: 100, delayUs: 30, cfoHz: 400, snrDb: -6,
  seed: 1, live: true,
  viewConst: "zc", viewTime: "tx", viewOut: "pdp",
};
let last = null;
let sweep = { xs: [], a: [], b: [], running: false, key: null, mode: null };
let worker = null;

/* ------------------------------------------------------------- engine */
function zoneUs() { return S.ncs * 800 / 839; }

function runPrach() {
  const map = preambleMap(S.pre, ROOTS, S.ncs);
  const tx = prachModulate(map.u, map.v, S.ncs);
  const effDelay = Math.min(S.delayUs, 0.9 * zoneUs());   // zone-width physics
  S.effDelayUs = effDelay;
  const ch = ntnChannel(tx.iq, {
    profile: S.profile, dsNs: S.dsNs, fs: PRACH.fs,
    delaySec: effDelay * 1e-6, cfoHz: S.cfoHz, pad: 300,
    nfft: PRACH.nfft, nact: PRACH.L, snrDb: S.snrDb, seed: S.seed,
  });
  const det = detect(ch.y, ROOTS, S.ncs, S.gammaDb);
  last = { kind: "prach", map, tx, ch, det };
}

function runPusch() {
  const tx = puschTransmit({ nRb: S.nRb, mod: S.mod, seed: S.seed, precode: S.precode });
  const ch = ntnChannel(tx.iq, {
    profile: S.profile, dsNs: S.dsNs, fs: PUSCH.fs,
    delaySec: Math.min(S.delayUs, 4) * 1e-6, cfoHz: Math.min(Math.abs(S.cfoHz), 900) * Math.sign(S.cfoHz || 1),
    pad: 80, nfft: PUSCH.nfft, nact: tx.mSc, snrDb: S.snrDb, seed: S.seed,
  });
  const rx = puschReceive(ch.y, tx, { eq: S.eq, noiseVarBin: Math.pow(10, -S.snrDb / 10) });
  last = { kind: "pusch", tx, ch, rx };
}

function runOnce() {
  try { S.mode === "prach" ? runPrach() : runPusch(); }
  catch (e) { last = { kind: "err", err: String(e.message || e) }; }
  render();
}

/* ------------------------------------------------------------- plots */
function drawPdp() {
  const { det, map, ch } = last;
  const cv = $("cvOut");
  const mine = det.pdps.find((p) => p.u === map.u) ?? det.pdps[0];
  const n = mine.pdp.length;
  const db = new Array(n);
  for (let i = 0; i < n; i++) db[i] = 10 * Math.log10(mine.pdp[i] / mine.floor + 1e-9);
  const xs = Array.from({ length: n }, (_, i) => +(i / PRACH.fs * 1e6).toFixed(1));
  const thr = new Array(n).fill(S.gammaDb);
  P.lineChart(cv, xs, [
    { ys: db, col: "#58a6ff", label: `PDP root u=${map.u} (dB over noise floor)`, width: 1.1 },
    { ys: thr, col: "#f0883e", label: `γ = ${S.gammaDb} dB`, dash: true, width: 1.2 },
  ], { title: `gNB correlator PDP — zones of ${(det.zoneLen / PRACH.fs * 1e6).toFixed(1)} µs (N_CS=${S.ncs})`,
       xLabel: "lag (µs) — zone v → preamble, offset → TA" });
  // zone boundaries + truth marker (overdrawn on the same canvas)
  const x = cv.getContext("2d");
  const W = cv.width, H = cv.height, padL = 46, padR = 10;
  const X = (i) => padL + (W - padL - padR) * i / (n - 1);
  x.strokeStyle = "#30363d";
  for (let v = 0; v * det.zoneLen < n; v++) {
    const px = X(v * det.zoneLen);
    x.setLineDash([2, 5]); x.beginPath(); x.moveTo(px, 26); x.lineTo(px, H - 28); x.stroke();
  }
  x.setLineDash([]);
  const truth = (((PRACH.nfft - map.v * det.zoneLen) % n) + S.effDelayUs * 1e-6 * PRACH.fs) % n;
  x.strokeStyle = "#3fb950"; x.beginPath(); x.moveTo(X(truth), 26); x.lineTo(X(truth), H - 28); x.stroke();
  x.fillStyle = "#3fb950"; x.font = "10px sans-serif"; x.textAlign = "left";
  x.fillText("truth", Math.min(X(truth) + 3, W - 40), 36);
  if (det.best) {
    x.strokeStyle = "#f85149"; x.setLineDash([5, 4]); x.beginPath();
    x.moveTo(X(det.best.lag), 26); x.lineTo(X(det.best.lag), H - 28); x.stroke(); x.setLineDash([]);
    x.fillStyle = "#f85149"; x.fillText("detected", Math.min(X(det.best.lag) + 3, W - 55), 48);
  }
}

function drawRepro() {
  /* reference reproduction: noise-free, channel-free PDP with fractional CFO
   * eps -> side peaks at b*d lags, d from eq. (45), arXiv:2512.03096 */
  const { map } = last;
  const cv = $("cvOut");
  const tx = prachModulate(map.u, 0, S.ncs);
  const y = cplx(tx.iq.re.length + 300);
  for (let i = 0; i < tx.iq.re.length; i++) { y.re[i] = tx.iq.re[i]; y.im[i] = tx.iq.im[i]; }
  const w = 2 * Math.PI * (S.epsRepro * PRACH.dfRa) / PRACH.fs;
  for (let i = 0; i < y.re.length; i++) {
    const c = Math.cos(w * i), s = Math.sin(w * i);
    const r = y.re[i] * c - y.im[i] * s;
    y.im[i] = y.re[i] * s + y.im[i] * c; y.re[i] = r;
  }
  const pdp = pdpForRoot(prachBins(y), map.u);
  const n = pdp.length;
  let mx = 0; for (const v of pdp) mx = Math.max(mx, v);
  const db = new Array(n);
  for (let i = 0; i < n; i++) db[i] = 10 * Math.log10(pdp[i] / mx + 1e-9);
  const xs = Array.from({ length: n }, (_, i) => i);
  const du = modInverse(map.u, PRACH.L);
  const d = du < PRACH.L / 2 ? du : PRACH.L - du;
  P.lineChart(cv, xs, [
    { ys: db, col: "#d29922", label: `noise-free PDP, ε=${S.epsRepro.toFixed(2)} sc`, width: 1.1 },
  ], { title: `CFO false-peak walk — u=${map.u}: d_u=${du}, d=${d} (eq. 45, arXiv:2512.03096; format 0)`,
       xLabel: "lag (x2048 grid) — markers at b·d·NFFT/L, b=−3…3" });
  const x = cv.getContext("2d");
  const W = cv.width, H = cv.height, padL = 46, padR = 10;
  const X = (i) => padL + (W - padL - padR) * i / (n - 1);
  for (let b = -3; b <= 3; b++) {
    const pos = ((Math.round(b * d * PRACH.nfft / PRACH.L) % n) + n) % n;
    x.strokeStyle = b === 0 ? "#3fb950" : "#f85149";
    x.setLineDash(b === 0 ? [] : [3, 4]);
    x.beginPath(); x.moveTo(X(pos), 26); x.lineTo(X(pos), H - 28); x.stroke();
    x.setLineDash([]);
    x.fillStyle = x.strokeStyle; x.font = "10px sans-serif"; x.textAlign = "left";
    x.fillText(`b=${b}`, Math.min(X(pos) + 2, W - 30), 38 + 11 * ((b + 3) % 3));
  }
}

function modInverse(a, m) {
  let [g, x] = [m, 0], [r, s] = [a % m, 1];
  while (r) { const q = Math.floor(g / r); [g, r] = [r, g - q * r]; [x, s] = [s, x - q * s]; }
  return ((x % m) + m) % m;
}

function drawSweep() {
  const cv = $("cvOut");
  if (!sweep.key || sweep.mode !== S.mode) {
    const x = P.clear(cv);
    x.fillStyle = "#8b949e"; x.font = "12px sans-serif"; x.textAlign = "center";
    x.fillText("no Monte-Carlo sweep for this mode yet — press “Run sweep”", cv.width / 2, 60);
    return;
  }
  if (S.mode === "prach") {
    P.lineChart(cv, sweep.xs, [
      { ys: sweep.a, col: "#f85149", label: "miss rate", points: true },
      { ys: sweep.b, col: "#f0883e", label: "false alarm (noise-only)", points: true, dash: true },
    ], { logY: true, yMinFloor: 1e-4,
         title: `PRACH miss / FA vs SNR — ${S.profile}, γ=${S.gammaDb} dB, delay≤${$("swDetail").dataset.md ?? 90} µs, |CFO|≤${Math.abs(S.cfoHz)} Hz`,
         xLabel: "Es/N0 per subcarrier (dB)" });
  } else {
    P.lineChart(cv, sweep.xs, [
      { ys: sweep.a, col: "#f85149", label: "BER (simulated)", points: true },
    ], { logY: true, yMinFloor: 1e-6,
         title: `PUSCH BER vs SNR — ${S.mod}, ${S.nRb} RB, ${S.precode ? "DFT-s-OFDM" : "CP-OFDM"}, ${S.eq.toUpperCase()}, ${S.profile}`,
         xLabel: "Es/N0 per subcarrier (dB)" });
  }
}

/* ------------------------------------------------------------- render */
function render() {
  if (!last) return;
  if (last.kind === "err") { $("mVerdict").textContent = "⚠ " + last.err; return; }

  if (last.kind === "prach") {
    const { map, tx, ch, det } = last;
    if (S.viewConst === "zc")
      P.scatter($("cvConst"), tx.seq, { lim: 1.5,
        title: `x_{u,v}(n) — ZC root u=${map.u}, shift v=${map.v} (839 chips)` });
    else
      P.scatter($("cvConst"), tx.fd, { lim: 1.5, color: "rgba(88,166,255,0.85)",
        title: "DFT of the preamble — 839 PRACH subcarriers" });

    if (S.viewTime === "tx")
      P.timeSeries($("cvTime"), tx.iq, PRACH.fs, {
        title: "PRACH TX IQ — CP + 800 µs sequence",
        marks: [{ at: tx.cpLen, col: "#3fb950", label: "CP end" }] });
    else if (S.viewTime === "rx")
      P.timeSeries($("cvTime"), ch.y, PRACH.fs, {
        title: `RX IQ — ${S.profile}, delay ${S.delayUs} µs, CFO ${S.cfoHz} Hz, SNR ${S.snrDb} dB`,
        marks: [{ at: Math.round(S.delayUs * 1e-6 * PRACH.fs), col: "#3fb950", label: "delay" }] });
    else
      P.spectrum($("cvTime"), ch.y, PRACH.fs, {
        offset: PRACH.cp, nfft: 1024, fft: fftRadix2,
        title: "RX spectrum — 1.08 MHz PRACH + noise (1024-pt Hann, dB)" });

    if (S.viewOut === "pdp") drawPdp();
    else if (S.viewOut === "repro") drawRepro();
    else drawSweep();

    $("mSent").textContent = `#${S.pre} (u=${map.u}, v=${map.v})`;
    $("mDet").textContent = det.best ? `#${det.best.preamble} (u=${det.best.u}, v=${det.best.v})` : "none";
    $("mTa").textContent = det.best ? det.best.taUs.toFixed(2) + " µs" : "—";
    $("mTaT").textContent = S.effDelayUs.toFixed(1) + " µs" + (S.effDelayUs < S.delayUs ? " (clamped to zone)" : "");
    $("mPk").textContent = det.best ? det.best.metricDb.toFixed(1) + " dB" : "< γ";
    const ok = det.best && det.best.preamble === S.pre && Math.abs(det.best.taUs - S.effDelayUs) <= 1.0;
    $("mVerdict").textContent = ok ? "✅ correct preamble, TA within 1 µs"
      : det.best ? "❌ wrong preamble or TA error > 1 µs" : "❌ missed (no peak above γ)";
    $("mVerdict").style.color = ok ? "#3fb950" : "#f85149";
    $("mapInfo").textContent =
      `preamble ${S.pre} → root idx ${Math.floor(S.pre / map.perRoot)} (u=${map.u}), v=${map.v}; ` +
      `${map.perRoot} shifts/root, zone ${(S.ncs * 800 / 839).toFixed(1)} µs`;
    $("zoneInfo").textContent = `${map.perRoot} shifts/root`;
  } else {
    const { tx, ch, rx } = last;
    if (S.viewConst === "tx")
      P.scatter($("cvConst"), tx.dataSyms[0], { lim: 1.6,
        title: `TX constellation — ${S.mod}, symbol 0 (${tx.mSc} syms)` });
    else if (S.viewConst === "pre")
      P.scatter($("cvConst"), rx.preEq, { lim: 3.2, color: "rgba(88,166,255,0.7)",
        title: "RX allocation bins BEFORE equalization" });
    else
      P.scatter($("cvConst"), rx.eqSyms, { lim: 1.6, color: "rgba(63,185,80,0.9)",
        title: `RX after ${S.eq.toUpperCase()} EQ ${S.precode ? "+ IDFT (de-precoding)" : ""}` });

    if (S.viewTime === "tx")
      P.timeSeries($("cvTime"), tx.iq, PUSCH.fs, { title: "PUSCH TX IQ — one 14-symbol slot (1 ms)" });
    else if (S.viewTime === "rx")
      P.timeSeries($("cvTime"), ch.y, PUSCH.fs, { title: `RX IQ — ${S.profile}, SNR ${S.snrDb} dB` });
    else
      P.spectrum($("cvTime"), ch.y, PUSCH.fs, {
        offset: 200, nfft: 1024, fft: fftRadix2,
        title: `RX spectrum — ${S.nRb} RB allocation (1024-pt Hann, dB)` });

    if (S.viewOut === "H") {
      const mags = rx.H.re.map((r, k) => Math.hypot(r, rx.H.im[k]));
      P.lineChart($("cvOut"), Array.from({ length: tx.mSc }, (_, i) => i), [
        { ys: Array.from(mags), col: "#58a6ff", label: "|H| estimate (DMRS LS + interp)", width: 1.6 },
      ], { title: "channel estimate magnitude over the allocation", xLabel: "subcarrier" });
    } else drawSweep();

    $("mBer").textContent = rx.ber.toExponential(2);
    $("mBits").textContent = `(${rx.errs}/${rx.total} bits, 1 slot)`;
    $("mEvm").textContent = (100 * rx.evm).toFixed(2) + " %";
    $("mCpe").textContent = (rx.dPhiPerSym * 180 / Math.PI).toFixed(2) + " °/sym";
  }
}

/* ------------------------------------------------------------- sweeps */
function startSweep() {
  stopSweep("restarted");
  const lo = +$("swLo").value, hi = +$("swHi").value, st = Math.max(0.5, +$("swStep").value);
  const xs = []; for (let s = lo; s <= hi + 1e-9; s += st) xs.push(+s.toFixed(2));
  sweep = { xs, a: xs.map(() => null), b: xs.map(() => null), running: true,
            key: Date.now(), mode: S.mode };
  S.viewOut = "mc"; setTabs("tabsOut", "mc");
  worker = new Worker(new URL("./experiments/mc_worker.js", import.meta.url), { type: "module" });
  const key = sweep.key;
  worker.onmessage = (ev) => {
    const m = ev.data;
    if (sweep.key !== key) return;
    if (m.type === "point") {
      if (m.mode === "prach") { sweep.a[m.i] = m.miss > 0 ? m.miss : null; sweep.b[m.i] = m.fa > 0 ? m.fa : null;
        $("swDetail").textContent = `last: ${m.snrDb} dB — miss ${(100 * m.miss).toFixed(1)}%, FA ${(100 * m.fa).toFixed(1)}% (${m.n} trials)`; }
      else { sweep.a[m.i] = m.ber > 0 ? m.ber : null;
        $("swDetail").textContent = `last: ${m.snrDb} dB — ${m.errs} errs / ${m.bits} bits (${m.slots} slots)`; }
      $("swStat").textContent = `running… ${m.i + 1}/${sweep.xs.length}`;
      drawSweep();
    } else if (m.type === "done") {
      sweep.running = false;
      $("swStat").textContent = "done";
      $("btnSweep").disabled = false; $("btnStopSweep").disabled = true;
    }
  };
  $("btnSweep").disabled = true; $("btnStopSweep").disabled = false;
  $("swStat").textContent = "starting…";
  const trials = Math.max(20, +$("swTrials").value | 0);
  if (S.mode === "prach") {
    const perRoot = S.ncs >= 839 ? 1 : Math.floor(839 / S.ncs);
    worker.postMessage({ type: "prachSweep", snrList: xs, trials, seed0: S.seed * 7919 + 1,
      cfg: { roots: ROOTS, ncs: S.ncs, perRoot, gammaDb: S.gammaDb, profile: S.profile,
             dsNs: S.dsNs, maxDelayUs: 0.8 * zoneUs(), maxCfoHz: Math.abs(S.cfoHz) } });
  } else {
    worker.postMessage({ type: "puschSweep", snrList: xs, minErrs: 60, maxBits: 240000,
      seed0: S.seed * 104729 + 3,
      cfg: { nRb: S.nRb, mod: S.mod, precode: S.precode, eq: S.eq, profile: S.profile,
             dsNs: S.dsNs, maxDelayUs: Math.min(S.delayUs, 4), maxCfoHz: Math.min(Math.abs(S.cfoHz), 900) } });
  }
}
function stopSweep(why = "stopped") {
  worker?.terminate(); worker = null;
  sweep.running = false;
  $("swStat").textContent = why;
  $("btnSweep").disabled = false; $("btnStopSweep").disabled = true;
}

/* ------------------------------------------------------------- UI */
function setTabs(elId, v) {
  $(elId).querySelectorAll("button").forEach((b) =>
    b.classList.toggle("active", b.dataset.v === v));
}
function buildTabs(elId, items, cur, key) {
  const el = $(elId); el.innerHTML = "";
  for (const [v, label] of items) {
    const b = document.createElement("button");
    b.dataset.v = v; b.textContent = label;
    if (v === cur) b.classList.add("active");
    b.onclick = () => { S[key] = v; setTabs(elId, v); render(); };
    el.appendChild(b);
  }
}
function applyMode() {
  const pr = S.mode === "prach";
  $("modePrach").classList.toggle("active", pr);
  $("modePusch").classList.toggle("active", !pr);
  $("pcPrach").hidden = !pr; $("pcPusch").hidden = pr;
  $("stPrach").hidden = !pr; $("stPusch").hidden = pr;
  $("stTag").textContent = pr ? "random access" : "data channel";
  if (pr) {
    S.viewConst = "zc"; S.viewTime = "tx"; S.viewOut = "pdp";
    buildTabs("tabsConst", [["zc", "ZC sequence"], ["fd", "FD mapping"]], "zc", "viewConst");
    buildTabs("tabsTime", [["tx", "TX IQ"], ["rx", "RX IQ"], ["spec", "RX spectrum"]], "tx", "viewTime");
    buildTabs("tabsOut", [["pdp", "Correlator PDP"], ["repro", "CFO walk (ref)"], ["mc", "MC miss/FA"]], "pdp", "viewOut");
    $("swLo").value = -24; $("swHi").value = -6;
  } else {
    S.viewConst = "post"; S.viewTime = "rx"; S.viewOut = "H";
    buildTabs("tabsConst", [["tx", "TX const"], ["pre", "RX pre-EQ"], ["post", "RX post-EQ"]], "post", "viewConst");
    buildTabs("tabsTime", [["tx", "TX IQ"], ["rx", "RX IQ"], ["spec", "RX spectrum"]], "rx", "viewTime");
    buildTabs("tabsOut", [["H", "|H| estimate"], ["mc", "MC BER"]], "H", "viewOut");
    $("swLo").value = 0; $("swHi").value = 24;
  }
  runOnce();
}
$("modePrach").onclick = () => { S.mode = "prach"; applyMode(); };
$("modePusch").onclick = () => { S.mode = "pusch"; applyMode(); };

const ncsSel = $("ncs");
for (const v of NCS_CHOICES) {
  const o = document.createElement("option");
  o.value = v; o.textContent = v;
  if (v === S.ncs) o.selected = true;
  ncsSel.appendChild(o);
}
ncsSel.addEventListener("change", () => { S.ncs = +ncsSel.value; runOnce(); });
const profSel = $("prof");
for (const name of Object.keys(NTN_PROFILES)) {
  const o = document.createElement("option");
  o.value = name; o.textContent = name;
  if (name === S.profile) o.selected = true;
  profSel.appendChild(o);
}
profSel.addEventListener("change", () => { S.profile = profSel.value; runOnce(); });

function slider(id, vid, fmt, set) {
  const s = $(id), v = $(vid);
  s.addEventListener("input", () => { v.textContent = fmt(+s.value); set(+s.value); runOnce(); });
  v.textContent = fmt(+s.value);
}
slider("pre", "prev", (x) => x, (x) => { S.pre = x; });
slider("gam", "gamv", (x) => x + " dB", (x) => { S.gammaDb = x; });
slider("eps", "epsv", (x) => (x >= 0 ? "+" : "") + x.toFixed(2) + " sc", (x) => { S.epsRepro = x; });
slider("nrb", "nrbv", (x) => `${x} (${12 * x} sc)`, (x) => { S.nRb = x; });
slider("ds", "dsv", (x) => x + " ns", (x) => { S.dsNs = x; });
slider("delay", "delayv", (x) => x.toFixed(1) + " µs", (x) => { S.delayUs = x; });
slider("cfo", "cfov", (x) => (x >= 0 ? "+" : "") + x + " Hz", (x) => { S.cfoHz = x; });
slider("snr", "snrv", (x) => x.toFixed(1) + " dB", (x) => { S.snrDb = x; });
$("seed").addEventListener("change", () => { S.seed = Math.max(0, +$("seed").value | 0); runOnce(); });

const modsEl = $("mods");
for (const k of Object.keys(MODS)) {
  const b = document.createElement("button");
  b.textContent = k; if (k === S.mod) b.classList.add("active");
  b.onclick = () => {
    modsEl.querySelectorAll("button").forEach((x) => x.classList.remove("active"));
    b.classList.add("active"); S.mod = k; runOnce();
  };
  modsEl.appendChild(b);
}
$("tPrecode").onclick = () => {
  S.precode = !S.precode;
  $("tPrecode").classList.toggle("on", S.precode);
  $("tPrecode").textContent = S.precode ? "DFT-s-OFDM" : "CP-OFDM";
  runOnce();
};
$("eqZf").onclick = () => { S.eq = "zf"; $("eqZf").classList.add("active"); $("eqMmse").classList.remove("active"); runOnce(); };
$("eqMmse").onclick = () => { S.eq = "mmse"; $("eqMmse").classList.add("active"); $("eqZf").classList.remove("active"); runOnce(); };
$("btnSweep").onclick = startSweep;
$("btnStopSweep").onclick = () => stopSweep();
$("btnLive").onclick = () => {
  S.live = !S.live;
  $("btnLive").classList.toggle("on", S.live);
  $("btnLive").textContent = S.live ? "▶ live" : "⏸ paused";
};

setInterval(() => {
  if (!S.live) return;
  S.seed = (S.seed + 1) % 100000;
  $("seed").value = S.seed;
  runOnce();
}, 700);

window.addEventListener("resize", render);
window.__nrul = { get last() { return last; }, get S() { return S; } };
applyMode();
