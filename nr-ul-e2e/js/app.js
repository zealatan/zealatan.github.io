/* =========================================================================
 * NTN NR UL E2E — controller.  Step 1: PRACH transmitter live.
 * Later steps add the NTN channel, the gNB correlation receiver, PUSCH and
 * the Monte-Carlo worker, all reading from the single latest run.
 * ========================================================================= */
import { fftRadix2 } from "./phy/dsp.js";
import { PRACH, NCS_CHOICES, preambleMap, prachModulate } from "./phy/prach.js";
import * as P from "./visualization/plots.js";

const $ = (id) => document.getElementById(id);

/* logical root sequence order would come from the 38.211 table; for the demo
 * we expose a fixed small physical-root list (public example values). */
const ROOTS = [129, 710, 140, 699, 120, 719, 210, 629];

const S = {
  pre: 23, ncs: 13, seed: 1,
  viewConst: "zc", viewTime: "tx", viewOut: "pdp",
  live: true,
};
let last = null;

function runOnce() {
  const map = preambleMap(S.pre, ROOTS, S.ncs);
  const tx = prachModulate(map.u, map.v, S.ncs);
  last = { map, tx };
  render();
}

function render() {
  if (!last) return;
  const { map, tx } = last;

  // --- constellation cell ---
  if (S.viewConst === "zc") {
    const n = tx.seq.re.length;
    P.scatter($("cvConst"), tx.seq, {
      lim: 1.5,
      title: `x_{u,v}(n) — ZC root u=${map.u}, shift v=${map.v} (${n} chips, unit circle)`,
    });
  } else {
    P.scatter($("cvConst"), tx.fd, {
      lim: 1.5, color: "rgba(88,166,255,0.85)",
      title: "DFT of the preamble — the 839 PRACH subcarriers (also CM-ZC)",
    });
  }

  // --- time / spectrum cell ---
  if (S.viewTime === "tx") {
    P.timeSeries($("cvTime"), tx.iq, PRACH.fs, {
      title: "PRACH TX baseband IQ — CP + 800 µs sequence (format 0)",
      marks: [{ at: tx.cpLen, col: "#3fb950", label: "CP end" }],
    });
  } else {
    P.spectrum($("cvTime"), tx.iq, PRACH.fs, {
      offset: tx.cpLen, nfft: 1024, fft: fftRadix2,
      title: "TX spectrum — 1.08 MHz PRACH occupation (1024-pt Hann, dB)",
    });
  }

  // --- output cell (receiver arrives in step 3) ---
  const x = P.clear($("cvOut"));
  x.fillStyle = "#8b949e"; x.font = "12px sans-serif"; x.textAlign = "center";
  x.fillText("gNB correlator PDP appears here in step 3", $("cvOut").width / 2, 56);
  x.fillText("(frequency-domain correlation → IFFT → zone search → TA)", $("cvOut").width / 2, 76);

  // --- status ---
  $("mRoot").textContent = map.u;
  $("mShift").textContent = map.v;
  $("mCv").textContent = (map.v * S.ncs) % PRACH.L;
  $("mLen").textContent = `${tx.iq.re.length} smp (${((tx.iq.re.length / PRACH.fs) * 1e6).toFixed(1)} µs)`;
  $("mCp").textContent = `${tx.cpLen} smp (${((tx.cpLen / PRACH.fs) * 1e6).toFixed(1)} µs)`;
  $("mapInfo").textContent =
    `preamble ${S.pre} → root index ${Math.floor(S.pre / map.perRoot)} (u=${map.u}), ` +
    `v=${map.v} of ${map.perRoot} shifts/root (N_CS=${S.ncs})`;
  $("zoneInfo").textContent = `${map.perRoot} shifts/root`;
}

/* ---------------- UI wiring ---------------- */
function setTabs(elId, v) {
  $(elId).querySelectorAll("button").forEach((b) =>
    b.classList.toggle("active", b.dataset.v === v));
}
function tabHandler(elId, key) {
  $(elId).addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    S[key] = b.dataset.v; setTabs(elId, b.dataset.v); render();
  });
}
tabHandler("tabsConst", "viewConst");
tabHandler("tabsTime", "viewTime");
tabHandler("tabsOut", "viewOut");

const ncsSel = $("ncs");
for (const v of NCS_CHOICES) {
  const o = document.createElement("option");
  o.value = v; o.textContent = v;
  if (v === S.ncs) o.selected = true;
  ncsSel.appendChild(o);
}
ncsSel.addEventListener("change", () => { S.ncs = +ncsSel.value; runOnce(); });

$("pre").addEventListener("input", () => {
  S.pre = +$("pre").value; $("prev").textContent = S.pre; runOnce();
});
$("seed").addEventListener("change", () => { S.seed = +$("seed").value | 0; runOnce(); });
$("btnLive").onclick = () => {
  S.live = !S.live;
  $("btnLive").classList.toggle("on", S.live);
  $("btnLive").textContent = S.live ? "▶ live" : "⏸ paused";
};

window.addEventListener("resize", render);
runOnce();
