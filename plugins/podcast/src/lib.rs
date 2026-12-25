//! Podcast import: what a pasted link points to (an Apple Podcasts episode, a
//! feed, or the audio file itself), reading the feed, and the transcript the
//! feed links (`podcast:transcript`) as a subtitle the app can read.
//!
//! No networking here: the caller fetches the URLs these functions name and
//! hands back the bytes, so all of it is tested with fixed samples.

pub mod apple;
pub mod episode;
pub mod feed;
pub mod link;
pub mod transcript;
pub mod words;
