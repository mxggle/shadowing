//! Where in your voice each moment of the original is: dynamic time warping
//! over the two voices' spectra (MFCCs, from the speaker features), so a word
//! said later or slower than the original still lines up with it.

use super::pyin::HOP;
use crate::speakers::fbank::{log_mel, BINS};

/// MFCCs kept: 1–19 (the 0th is overall loudness, which says little about what's said).
const KEEP: usize = 19;
/// At most this many steps a voice: frames are averaged together beyond it.
const MAX_STEPS: usize = 1500;
/// How far a path may stray from the diagonal, as a share of each voice.
const BAND: f64 = 0.25;
/// A feature frame (400 samples) is centred this many pitch frames after it starts.
const CENTRE: f64 = (400.0 / 2.0) / HOP as f64;

/// For each of the original's `frames` pitch frames, the matching pitch frame of yours.
pub fn align(original: &[f32], mine: &[f32], frames: usize) -> Vec<f64> {
    let (a, b) = (mfcc(original), mfcc(mine));
    if a.is_empty() || b.is_empty() {
        return (0..frames).map(|f| f as f64).collect();
    }
    let pool = a.len().max(b.len()).div_ceil(MAX_STEPS).max(2);
    let (a, b) = (pooled(&a, pool), pooled(&b, pool));
    let map = warp(&a, &b);
    // Pitch frame f is centred where feature frame f − CENTRE is.
    (0..frames)
        .map(|f| {
            let i = ((f as f64 - CENTRE) / pool as f64).clamp(0.0, (map.len() - 1) as f64);
            let (lo, frac) = (i.floor() as usize, i.fract());
            let j = map[lo] + (map[(lo + 1).min(map.len() - 1)] - map[lo]) * frac;
            j * pool as f64 + (pool as f64 - 1.0) / 2.0 + CENTRE
        })
        .collect()
}

/// How far below the loudest a band's energy counts (natural log of 80 dB, as
/// librosa clips it): a studio's silent pause and a room's quiet one look alike.
const RANGE: f32 = 18.42;

/// MFCCs 1–`KEEP` of each 10 ms frame, each scaled to unit variance over the voice.
fn mfcc(x: &[f32]) -> Vec<[f32; KEEP]> {
    let mut mel = log_mel(x);
    let floor = mel
        .iter()
        .flatten()
        .fold(f32::NEG_INFINITY, |m, &v| m.max(v))
        - RANGE;
    for v in mel.iter_mut().flatten() {
        *v = v.max(floor);
    }
    let rows: Vec<[f32; KEEP]> = mel
        .iter()
        .map(|row| {
            let mut c = [0f32; KEEP];
            for (k, v) in c.iter_mut().enumerate() {
                let q = std::f32::consts::PI * (k + 1) as f32 / BINS as f32;
                *v = row
                    .iter()
                    .enumerate()
                    .map(|(n, m)| m * (q * (n as f32 + 0.5)).cos())
                    .sum();
            }
            c
        })
        .collect();
    let n = rows.len().max(1) as f32;
    let mut out = rows.clone();
    for k in 0..KEEP {
        let mean = rows.iter().map(|r| r[k]).sum::<f32>() / n;
        let sd = (rows.iter().map(|r| (r[k] - mean).powi(2)).sum::<f32>() / n)
            .sqrt()
            .max(1e-6);
        for r in &mut out {
            r[k] = (r[k] - mean) / sd;
        }
    }
    out
}

fn pooled(x: &[[f32; KEEP]], by: usize) -> Vec<[f32; KEEP]> {
    x.chunks(by)
        .map(|c| {
            let mut m = [0f32; KEEP];
            for r in c {
                for (v, x) in m.iter_mut().zip(r) {
                    *v += x / c.len() as f32;
                }
            }
            m
        })
        .collect()
}

/// For each step of `a`, the mean step of `b` the cheapest path pairs it with.
fn warp(a: &[[f32; KEEP]], b: &[[f32; KEEP]]) -> Vec<f64> {
    let (n, m) = (a.len(), b.len());
    let band = |i: usize| {
        let centre = i as f64 * (m - 1) as f64 / (n - 1).max(1) as f64;
        let r = BAND * m.max(n) as f64;
        (
            (centre - r).floor().max(0.0) as usize,
            ((centre + r).ceil() as usize).min(m - 1),
        )
    };
    let dist = |i: usize, j: usize| {
        a[i].iter()
            .zip(&b[j])
            .map(|(x, y)| (x - y).powi(2))
            .sum::<f32>()
            .sqrt()
    };
    let mut cost = vec![f32::INFINITY; n * m];
    for i in 0..n {
        let (lo, hi) = band(i);
        for j in lo..=hi {
            // Every step costs the same, diagonal or not (librosa's default: counting
            // the diagonal twice strays from it by a third of a second on real takes).
            let before = if i == 0 && j == 0 {
                0.0
            } else {
                let up = if i > 0 {
                    cost[(i - 1) * m + j]
                } else {
                    f32::INFINITY
                };
                let left = if j > 0 {
                    cost[i * m + j - 1]
                } else {
                    f32::INFINITY
                };
                let diag = if i > 0 && j > 0 {
                    cost[(i - 1) * m + j - 1]
                } else {
                    f32::INFINITY
                };
                up.min(left).min(diag)
            };
            cost[i * m + j] = before + dist(i, j);
        }
    }
    let (mut sums, mut counts) = (vec![0.0f64; n], vec![0u32; n]);
    let (mut i, mut j) = (n - 1, m - 1);
    loop {
        sums[i] += j as f64;
        counts[i] += 1;
        if i == 0 && j == 0 {
            break;
        }
        let at = |i: usize, j: usize| cost[i * m + j];
        (i, j) = if i == 0 {
            (0, j - 1)
        } else if j == 0 {
            (i - 1, 0)
        } else {
            let (d, u, l) = (at(i - 1, j - 1), at(i - 1, j), at(i, j - 1));
            if d <= u && d <= l {
                (i - 1, j - 1)
            } else if u <= l {
                (i - 1, j)
            } else {
                (i, j - 1)
            }
        };
    }
    sums.iter()
        .zip(&counts)
        .map(|(s, &c)| s / c.max(1) as f64)
        .collect()
}
