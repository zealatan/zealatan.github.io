/* =========================================================================
 * NR UL E2E — PUSCH transmitter (TS 38.211 §6.3.1), DFT-s-OFDM.
 *
 * SCS 15 kHz, NFFT 1024 (FS 15.36 Msps), one slot = 14 symbols, CP 80/72
 * samples (scaled 160/144 from the 2048 reference grid).  Transform
 * precoding (M-point DFT) on data symbols; DMRS on symbols 2 and 11,
 * comb-2 (type-1-like): known QPSK on even subcarriers of the allocation.
 * ========================================================================= */
import { cplx, makeRng, fftRadix2 } from "./dsp.js";

export const PUSCH = {
  nfft: 1024,
  fs: 1024 * 15e3,          // 15.36 Msps
  nSym: 14,
  cp0: 80, cp: 72,          // first symbol of the slot, others
  dmrsSyms: [2, 11],
};

export const MODS = { QPSK: 2, "16QAM": 4, "64QAM": 6 };

export function qamMap(bits, bps) {
  const nSym = bits.length / bps, out = cplx(nSym);
  const L = 1 << (bps / 2);
  const norm = Math.sqrt(2 * (L * L - 1) / 3);
  const gray = (b) => b ^ (b >> 1);
  // build gray->level table
  const lvl = new Array(L);
  for (let i = 0; i < L; i++) lvl[gray(i)] = 2 * i - L + 1;
  for (let s = 0; s < nSym; s++) {
    let bi = 0, bq = 0;
    for (let k = 0; k < bps / 2; k++) {
      bi = (bi << 1) | bits[s * bps + k];
      bq = (bq << 1) | bits[s * bps + bps / 2 + k];
    }
    out.re[s] = lvl[bi] / norm;
    out.im[s] = lvl[bq] / norm;
  }
  return out;
}

export function qamDemap(sym, bps, nSym) {
  // hard decision, inverse of qamMap
  const L = 1 << (bps / 2);
  const norm = Math.sqrt(2 * (L * L - 1) / 3);
  const gray = (b) => b ^ (b >> 1);
  const lvl = new Array(L);
  for (let i = 0; i < L; i++) lvl[gray(i)] = 2 * i - L + 1;
  const bits = new Uint8Array(nSym * bps);
  const dec = (v) => {
    let bi = 0, bd = Infinity;
    for (let i = 0; i < L; i++) {
      const d = Math.abs(v * norm - lvl[i]);
      if (d < bd) { bd = d; bi = i; }
    }
    // invert gray->level: find g with lvl[g]=chosen  (lvl indexed by gray code)
    for (let g = 0; g < L; g++) if (lvl[g] === lvl[bi]) return g;
    return 0;
  };
  for (let s = 0; s < nSym; s++) {
    const gi = dec(sym.re[s]), gq = dec(sym.im[s]);
    for (let k = 0; k < bps / 2; k++) {
      bits[s * bps + k] = (gi >> (bps / 2 - 1 - k)) & 1;
      bits[s * bps + bps / 2 + k] = (gq >> (bps / 2 - 1 - k)) & 1;
    }
  }
  return bits;
}

/* direct M-point DFT (M = 12*RB is small; O(M^2) is fine here) */
export function dftM(x, inv = false) {
  const M = x.re.length, out = cplx(M), sgn = inv ? 1 : -1;
  for (let k = 0; k < M; k++) {
    let ar = 0, ai = 0;
    const w = sgn * 2 * Math.PI * k / M;
    for (let n = 0; n < M; n++) {
      const c = Math.cos(w * n), s = Math.sin(w * n);
      ar += x.re[n] * c - x.im[n] * s;
      ai += x.re[n] * s + x.im[n] * c;
    }
    out.re[k] = ar / Math.sqrt(M); out.im[k] = ai / Math.sqrt(M);
  }
  return out;
}

/* known DMRS QPSK (comb-2, even subcarriers), fixed pseudo-random sequence */
export function dmrsSeq(mSc, seed = 1000) {
  const rng = makeRng(seed);
  const n = Math.ceil(mSc / 2), s = cplx(n);
  for (let i = 0; i < n; i++) {
    s.re[i] = (rng.u() < 0.5 ? 1 : -1) / Math.SQRT2;
    s.im[i] = (rng.u() < 0.5 ? 1 : -1) / Math.SQRT2;
  }
  return s;
}

/* one slot:  bits -> QAM -> (DFT precode) -> subcarriers -> IFFT+CP        */
export function puschTransmit({ nRb, mod, seed, precode = true }) {
  const { nfft, nSym, cp0, cp, dmrsSyms } = PUSCH;
  const mSc = 12 * nRb;
  const bps = MODS[mod];
  const rng = makeRng(seed * 2654435761 >>> 0 || 7);
  const dataSyms = [];
  const bitsAll = [];
  const dmrs = dmrsSeq(mSc);
  const k0 = -Math.floor(mSc / 2);
  const symLen = (l) => (l === 0 ? cp0 : cp) + nfft;
  let total = 0;
  for (let l = 0; l < nSym; l++) total += symLen(l);
  const iq = cplx(total);
  let off = 0;
  const fdSyms = [];
  for (let l = 0; l < nSym; l++) {
    const re = new Float64Array(nfft), im = new Float64Array(nfft);
    let fd;
    if (dmrsSyms.includes(l)) {
      fd = cplx(mSc);
      for (let i = 0; i < Math.ceil(mSc / 2); i++) {        // comb-2, even bins
        fd.re[2 * i] = dmrs.re[i] * Math.SQRT2;             // boost: odd bins empty
        fd.im[2 * i] = dmrs.im[i] * Math.SQRT2;
      }
    } else {
      const bits = new Uint8Array(mSc * bps);
      for (let i = 0; i < bits.length; i++) bits[i] = rng.u() < 0.5 ? 0 : 1;
      bitsAll.push(bits);
      const q = qamMap(bits, bps);
      dataSyms.push(q);
      fd = precode ? dftM(q, false) : q;
    }
    fdSyms.push(fd);
    for (let k = 0; k < mSc; k++) {
      const bin = ((k0 + k) % nfft + nfft) % nfft;
      re[bin] = fd.re[k]; im[bin] = fd.im[k];
    }
    fftRadix2(re, im, true);
    const g = nfft / Math.sqrt(mSc);                        // unit avg sample power
    const c = l === 0 ? cp0 : cp;
    for (let i = 0; i < c + nfft; i++) {
      const src = (nfft - c + i) % nfft;
      iq.re[off + i] = re[src] * g; iq.im[off + i] = im[src] * g;
    }
    off += c + nfft;
  }
  return { iq, bitsAll, dataSyms, fdSyms, mSc, bps, dmrs, k0, precode };
}
