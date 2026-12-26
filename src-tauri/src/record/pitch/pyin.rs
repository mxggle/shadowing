//! Probabilistic YIN (Mauch & Dixon 2014), the way librosa 1.0's `pyin` does it:
//! each 10 ms frame's YIN dips become pitch candidates, weighted over a spread
//! of thresholds, then the likeliest path through pitch and voicing (Viterbi)
//! is kept, so one frame's octave slip or a stray dip in a pause doesn't make
//! it into the curve.

use realfft::RealFftPlanner;

pub const RATE: f32 = 16_000.0;
/// 10 ms.
pub const HOP: usize = 160;
const FRAME: usize = 1024;
/// Room for the frame's whole autocorrelation.
const FFT: usize = 2 * FRAME;
/// Pitch states, a tenth of a semitone apart (fewer would make unvoiced likelier).
const PER_SEMITONE: f32 = 10.0;
/// The furthest a voice moves in a frame, in states: ±2 semitones, as librosa has
/// it (a window of 4 semitones from its 35.92 octaves a second).
const MAX_STEP: usize = 20;
const SWITCH: f32 = 0.01;
const NO_TROUGH: f32 = 0.01;
const THRESHOLDS: usize = 100;
const BOLTZMANN: f32 = 2.0;
/// Frames this much quieter than the loudest are left unvoiced (room noise, what's left of an echo).
const QUIET: f32 = 0.01;

/// The pitch (Hz) of each frame, centred every `HOP` samples of `x` (16 kHz);
/// None where unvoiced. Only pitches from `fmin` to `fmax` are looked for.
pub fn track(x: &[f32], fmin: f32, fmax: f32) -> Vec<Option<f32>> {
    let fmin = fmin.max(RATE / (FRAME - 2) as f32);
    let (lo, hi) = (
        (RATE / fmax).floor().max(2.0) as usize,
        ((RATE / fmin).ceil() as usize).min(FRAME - 2),
    );
    let bins = (12.0 * PER_SEMITONE * (fmax / fmin).log2()).floor() as usize + 1;
    let frames = 1 + x.len() / HOP;
    let beta = beta_probs();
    let mut fft = Corr::new();
    let loud = (0..frames).map(|f| rms(&frame(x, f))).fold(0.0, f32::max);
    let obs: Vec<Vec<f32>> = (0..frames)
        .map(|f| {
            let y = frame(x, f);
            let mut o = vec![0.0; bins];
            if loud > 0.0 && rms(&y) >= loud * QUIET {
                for (period, p) in candidates(&fft.cmndf(&y, hi + 2), lo, hi, &beta) {
                    let b = 12.0 * PER_SEMITONE * (RATE / period / fmin).log2();
                    o[(b.round().max(0.0) as usize).min(bins - 1)] += p;
                }
            }
            o
        })
        .collect();
    viterbi(&obs)
        .into_iter()
        .map(|s| s.map(|b| fmin * 2f32.powf(b as f32 / (12.0 * PER_SEMITONE))))
        .collect()
}

/// `FRAME` samples centred on frame `f` (zeros past either end).
fn frame(x: &[f32], f: usize) -> Vec<f32> {
    let start = (f * HOP) as isize - (FRAME / 2) as isize;
    (0..FRAME as isize)
        .map(|i| {
            let k = start + i;
            if k < 0 {
                0.0
            } else {
                x.get(k as usize).copied().unwrap_or(0.0)
            }
        })
        .collect()
}

fn rms(y: &[f32]) -> f32 {
    (y.iter().map(|v| v * v).sum::<f32>() / y.len() as f32).sqrt()
}

/// YIN's cumulative mean normalised difference over the whole frame, from its autocorrelation.
struct Corr {
    forward: std::sync::Arc<dyn realfft::RealToComplex<f32>>,
    inverse: std::sync::Arc<dyn realfft::ComplexToReal<f32>>,
}

impl Corr {
    fn new() -> Self {
        let mut p = RealFftPlanner::<f32>::new();
        Self {
            forward: p.plan_fft_forward(FFT),
            inverse: p.plan_fft_inverse(FFT),
        }
    }

    /// d′(τ) for τ in 0..`n`, with d(τ) = 2·(r(0) − r(τ)) − Σ_{m<τ} y(m)².
    fn cmndf(&mut self, y: &[f32], n: usize) -> Vec<f32> {
        let mut b = self.forward.make_input_vec();
        b[..FRAME].copy_from_slice(y);
        let mut spectrum = self.forward.make_output_vec();
        let _ = self.forward.process(&mut b, &mut spectrum);
        for c in &mut spectrum {
            *c = (c.norm_sqr() / FFT as f32).into();
        }
        let mut r = self.inverse.make_output_vec();
        let _ = self.inverse.process(&mut spectrum, &mut r);
        let mut out = vec![1.0; n];
        let (mut head, mut total) = (0.0, 0.0);
        for tau in 1..n {
            head += y[tau - 1] * y[tau - 1];
            let d = (2.0 * (r[0] - r[tau]) - head).max(0.0);
            total += d;
            out[tau] = if total > 0.0 {
                d * tau as f32 / total
            } else {
                1.0
            };
        }
        out
    }
}

/// The probability that each threshold is the right one: a beta(2, 18)
/// distribution over 0–1 (mean 0.1), split into `THRESHOLDS` steps.
fn beta_probs() -> Vec<f32> {
    // Its CDF for these whole-number parameters: 1 − (1−x)¹⁹ − 19x(1−x)¹⁸.
    let cdf = |x: f32| 1.0 - (1.0 - x).powi(19) - 19.0 * x * (1.0 - x).powi(18);
    (0..THRESHOLDS)
        .map(|i| cdf((i + 1) as f32 / THRESHOLDS as f32) - cdf(i as f32 / THRESHOLDS as f32))
        .collect()
}

/// (period in samples, probability) for each dip of `d` between `lo` and `hi`.
fn candidates(d: &[f32], lo: usize, hi: usize, beta: &[f32]) -> Vec<(f32, f32)> {
    let dips: Vec<usize> = (lo..=hi.min(d.len() - 2))
        .filter(|&t| {
            if t == lo {
                d[t] < d[t + 1]
            } else {
                d[t] < d[t - 1] && d[t] <= d[t + 1]
            }
        })
        .collect();
    if dips.is_empty() {
        return Vec::new();
    }
    let mut p = vec![0.0f32; dips.len()];
    for (i, b) in beta.iter().enumerate() {
        let threshold = (i + 1) as f32 / THRESHOLDS as f32;
        let below: Vec<usize> = (0..dips.len())
            .filter(|&k| d[dips[k]] < threshold)
            .collect();
        let n = below.len() as f32;
        // Earlier dips (higher pitches) are likelier: a Boltzmann prior over their order.
        let norm = (1.0 - (-BOLTZMANN).exp()) / (1.0 - (-BOLTZMANN * n).exp());
        for (rank, &k) in below.iter().enumerate() {
            p[k] += b * norm * (-BOLTZMANN * rank as f32).exp();
        }
    }
    // Thresholds no dip goes under still count a little for the deepest one.
    let deepest = (0..dips.len())
        .min_by(|&a, &b| d[dips[a]].total_cmp(&d[dips[b]]))
        .unwrap_or(0);
    let unreached = ((d[dips[deepest]] * THRESHOLDS as f32).floor() as usize).min(THRESHOLDS);
    p[deepest] += NO_TROUGH * beta[..unreached].iter().sum::<f32>();
    dips.iter()
        .zip(p)
        .filter(|(_, p)| *p > 0.0)
        .map(|(&t, p)| {
            // Between samples: the parabola through the dip and its neighbours.
            let (a, b, c) = (d[t - 1], d[t], d[t + 1]);
            let curve = a + c - 2.0 * b;
            let shift = if curve.abs() > ((c - a) / 2.0).abs() {
                -(c - a) / 2.0 / curve
            } else {
                0.0
            };
            (t as f32 + shift, p)
        })
        .collect()
}

/// The likeliest pitch state (None: unvoiced) for each frame, given each frame's
/// voiced probability per state. Pitch moves at most `MAX_STEP` a frame, more
/// likely a little than a lot; voicing switches with probability `SWITCH`.
fn viterbi(obs: &[Vec<f32>]) -> Vec<Option<usize>> {
    let Some(bins) = obs.first().map(Vec::len) else {
        return Vec::new();
    };
    let w = MAX_STEP;
    let tri: Vec<f32> = (0..=2 * w)
        .map(|k| 1.0 - (k as f32 - w as f32).abs() / (w + 1) as f32)
        .collect();
    // Each state's moves sum to one, fewer of them at the ends.
    let norm: Vec<f32> = (0..bins)
        .map(|b| {
            (0..=2 * w)
                .filter(|&k| (b + k).checked_sub(w).is_some_and(|j| j < bins))
                .map(|k| tri[k])
                .sum::<f32>()
                .ln()
        })
        .collect();
    let ln_tri: Vec<f32> = tri.iter().map(|v| v.ln()).collect();
    let (stay, switch) = ((1.0 - SWITCH).ln(), SWITCH.ln());
    let ln = |p: f32| if p > 0.0 { p.ln() } else { f32::NEG_INFINITY };
    // States 0..bins voiced, bins..2·bins unvoiced (keeping the pitch it would have); any to start with.
    let mut score = vec![-((2 * bins) as f32).ln(); 2 * bins];
    let mut back: Vec<Vec<u16>> = Vec::with_capacity(obs.len());
    for (t, o) in obs.iter().enumerate() {
        let voiced = o.iter().sum::<f32>().min(1.0);
        let here = |s: usize| {
            if s < bins {
                ln(o[s])
            } else {
                ln((1.0 - voiced) / bins as f32)
            }
        };
        if t == 0 {
            for (s, v) in score.iter_mut().enumerate() {
                *v += here(s);
            }
            back.push((0..2 * bins as u16).collect());
            continue;
        }
        let mut next = vec![f32::NEG_INFINITY; 2 * bins];
        let mut from = vec![0u16; 2 * bins];
        for to in 0..2 * bins {
            let (tb, tv) = (to % bins, to < bins);
            let mut best = (f32::NEG_INFINITY, 0);
            for (k, near) in ln_tri.iter().enumerate() {
                let Some(b) = (tb + w).checked_sub(k).filter(|&b| b < bins) else {
                    continue;
                };
                let step = near - norm[b];
                for v in [true, false] {
                    let s = if v { b } else { b + bins };
                    let cand = score[s] + step + if v == tv { stay } else { switch };
                    if cand > best.0 {
                        best = (cand, s);
                    }
                }
            }
            next[to] = best.0 + here(to);
            from[to] = best.1 as u16;
        }
        score = next;
        back.push(from);
    }
    let mut s = (0..2 * bins)
        .max_by(|&a, &b| score[a].total_cmp(&score[b]))
        .unwrap_or(bins);
    let mut out = vec![None; obs.len()];
    for t in (0..obs.len()).rev() {
        out[t] = (s < bins).then_some(s);
        s = back[t][s] as usize;
    }
    out
}
