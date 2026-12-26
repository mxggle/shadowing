//! 音高对照: a take's pitch, the original's and yours at the same moments, for
//! drawing yours over the original's a character at a time (src/lib/pitch.ts).
//! Each voice is in semitones around its own median, so a man shadowing a
//! woman (or a lower day) compares by its rises and falls, not its height.
//! Worked out when first asked for (a take never changes) and kept a while.

mod align;
mod pyin;

use super::playback;
use super::saved::{self, Take};
use super::take::{convert, RATE};
use serde::Serialize;
use std::path::Path;
use std::sync::Mutex;

/// Pitch frames per second.
const PER_SEC: f64 = pyin::RATE as f64 / pyin::HOP as f64;
/// Pitches looked for (Hz): a low man's voice to a high woman's. Searching only
/// around the voice found would leave more of it unvoiced (librosa's pYIN calls
/// fewer frames voiced over a narrower range); slips an octave away are dropped instead.
const ANY: (f32, f32) = (60.0, 600.0);
/// Shorter voiced runs (frames) are dropped: a click or a breath, not a syllable.
const MIN_RUN: usize = 6;
/// Further from the voice's median than this (semitones) is a slip, not speech.
const MAX_SEMITONES: f32 = 12.0;
/// Takes kept worked out.
const KEPT: usize = 24;

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Pitch {
    /// Seconds between values.
    pub hop: f64,
    /// The original from its first sound (`Take::original.0`): semitones around
    /// its median, None where it isn't voiced.
    pub original: Vec<Option<f32>>,
    /// Yours at each of those moments (where your voice lines up with the original's).
    pub mine: Vec<Option<f32>>,
    /// Where those moments are in your voice: seconds from `Take::mine.0`.
    pub at: Vec<f32>,
    /// Each voice's median pitch (Hz; 0 for none).
    pub hz: (f32, f32),
}

/// Both voices at 16 kHz.
pub fn analyse(original: &[f32], mine: &[f32]) -> Pitch {
    let (o, ho) = semitones(original);
    let (m, hm) = semitones(mine);
    let at = align::align(original, mine, o.len());
    let pick = |j: f64| m.get(j.round().max(0.0) as usize).copied().flatten();
    Pitch {
        hop: 1.0 / PER_SEC,
        mine: at.iter().map(|&j| pick(j)).collect(),
        at: at.iter().map(|&j| round(j / PER_SEC, 100.0)).collect(),
        original: o,
        hz: (ho.round(), hm.round()),
    }
}

fn round(x: f64, by: f64) -> f32 {
    ((x * by).round() / by) as f32
}

/// Semitones around the voice's median (None where unvoiced), and that median in Hz.
fn semitones(x: &[f32]) -> (Vec<Option<f32>>, f32) {
    let hz = pyin::track(x, ANY.0, ANY.1);
    let Some(centre) = median(&hz) else {
        return (vec![None; hz.len()], 0.0);
    };
    let st = hz
        .iter()
        .map(|f| {
            f.map(|f| 12.0 * (f / centre).log2())
                .filter(|s| s.abs() <= MAX_SEMITONES)
        })
        .collect();
    (smooth(st), centre)
}

fn median(hz: &[Option<f32>]) -> Option<f32> {
    let mut v: Vec<f32> = hz.iter().flatten().copied().collect();
    v.sort_by(f32::total_cmp);
    v.get(v.len() / 2).copied()
}

/// Each voiced run median-filtered (7 frames), short ones dropped, to 0.1 semitone.
fn smooth(st: Vec<Option<f32>>) -> Vec<Option<f32>> {
    let mut out = vec![None; st.len()];
    let mut i = 0;
    while i < st.len() {
        if st[i].is_none() {
            i += 1;
            continue;
        }
        let j = (i..st.len()).find(|&j| st[j].is_none()).unwrap_or(st.len());
        if j - i >= MIN_RUN {
            let run: Vec<f32> = st[i..j].iter().flatten().copied().collect();
            for k in 0..run.len() {
                let mut w: Vec<f32> = run[k.saturating_sub(3)..(k + 4).min(run.len())].to_vec();
                w.sort_by(f32::total_cmp);
                out[i + k] = Some(round(w[w.len() / 2] as f64, 10.0));
            }
        }
        i = j;
    }
    out
}

static KEPT_TAKES: Mutex<Vec<(String, Pitch)>> = Mutex::new(Vec::new());

/// A take's pitch (worked out the first time).
pub fn of_take(root: &Path, audio: &str, id: &str) -> Result<Pitch, String> {
    let key = format!("{audio}\n{id}");
    if let Some((_, p)) = KEPT_TAKES
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .iter()
        .find(|(k, _)| *k == key)
    {
        return Ok(p.clone());
    }
    let take = saved::list(root, audio)
        .into_iter()
        .find(|t| t.id == id)
        .ok_or(saved::take_gone())?;
    let p = of_sound(&take, &playback::sound(root, audio, &take)?);
    let mut kept = KEPT_TAKES.lock().unwrap_or_else(|e| e.into_inner());
    kept.retain(|(k, _)| *k != key);
    if kept.len() >= KEPT {
        kept.remove(0);
    }
    kept.push((key, p.clone()));
    Ok(p)
}

/// From the take's file: the original on the left lane, you on the right.
fn of_sound(take: &Take, (left, right): &(Vec<f32>, Vec<f32>)) -> Pitch {
    let cut = |x: &[f32], (a, b): (f64, f64)| {
        let at = |s: f64| ((s * RATE as f64).round().max(0.0) as usize).min(x.len());
        convert(&x[at(a)..at(b).max(at(a))], RATE, pyin::RATE as u32)
    };
    analyse(&cut(left, take.original), &cut(right, take.mine))
}

#[cfg(test)]
mod tests;
