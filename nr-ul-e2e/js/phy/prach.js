/* =========================================================================
 * NR UL E2E — PRACH transmitter (3GPP TS 38.211 §6.3.3, long format 0).
 *
 * L_RA = 839, delta_f_RA = 1.25 kHz.  The chain runs at a decimated sample
 * rate FS = 2.56 Msps (spec rate 30.72 Msps / 12) so every length scales by
 * 1/12: NFFT 24576 -> 2048, CP 3168 -> 264 samples.  Timings in seconds are
 * unchanged (sequence 800 us, CP 103.1 us), so the physics is identical.
 * ========================================================================= */
import { cplx, fftRadix2 } from "./dsp.js";

export const PRACH = {
  L: 839,                 // ZC length
  dfRa: 1250,             // PRACH subcarrier spacing (Hz)
  nfft: 2048,             // decimated IFFT size
  fs: 2048 * 1250,        // 2.56 Msps
  cp: 264,                // format 0 CP (3168/12)
};

/* standard N_CS set for format 0, unrestricted, a UI subset
 * (TS 38.211 Table 6.3.3.1-5) */
export const NCS_CHOICES = [13, 26, 46, 118, 167, 419, 839];

/* x_u(n) = exp(-j*pi*u*n*(n+1)/839) */
export function zcSequence(u) {
  const L = PRACH.L, s = cplx(L);
  for (let n = 0; n < L; n++) {
    const ph = -Math.PI * u * n * (n + 1) / L;
    s.re[n] = Math.cos(ph); s.im[n] = Math.sin(ph);
  }
  return s;
}

/* x_{u,v}(n) = x_u((n + C_v) mod L), C_v = v * N_CS */
export function zcShifted(u, v, ncs) {
  const L = PRACH.L, base = zcSequence(u), s = cplx(L);
  const cv = (v * ncs) % L;
  for (let n = 0; n < L; n++) {
    const m = (n + cv) % L;
    s.re[n] = base.re[m]; s.im[n] = base.im[m];
  }
  return s;
}

/* 839-point DFT (direct; done once per (u,v) change) */
export function dft839(s) {
  const L = PRACH.L, S = cplx(L);
  for (let k = 0; k < L; k++) {
    let ar = 0, ai = 0;
    const w = -2 * Math.PI * k / L;
    for (let n = 0; n < L; n++) {
      const c = Math.cos(w * n), si = Math.sin(w * n);
      ar += s.re[n] * c - s.im[n] * si;
      ai += s.re[n] * si + s.im[n] * c;
    }
    S.re[k] = ar / Math.sqrt(L); S.im[k] = ai / Math.sqrt(L);
  }
  return S;
}

/* preamble index 0..63 -> (root index into rootList, cyclic shift v).
 * Shifts of one root are exhausted first (TS 38.211 §6.3.3.1). */
export function preambleMap(preambleIdx, rootList, ncs) {
  const perRoot = ncs >= PRACH.L ? 1 : Math.floor(PRACH.L / ncs);
  const r = Math.floor(preambleIdx / perRoot);
  const v = preambleIdx % perRoot;
  return { u: rootList[r % rootList.length], v, perRoot };
}

/* PRACH OFDM modulation: map the 839 DFT bins around DC of the 2048 grid,
 * IFFT, prepend CP.  Returns time-domain preamble + metadata. */
export function prachModulate(u, v, ncs) {
  const { L, nfft, cp } = PRACH;
  const seq = zcShifted(u, v, ncs);
  const S = dft839(seq);
  const re = new Float64Array(nfft), im = new Float64Array(nfft);
  const k0 = -Math.floor(L / 2);                    // centre on DC
  for (let k = 0; k < L; k++) {
    const bin = ((k0 + k) % nfft + nfft) % nfft;
    re[bin] = S.re[k]; im[bin] = S.im[k];
  }
  fftRadix2(re, im, true);
  // scale so average sample energy of the active part is ~1
  let p = 0;
  for (let i = 0; i < nfft; i++) p += re[i] * re[i] + im[i] * im[i];
  const g = Math.sqrt(nfft / p);
  const out = cplx(cp + nfft);
  for (let i = 0; i < cp + nfft; i++) {
    const src = (nfft - cp + i) % nfft;
    out.re[i] = re[src] * g; out.im[i] = im[src] * g;
  }
  return { iq: out, seq, fd: S, cpLen: cp, seqLen: nfft };
}
