//! iOS only: the app's audio session. At launch it is `playback` (sound plays with the silent
//! switch on, nothing asks for the microphone); the first recording switches it to
//! `playAndRecord` with `defaultToSpeaker`, so the original keeps coming out of the speaker
//! rather than the earpiece. Asking for `playAndRecord` at launch made the simulator's output
//! unit wait for the Mac's microphone permission and abort the app (AURemoteIO RPC timeout).

use objc2_avf_audio::{
    AVAudioSession, AVAudioSessionCategoryOptions, AVAudioSessionCategoryPlayAndRecord,
    AVAudioSessionCategoryPlayback,
};
use objc2_foundation::NSString;
use std::sync::atomic::{AtomicBool, Ordering};

static RECORDING: AtomicBool = AtomicBool::new(false);

pub fn for_playback() {
    set(
        unsafe { AVAudioSessionCategoryPlayback },
        AVAudioSessionCategoryOptions::empty(),
    );
}

/// Before the microphone opens; once per run (switching back would cut the output each time).
pub fn for_recording() {
    if RECORDING.swap(true, Ordering::SeqCst) {
        return;
    }
    set(
        unsafe { AVAudioSessionCategoryPlayAndRecord },
        AVAudioSessionCategoryOptions::DefaultToSpeaker
            | AVAudioSessionCategoryOptions::AllowBluetoothA2DP,
    );
}

fn set(category: Option<&NSString>, options: AVAudioSessionCategoryOptions) {
    let Some(category) = category else {
        eprintln!("audio session: category missing");
        return;
    };
    let session = unsafe { AVAudioSession::sharedInstance() };
    if let Err(e) = unsafe { session.setCategory_withOptions_error(category, options) } {
        eprintln!("audio session: category not set: {e:?}");
    }
    if let Err(e) = unsafe { session.setActive_error(true) } {
        eprintln!("audio session: not activated: {e:?}");
    }
}
