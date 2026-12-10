/* =========================================================================
 * NR UL E2E — shared DSP: complex arrays, radix-2 FFT, RNG, helpers.
 * All signals are {re: Float64Array, im: Float64Array}.
 * ========================================================================= */

export function cplx(n) {
  return { re: new Float64Array(n), im: new Float64Array(n) };
}

export function cplxCopy(a) {
  return { re: a.re.slice(), im: a.im.slice() };
}

/* in-place radix-2 FFT (inv=true: IFFT including 1/N) */
export function fftRadix2(re, im, inv = false) {
  const n = re.length;
  if (n & (n - 1)) throw new Error("fft size must be a power of two");
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (inv ? 2 : -2) * Math.PI / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = i + k + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

/* deterministic RNG (mulberry32) + standard normal pairs */
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const u = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const randn = () => {
    const r = Math.sqrt(-2 * Math.log(u() + 1e-12));
    return r * Math.cos(2 * Math.PI * u());
  };
  return { u, randn, int: (n) => Math.floor(u() * n) };
}

/* y[n] = x[n] * exp(j*2*pi*f*n/fs + phi0) in place */
export function mixCfo(sig, fHz, fs, phi0 = 0) {
  const n = sig.re.length, w = 2 * Math.PI * fHz / fs;
  for (let i = 0; i < n; i++) {
    const c = Math.cos(w * i + phi0), s = Math.sin(w * i + phi0);
    const r = sig.re[i] * c - sig.im[i] * s;
    sig.im[i] = sig.re[i] * s + sig.im[i] * c;
    sig.re[i] = r;
  }
}

export function addAwgn(sig, sigmaPerDim, rng) {
  for (let i = 0; i < sig.re.length; i++) {
    sig.re[i] += sigmaPerDim * rng.randn();
    sig.im[i] += sigmaPerDim * rng.randn();
  }
}

export function magDb(re, im) {
  return 10 * Math.log10(re * re + im * im + 1e-15);
}
