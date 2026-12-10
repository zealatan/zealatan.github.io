/* =========================================================================
 * NR UL E2E — gNB PRACH receiver (frequency-domain correlation).
 *
 *   y(window) --FFT--> Y_k --extract 839 bins--> Z_k = Y_k * conj(S_u,k)
 *   --zero-pad IFFT(2048)--> c[n],  PDP[n] = |c[n]|^2
 *
 * A preamble with cyclic shift C_v and propagation delay tau peaks at lag
 *   n0 = C_v * NFFT/L + tau * fs   (mod NFFT),
 * so the lag axis splits into zones of N_CS*NFFT/L samples: zone -> preamble
 * v, offset inside the zone -> timing advance.  A CFO of k subcarriers moves
 * the peak by k*d_u*NFFT/L lags (d_u = u^{-1} mod L), the classic
 * root-dependent false-peak walk (see e.g. arXiv:2512.03096, eq. 45).
 * ========================================================================= */
import { cplx, fftRadix2 } from "../phy/dsp.js";
import { PRACH, zcSequence, dft839 } from "../phy/prach.js";

const rootFdCache = {};
export function rootFd(u) {
  if (!rootFdCache[u]) rootFdCache[u] = dft839(zcSequence(u));
  return rootFdCache[u];
}

/* FFT the receiver window (nominal timing: CP length into the burst),
 * return the 839 PRACH bins. */
export function prachBins(y) {
  const { nfft, cp, L } = PRACH;
  const re = new Float64Array(nfft), im = new Float64Array(nfft);
  for (let i = 0; i < nfft; i++) { re[i] = y.re[cp + i]; im[i] = y.im[cp + i]; }
  fftRadix2(re, im, false);
  const B = cplx(L);
  const k0 = -Math.floor(L / 2);
  for (let k = 0; k < L; k++) {
    const bin = ((k0 + k) % nfft + nfft) % nfft;
    B.re[k] = re[bin] / nfft; B.im[k] = im[bin] / nfft;
  }
  return B;
}

/* PDP against one root u (length-2048 lag axis) */
export function pdpForRoot(bins, u) {
  const { nfft, L } = PRACH;
  const S = rootFd(u);
  const re = new Float64Array(nfft), im = new Float64Array(nfft);
  const k0 = -Math.floor(L / 2);
  for (let k = 0; k < L; k++) {
    const bin = ((k0 + k) % nfft + nfft) % nfft;
    // Z = Y * conj(S)
    re[bin] = bins.re[k] * S.re[k] + bins.im[k] * S.im[k];
    im[bin] = bins.im[k] * S.re[k] - bins.re[k] * S.im[k];
  }
  fftRadix2(re, im, true);
  const pdp = new Float64Array(nfft);
  for (let n = 0; n < nfft; n++) pdp[n] = (re[n] * re[n] + im[n] * im[n]) * nfft * nfft;
  return pdp;
}

/* robust noise floor: mean of the lower 90 % of the PDP, corrected back to
 * the full Exp(1) mean (E[X | X < q90]-based factor 1/0.744) */
export function noiseFloor(pdp) {
  const s = Float64Array.from(pdp).sort();
  const m = Math.floor(s.length * 0.9);
  let acc = 0;
  for (let i = 0; i < m; i++) acc += s[i];
  return (acc / Math.max(m, 1)) * 1.344;
}

/* full detector: search every root in rootList and every shift zone.
 * Returns the best candidate above gamma*floor (or null) + per-root PDPs. */
export function detect(y, rootList, ncs, gammaDb) {
  const { nfft, L, fs } = PRACH;
  const bins = prachBins(y);
  const zoneLen = ncs * nfft / L;
  const perRoot = ncs >= L ? 1 : Math.floor(L / ncs);
  const gLin = Math.pow(10, gammaDb / 10);
  let best = null;
  const pdps = [];
  for (let r = 0; r < rootList.length; r++) {
    const pdp = pdpForRoot(bins, rootList[r]);
    const floor = noiseFloor(pdp);
    pdps.push({ u: rootList[r], pdp, floor });
    for (let v = 0; v < perRoot; v++) {
      /* TX uses x_u((n+C_v) mod L): the correlation peak of shift v sits at
       * lag (NFFT - C_v*NFFT/L) + tau*fs, so zone v starts there. */
      const base = (nfft - v * zoneLen) % nfft;
      let pk = -1, pos = -1;
      const span = Math.round(zoneLen);
      for (let i = 0; i < span; i++) {
        const n = (Math.round(base) + i) % nfft;
        if (pdp[n] > pk) { pk = pdp[n]; pos = n; }
      }
      if (pk > gLin * floor && (!best || pk / floor > best.metricLin)) {
        // sub-sample peak refinement (parabolic on log power)
        let fracOff = 0;
        {
          const l = Math.log(pdp[(pos - 1 + nfft) % nfft] + 1e-30),
                c = Math.log(pdp[pos] + 1e-30),
                rr = Math.log(pdp[(pos + 1) % nfft] + 1e-30);
          const den = l - 2 * c + rr;
          if (Math.abs(den) > 1e-12) fracOff = 0.5 * (l - rr) / den;
        }
        const taUs = (((pos + fracOff - base) % nfft + nfft) % nfft) / fs * 1e6;
        best = {
          preamble: r * perRoot + v, u: rootList[r], v,
          lag: pos, taUs, peak: pk, floor,
          metricLin: pk / floor, metricDb: 10 * Math.log10(pk / floor),
        };
      }
    }
  }
  return { best, pdps, zoneLen, perRoot };
}
