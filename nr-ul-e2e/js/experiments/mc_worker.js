/* =========================================================================
 * NR UL E2E — Monte-Carlo worker.
 *   PRACH: miss rate (sent preamble not detected / wrong preamble / TA off
 *          by > 1 µs) and noise-only false-alarm rate vs SNR.
 *   PUSCH: BER vs SNR (fresh channel + noise per slot).
 * ========================================================================= */
import { cplx, makeRng } from "../phy/dsp.js";
import { PRACH, preambleMap, prachModulate } from "../phy/prach.js";
import { ntnChannel } from "../channel/ntn.js";
import { detect } from "../receiver/prach_rx.js";
import { puschTransmit, PUSCH } from "../phy/pusch.js";
import { puschReceive } from "../receiver/pusch_rx.js";

const TA_TOL_US = 1.0;

function prachPoint(snrDb, cfg, nTrials, seed0) {
  const rng = makeRng(seed0);
  let miss = 0, fa = 0;
  const maxDelay = cfg.maxDelayUs * 1e-6;
  for (let t = 0; t < nTrials; t++) {
    // --- signal trial ---
    const pre = rng.int(Math.min(64, cfg.perRoot * cfg.roots.length));
    const map = preambleMap(pre, cfg.roots, cfg.ncs);
    const tx = prachModulate(map.u, map.v, cfg.ncs);
    const tau = rng.u() * maxDelay;
    const cfo = (rng.u() * 2 - 1) * cfg.maxCfoHz;
    const ch = ntnChannel(tx.iq, {
      profile: cfg.profile, dsNs: cfg.dsNs, fs: PRACH.fs,
      delaySec: tau, cfoHz: cfo, pad: 300,
      nfft: PRACH.nfft, nact: PRACH.L, snrDb, seed: (seed0 ^ (t * 2654435761)) >>> 0,
    });
    const det = detect(ch.y, cfg.roots, cfg.ncs, cfg.gammaDb);
    const ok = det.best && det.best.preamble === pre &&
      Math.abs(det.best.taUs - tau * 1e6) <= TA_TOL_US;
    if (!ok) miss++;
    // --- noise-only trial (same budget) ---
    const z = cplx(tx.iq.re.length + 300);
    const chn = ntnChannel(z, {
      profile: "AWGN", dsNs: 0, fs: PRACH.fs, delaySec: 0, cfoHz: 0, pad: 0,
      nfft: PRACH.nfft, nact: PRACH.L, snrDb, seed: (seed0 ^ 0x9e37 ^ (t * 40503)) >>> 0,
    });
    const detN = detect(chn.y, cfg.roots, cfg.ncs, cfg.gammaDb);
    if (detN.best) fa++;
  }
  return { miss: miss / nTrials, fa: fa / nTrials, n: nTrials };
}

function puschPoint(snrDb, cfg, minErrs, maxBits, seed0) {
  let errs = 0, bits = 0, slots = 0;
  const rng = makeRng(seed0);
  while (errs < minErrs && bits < maxBits) {
    const seed = (seed0 ^ (slots * 48271)) >>> 0;
    const tx = puschTransmit({ nRb: cfg.nRb, mod: cfg.mod, seed, precode: cfg.precode });
    const ch = ntnChannel(tx.iq, {
      profile: cfg.profile, dsNs: cfg.dsNs, fs: PUSCH.fs,
      delaySec: rng.u() * cfg.maxDelayUs * 1e-6, cfoHz: (rng.u() * 2 - 1) * cfg.maxCfoHz,
      pad: 80, nfft: PUSCH.nfft, nact: tx.mSc, snrDb, seed: seed ^ 0xabcd,
    });
    const rx = puschReceive(ch.y, tx, { eq: cfg.eq, noiseVarBin: Math.pow(10, -snrDb / 10) });
    errs += rx.errs; bits += rx.total; slots++;
  }
  return { ber: errs / bits, errs, bits, slots };
}

self.onmessage = (ev) => {
  const m = ev.data;
  if (m.type === "prachSweep") {
    m.snrList.forEach((snr, i) => {
      const r = prachPoint(snr, m.cfg, m.trials, (m.seed0 + i * 1013904223) >>> 0);
      self.postMessage({ type: "point", mode: "prach", i, snrDb: snr, ...r });
    });
    self.postMessage({ type: "done" });
  } else if (m.type === "puschSweep") {
    m.snrList.forEach((snr, i) => {
      const r = puschPoint(snr, m.cfg, m.minErrs, m.maxBits, (m.seed0 + i * 69069) >>> 0);
      self.postMessage({ type: "point", mode: "pusch", i, snrDb: snr, ...r });
    });
    self.postMessage({ type: "done" });
  }
};
