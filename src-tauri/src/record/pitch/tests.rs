use super::*;

const SR: f32 = pyin::RATE;

/// A voice-like tone: `f0` and its harmonics, `strong` times louder at the second.
fn voice(f0: f32, secs: f32, strong: f32) -> Vec<f32> {
    (0..(secs * SR) as usize)
        .map(|i| {
            let t = i as f32 / SR;
            (1..=8)
                .map(|h| {
                    let a = if h == 2 { strong } else { 1.0 } / h as f32;
                    a * (std::f32::consts::TAU * f0 * h as f32 * t).sin()
                })
                .sum::<f32>()
                * 0.2
        })
        .collect()
}

fn silence(secs: f32) -> Vec<f32> {
    vec![0.0; (secs * SR) as usize]
}

fn noise(secs: f32) -> Vec<f32> {
    let mut s = 12345u32;
    (0..(secs * SR) as usize)
        .map(|_| {
            s ^= s << 13;
            s ^= s >> 17;
            s ^= s << 5;
            (s as f32 / u32::MAX as f32 - 0.5) * 0.3
        })
        .collect()
}

fn frames(from: f32, to: f32) -> std::ops::Range<usize> {
    (from * PER_SEC as f32) as usize..(to * PER_SEC as f32) as usize
}

#[test]
fn finds_the_pitch_of_a_voice() {
    let hz = pyin::track(&voice(200.0, 0.6, 1.0), ANY.0, ANY.1);
    for f in frames(0.1, 0.5) {
        let got = hz[f].expect("voiced");
        assert!(
            (12.0 * (got / 200.0).log2()).abs() < 0.3,
            "frame {f}: {got} Hz"
        );
    }
}

#[test]
fn a_strong_second_harmonic_is_not_taken_for_the_pitch() {
    let hz = pyin::track(&voice(110.0, 0.6, 2.5), ANY.0, ANY.1);
    let got = median(&hz[frames(0.1, 0.5)]).unwrap();
    assert!((got - 110.0).abs() < 3.0, "{got} Hz, not 220");
}

#[test]
fn silence_and_noise_have_no_pitch() {
    assert!(pyin::track(&silence(0.5), ANY.0, ANY.1)
        .iter()
        .all(Option::is_none));
    let n = pyin::track(&noise(0.5), ANY.0, ANY.1);
    assert!(n.iter().flatten().count() * 10 < n.len(), "mostly unvoiced");
}

#[test]
fn a_glide_rises() {
    // 150 → 300 Hz over a second.
    let x: Vec<f32> = {
        let mut phase = 0.0f32;
        (0..SR as usize)
            .map(|i| {
                phase += std::f32::consts::TAU * (150.0 + 150.0 * i as f32 / SR) / SR;
                (phase.sin() + 0.5 * (2.0 * phase).sin()) * 0.3
            })
            .collect()
    };
    let hz = pyin::track(&x, ANY.0, ANY.1);
    let (a, b) = (
        median(&hz[frames(0.1, 0.3)]).unwrap(),
        median(&hz[frames(0.7, 0.9)]).unwrap(),
    );
    assert!(a < 210.0 && b > 240.0, "{a} → {b}");
}

#[test]
fn smoothing_drops_blips_and_keeps_runs() {
    let mut st = vec![None; 20];
    st[2] = Some(5.0); // a blip
    for v in st.iter_mut().skip(8).take(10) {
        *v = Some(1.0);
    }
    st[12] = Some(9.0); // one frame off within a run
    let out = smooth(st);
    assert_eq!(out[2], None);
    assert!(out[8..18].iter().all(|v| *v == Some(1.0)));
}

/// A vowel: a pulse train at `f0` through two formants (Hz), as a voice is
/// (the formants say what's said, whatever the pitch).
fn vowel(f0: f32, formants: [f32; 2], secs: f32) -> Vec<f32> {
    let n = (secs * SR) as usize;
    let period = SR / f0;
    let mut x: Vec<f32> = (0..n)
        .map(|i| if (i as f32 % period) < 1.0 { 1.0 } else { 0.0 })
        .collect();
    for f in formants {
        let (r, th) = (
            (-std::f32::consts::PI * 100.0 / SR).exp(),
            std::f32::consts::TAU * f / SR,
        );
        let (mut y1, mut y2) = (0.0, 0.0);
        for v in &mut x {
            let y = *v + 2.0 * r * th.cos() * y1 - r * r * y2;
            (y2, y1) = (y1, y);
            *v = y;
        }
    }
    let peak = x.iter().fold(0.0f32, |m, v| m.max(v.abs())).max(1e-9);
    x.iter().map(|v| v / peak * 0.4).collect()
}

/// A room's quiet: not quite nothing.
fn hush(secs: f32) -> Vec<f32> {
    noise(secs).iter().map(|v| v * 0.002).collect()
}

const A: [f32; 2] = [800.0, 1200.0];
const I: [f32; 2] = [300.0, 2300.0];

/// You, lower (a man after a woman), slower and pausing longer, line up with the
/// original: its low /a/ and high /i/ meet yours. (Both voices start at their
/// first sound, as a take's do.)
#[test]
fn a_lower_slower_voice_lines_up_with_the_original() {
    let original = [
        vowel(220.0, A, 0.35),
        hush(0.15),
        noise(0.12),
        vowel(330.0, I, 0.35),
    ]
    .concat();
    let mine = [
        vowel(110.0, A, 0.45),
        hush(0.4),
        noise(0.15),
        vowel(165.0, I, 0.45),
    ]
    .concat();
    let p = analyse(&original, &mine);
    assert_eq!(
        (p.mine.len(), p.at.len()),
        (p.original.len(), p.original.len())
    );
    // Half low, half high: the median is somewhere in between.
    assert!(
        (215.0..340.0).contains(&p.hz.0) && (105.0..170.0).contains(&p.hz.1),
        "{:?}",
        p.hz
    );
    let (low, high) = (frames(0.12, 0.25), frames(0.7, 0.85));
    let mean = |v: &[Option<f32>], r: std::ops::Range<usize>| {
        let got: Vec<f32> = v[r].iter().flatten().copied().collect();
        assert!(got.len() > 5, "voiced");
        got.iter().sum::<f32>() / got.len() as f32
    };
    // A fifth up in both voices.
    let rise = |v: &[Option<f32>]| mean(v, high.clone()) - mean(v, low.clone());
    assert!(
        (rise(&p.original) - 7.0).abs() < 0.6,
        "{}",
        rise(&p.original)
    );
    assert!((rise(&p.mine) - 7.0).abs() < 0.6, "{}", rise(&p.mine));
    // The original's /a/ is where yours is (to 0.45 s), and its /i/ (from 1.0 s).
    let at = |secs: f64| p.at[(secs * PER_SEC) as usize];
    assert!((0.0..0.45).contains(&at(0.18)), "{}", at(0.18));
    assert!((1.0..1.45).contains(&at(0.78)), "{}", at(0.78));
}

/// Manual, on real takes: `SHADOWING_AUDIO=<audio file> cargo test --release real_pitch -- --ignored --nocapture`
/// prints each of its takes' median pitch, how much of the original's voiced time yours
/// is heard in, how alike the two curves are, and how long it took.
#[test]
#[ignore]
fn real_pitch() {
    let root = std::env::var_os("SHADOWING_DATA_DIR")
        .map(std::path::PathBuf::from)
        .unwrap_or_else(|| {
            std::path::PathBuf::from(std::env::var_os("HOME").expect("HOME"))
                .join("Library/Application Support/dev.shadowing.app")
        });
    let audio = std::env::var("SHADOWING_AUDIO").expect("SHADOWING_AUDIO");
    for take in saved::list(&root, &audio) {
        let started = std::time::Instant::now();
        let p = of_take(&root, &audio, &take.id).unwrap();
        let both: Vec<(f32, f32)> = p
            .original
            .iter()
            .zip(&p.mine)
            .filter_map(|(a, b)| Some(((*a)?, (*b)?)))
            .collect();
        let n = both.len().max(1) as f32;
        let (ma, mb) = (
            both.iter().map(|x| x.0).sum::<f32>() / n,
            both.iter().map(|x| x.1).sum::<f32>() / n,
        );
        let cov: f32 = both.iter().map(|x| (x.0 - ma) * (x.1 - mb)).sum();
        let spread = |f: fn(&(f32, f32)) -> f32, m: f32| {
            both.iter().map(|x| (f(x) - m).powi(2)).sum::<f32>().sqrt()
        };
        let heard = n / p.original.iter().flatten().count().max(1) as f32;
        let text: String = take.text.chars().take(16).collect();
        eprintln!(
            "{} {:?} {text}: {:?} Hz, heard {:.0}%, alike {:.2}, {} ms",
            take.id,
            take.mode,
            p.hz,
            heard * 100.0,
            cov / (spread(|x| x.0, ma) * spread(|x| x.1, mb)).max(1e-6),
            started.elapsed().as_millis()
        );
    }
}
