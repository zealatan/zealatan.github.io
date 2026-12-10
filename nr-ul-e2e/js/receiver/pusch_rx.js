/* =========================================================================
 * NR UL E2E — PUSCH receiver.
 *
 *   per symbol: FFT -> allocation bins Y_l[k]
 *   DMRS (symbols 2, 11, comb-2): LS on even bins, linear interp to odd;
 *   common-phase (CPE) per DMRS symbol -> linear phase ramp across symbols
 *   (residual-CFO track), ZF or MMSE equalizer, inverse transform precoding,
 *   hard demap -> BER / EVM.
 * ========================================================================= */
import { cplx, fftRadix2 } from "../phy/dsp.js";
import { PUSCH, dftM, qamDemap, dmrsSeq } from "../phy/pusch.js";

function fftSymbols(y, mSc, k0) {
  const { nfft, nSym, cp0, cp } = PUSCH;
  const out = [];
  let off = 0;
  for (let l = 0; l < nSym; l++) {
    const c = l === 0 ? cp0 : cp;
    const re = new Float64Array(nfft), im = new Float64Array(nfft);
    for (let i = 0; i < nfft; i++) { re[i] = y.re[off + c + i]; im[i] = y.im[off + c + i]; }
    fftRadix2(re, im, false);
    const Y = cplx(mSc);
    const g = Math.sqrt(mSc) / nfft / nfft;      // undo TX scaling (per-bin ~unit)
    for (let k = 0; k < mSc; k++) {
      const bin = ((k0 + k) % nfft + nfft) % nfft;
      Y.re[k] = re[bin] * g * nfft; Y.im[k] = im[bin] * g * nfft;
    }
    out.push(Y);
    off += c + nfft;
  }
  return out;
}

function lsEstimate(Y, dmrs, mSc) {
  /* comb-2 LS on even bins (TX boosted by sqrt2), linear interp to odd */
  const H = cplx(mSc);
  const nE = Math.ceil(mSc / 2);
  const he = cplx(nE);
  for (let i = 0; i < nE; i++) {
    const k = 2 * i;
    const pr = dmrs.re[i] * Math.SQRT2, pi = dmrs.im[i] * Math.SQRT2;
    const den = pr * pr + pi * pi;
    he.re[i] = (Y.re[k] * pr + Y.im[k] * pi) / den;
    he.im[i] = (Y.im[k] * pr - Y.re[k] * pi) / den;
  }
  for (let k = 0; k < mSc; k++) {
    if (k % 2 === 0) { H.re[k] = he.re[k / 2]; H.im[k] = he.im[k / 2]; continue; }
    const a = (k - 1) / 2, b = Math.min(a + 1, nE - 1);
    H.re[k] = 0.5 * (he.re[a] + he.re[b]);
    H.im[k] = 0.5 * (he.im[a] + he.im[b]);
  }
  return H;
}

export function puschReceive(y, tx, cfg) {
  const { nSym, dmrsSyms } = PUSCH;
  const mSc = tx.mSc;
  const Ys = fftSymbols(y, mSc, tx.k0);
  const dmrs = dmrsSeq(mSc);

  // channel estimate from the two DMRS symbols + CPE slope
  const H1 = lsEstimate(Ys[dmrsSyms[0]], dmrs, mSc);
  const H2 = lsEstimate(Ys[dmrsSyms[1]], dmrs, mSc);
  // common phase of H2 relative to H1 -> per-symbol phase ramp
  let cr = 0, ci = 0;
  for (let k = 0; k < mSc; k++) {
    cr += H2.re[k] * H1.re[k] + H2.im[k] * H1.im[k];
    ci += H2.im[k] * H1.re[k] - H2.re[k] * H1.im[k];
  }
  const dPhi = Math.atan2(ci, cr) / (dmrsSyms[1] - dmrsSyms[0]);
  // averaged estimate (H2 de-rotated onto H1)
  const H = cplx(mSc);
  const rot = { re: Math.cos(-dPhi * (dmrsSyms[1] - dmrsSyms[0])), im: Math.sin(-dPhi * (dmrsSyms[1] - dmrsSyms[0])) };
  for (let k = 0; k < mSc; k++) {
    const r2 = H2.re[k] * rot.re - H2.im[k] * rot.im;
    const i2 = H2.re[k] * rot.im + H2.im[k] * rot.re;
    H.re[k] = 0.5 * (H1.re[k] + r2); H.im[k] = 0.5 * (H1.im[k] + i2);
  }

  const eq = cfg.eq ?? "mmse";
  const s2 = cfg.noiseVarBin ?? 0;                // per-bin noise for MMSE
  const bitsHat = [];
  const eqAll = { re: [], im: [] };
  const preAll = { re: [], im: [] };
  let evmAcc = 0, evmN = 0;
  let di = 0;
  for (let l = 0; l < nSym; l++) {
    if (dmrsSyms.includes(l)) continue;
    const Y = Ys[l];
    const ph = dPhi * (l - dmrsSyms[0]);
    const pr = Math.cos(-ph), pi = Math.sin(-ph); // CPE de-rotation
    const Z = cplx(mSc);
    for (let k = 0; k < mSc; k++) {
      const yr = Y.re[k] * pr - Y.im[k] * pi;
      const yi = Y.re[k] * pi + Y.im[k] * pr;
      preAll.re.push(yr); preAll.im.push(yi);
      const hr = H.re[k], hi = H.im[k];
      const den = hr * hr + hi * hi + (eq === "mmse" ? s2 : 0);
      Z.re[k] = (yr * hr + yi * hi) / (den || 1e-12);
      Z.im[k] = (yi * hr - yr * hi) / (den || 1e-12);
    }
    const q = tx.precode ? dftM(Z, true) : Z;     // inverse transform precoding
    const ref = tx.dataSyms[di];
    for (let k = 0; k < mSc; k++) {
      eqAll.re.push(q.re[k]); eqAll.im.push(q.im[k]);
      const er = q.re[k] - ref.re[k], ei = q.im[k] - ref.im[k];
      evmAcc += er * er + ei * ei; evmN++;
    }
    bitsHat.push(qamDemap(q, tx.bps, mSc));
    di++;
  }
  let errs = 0, total = 0;
  for (let i = 0; i < bitsHat.length; i++) {
    const a = tx.bitsAll[i], b = bitsHat[i];
    for (let k = 0; k < a.length; k++) { total++; if (a[k] !== b[k]) errs++; }
  }
  return {
    ber: errs / total, errs, total,
    evm: Math.sqrt(evmAcc / Math.max(evmN, 1)),
    H, dPhiPerSym: dPhi,
    eqSyms: { re: Float64Array.from(eqAll.re), im: Float64Array.from(eqAll.im) },
    preEq: { re: Float64Array.from(preAll.re), im: Float64Array.from(preAll.im) },
  };
}
