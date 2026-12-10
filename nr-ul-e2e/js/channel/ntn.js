/* =========================================================================
 * NR UL E2E — NTN channel (TR 38.811 tapped-delay-line profiles + delay,
 * Doppler/CFO, AWGN).  Works at any sample rate: the TDL is realized as a
 * truncated-sinc FIR so fractional tap delays and fractional propagation
 * delay are exact to the interpolation window.
 *
 * Profiles: normalized delays x DS(ns), powers in dB, first tap optionally
 * Rician with factor K (dB) — values from TR 38.811 §6.9.2 (public spec).
 * ========================================================================= */
import { cplx, makeRng, mixCfo, addAwgn } from "../phy/dsp.js";

export const NTN_PROFILES = {
  "AWGN": { taps: [{ d: 0, p: 0, K: Infinity }] },
  "NTN-TDL-A": {                       // NLOS
    taps: [{ d: 0, p: 0 }, { d: 1.0716, p: -4.675 }, { d: 2.5293, p: -6.482 }],
  },
  "NTN-TDL-C": {                       // LOS, K1 = 10.224 dB
    taps: [{ d: 0, p: -0.394, K: 10.224 }, { d: 14.8124, p: -10.618 }],
  },
  "NTN-TDL-D": {                       // LOS, K1 = 11.707 dB
    taps: [{ d: 0, p: -0.284, K: 11.707 }, { d: 0.5596, p: -11.991 },
           { d: 7.3340, p: -9.887 }],
  },
};

const SINC_HALF = 10;                   // FIR half-window per tap

/* one channel realization: FIR taps h[n] over an integer lag grid */
export function realizeChannel(profileName, dsNs, fs, rng) {
  const prof = NTN_PROFILES[profileName];
  const gains = [];
  let norm = 0;
  for (const t of prof.taps) {
    const pLin = Math.pow(10, t.p / 10);
    norm += pLin;
    let re, im;
    if (t.K === Infinity) { re = Math.sqrt(pLin); im = 0; }
    else if (t.K != null) {             // Rician tap: LOS + Rayleigh
      const k = Math.pow(10, t.K / 10);
      const sLos = Math.sqrt(pLin * k / (k + 1));
      const sRay = Math.sqrt(pLin / (k + 1) / 2);
      const ph = 2 * Math.PI * rng.u();
      re = sLos * Math.cos(ph) + sRay * rng.randn();
      im = sLos * Math.sin(ph) + sRay * rng.randn();
    } else {                            // Rayleigh tap
      const s = Math.sqrt(pLin / 2);
      re = s * rng.randn(); im = s * rng.randn();
    }
    gains.push({ delaySmp: t.d * dsNs * 1e-9 * fs, re, im });
  }
  const g = 1 / Math.sqrt(norm);        // unit average channel power
  for (const t of gains) { t.re *= g; t.im *= g; }
  return gains;
}

/* y = x * h, with x delayed by delaySec (propagation / residual timing).
 * Output length = x.length + pad.  Fractional delays via truncated sinc. */
export function applyChannel(x, gains, delaySec, fs, pad) {
  const n = x.re.length, out = cplx(n + pad);
  for (const t of gains) {
    const d = delaySec * fs + t.delaySmp;
    const d0 = Math.round(d), frac = d - d0;
    if (Math.abs(frac) < 1e-9) {        // integer lag: direct add
      for (let i = 0; i < n; i++) {
        const j = i + d0; if (j < 0 || j >= out.re.length) continue;
        out.re[j] += x.re[i] * t.re - x.im[i] * t.im;
        out.im[j] += x.re[i] * t.im + x.im[i] * t.re;
      }
    } else {                            // fractional: sinc interpolation
      for (let w = -SINC_HALF; w <= SINC_HALF; w++) {
        const arg = w - frac;
        const c = Math.sin(Math.PI * arg) / (Math.PI * arg || 1e-12)
                * (0.54 + 0.46 * Math.cos(Math.PI * w / SINC_HALF)); // Hamming
        const gr = t.re * c, gi = t.im * c;
        for (let i = 0; i < n; i++) {
          const j = i + d0 + w; if (j < 0 || j >= out.re.length) continue;
          out.re[j] += x.re[i] * gr - x.im[i] * gi;
          out.im[j] += x.re[i] * gi + x.im[i] * gr;
        }
      }
    }
  }
  return out;
}

/* full impairment pass: TDL -> CFO -> AWGN.
 * snrDb is per ACTIVE SUBCARRIER (Es/N0): sigma^2 = Nfft/(Nact*10^(snr/10))
 * for unit-power time samples (see theory page).                       */
export function ntnChannel(x, cfg) {
  const rng = makeRng(cfg.seed);
  const gains = realizeChannel(cfg.profile, cfg.dsNs, cfg.fs, rng);
  const y = applyChannel(x, gains, cfg.delaySec, cfg.fs, cfg.pad);
  if (cfg.cfoHz) mixCfo(y, cfg.cfoHz, cfg.fs, 2 * Math.PI * rng.u());
  const sigma2 = cfg.nfft / (cfg.nact * Math.pow(10, cfg.snrDb / 10));
  addAwgn(y, Math.sqrt(sigma2 / 2), rng);
  return { y, gains, sigma2 };
}
