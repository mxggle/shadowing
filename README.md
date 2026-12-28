<div align="center">

<img src="src-tauri/icons/icon.png" width="112" height="112" alt="Shadowing app icon">

<h1>Shadowing</h1>

<p><strong>Hear your voice right next to a native speaker’s.</strong></p>
<p>A free, open-source desktop app for language shadowing. Loop a sentence, record yourself, and compare your voice with the original.</p>

<p><b>English</b> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.ja.md">日本語</a></p>

<p>
  <a href="https://github.com/mxggle/shadowing/releases/latest"><img src="https://img.shields.io/github/v/release/mxggle/shadowing?style=flat-square&label=release" alt="Latest release"></a>
  <a href="https://github.com/mxggle/shadowing/releases/latest/download/Shadowing-macos-arm64.dmg"><img src="https://img.shields.io/badge/macOS-Apple%20Silicon-24292f?style=flat-square&logo=apple&logoColor=white" alt="Download for macOS Apple Silicon"></a>
  <a href="https://github.com/mxggle/shadowing/releases/latest/download/Shadowing-windows-x64-setup.exe"><img src="https://img.shields.io/badge/Windows-x64-2563eb?style=flat-square" alt="Download for Windows x64"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/mxggle/shadowing?style=flat-square" alt="MIT license"></a>
</p>

<p><a href="https://shadowing.nihongo.day/en">Official website</a> · <a href="https://shadowing.nihongo.day/en#try">Try in your browser</a> · <a href="https://shadowing.nihongo.day/plugins">Plugin directory</a> · <a href="https://github.com/mxggle/shadowing/releases/latest">Releases</a></p>

<p><sub>Mac: not Apple-notarized · Windows: installer not code-signed. See installation notes below.</sub></p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/shots/hero-dark.webp">
  <img src="site/shots/hero-light.webp" alt="Shadowing app showing a Japanese conversation and aligned waveforms for the original and a learner’s recording" width="860">
</picture>

</div>

Use your own audio to practice Japanese, English, or any other language. The core player, recording, replay and practice history work without an account, plugins, or an API key. Subtitles, transcription, and AI are optional. The app interface supports English, Simplified Chinese, Traditional Chinese, Japanese and Korean, follows your system language, and can be changed in Settings.

## Get started

1. Download the installer for your system from the badges above. Check the [installation notes](#install) first.
2. Open an audio folder or a bundled sample. Select a sentence, or set an A–B loop if you are practicing without subtitles.
3. Press `M` or the microphone button by a sentence to record. Listen to the original and your recording together or separately.

## Screenshots

<table>
  <tr>
    <td width="50%" align="center">
      <b>Record and compare</b><br>
      <picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/shots/take-dark.webp">
  <img src="site/shots/take-light.webp" alt="Two aligned voice waveforms showing relative timing">
</picture>
    </td>
    <td width="50%" align="center">
      <b>Understand a sentence</b><br>
      <picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/shots/explain-dark.webp">
  <img src="site/shots/explain-light.webp" alt="Expanded translation and grammar explanation for a Japanese sentence">
</picture>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <b>Practice a whole section</b><br>
      <picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/shots/reading-dark.webp">
  <img src="site/shots/reading-light.webp" alt="Full-section recording with individual sentence comparisons">
</picture>
    </td>
    <td width="50%" align="center" valign="top">
      <b>Track your progress</b><br>
      <picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/shots/practice-dark.webp">
  <img src="site/shots/practice-light.webp" alt="Practice history with daily progress chart and calendar">
</picture>
    </td>
  </tr>
</table>

<sub>Representative UI previews from the official website (Simplified Chinese interface; other interface languages are also supported). They include demo screens from earlier versions and were not freshly captured from v0.34.1; layout may differ from the latest release.</sub>

## Shadow recording

- **Record any sentence**: click the mic next to a sentence (or press `M`), say it, and compare with the original.
  No headphones needed: the original that leaks from the speakers into the mic is removed afterwards, leaving only your voice.
- **Two ways to shadow**: *listen, then speak* (the sentence plays, then it's your turn), or *speak along* (talk over
  the original as it plays). Recording stops by itself when you finish.
- **See where you differ**: your waveform sits under the original's, lined up, with how much faster or slower you were,
  or how many seconds you lagged behind. Play the two together to hear whether you're in sync, or click a waveform to play from there.
- **Keep going**: *continuous* recording starts the next take as soon as one ends; press Space to keep the take you like.
- **Read a whole section** (`⇧M`): read a full dialog or the whole text in one go, on your own or along with the
  original. It's split back into sentences afterwards, each one comparable with the original. Or drill sentence by
  sentence, with as many takes per sentence as you choose.
- Every take you keep is saved (in continuous recording and drills, that's the take you pick or the last one).
  While the audio plays, your recordings unfold under each sentence like lyrics.
- With AirPods or other Bluetooth headphones, it records with the Mac's built-in mic so your headphones keep full audio quality.

## Plugins

Sentence practice, recording, replay and history work with no plugins. Plugins are optional and not installed by default. In **Settings → Plugins**, choose a plugin and confirm its installation, or unzip a trusted package and use **Install from folder**. You can disable, enable, update or remove any installed plugin. Removal preserves practice history, settings and plugin data.

Three independent packages require version 0.34.1 or later. Install **Role-play** to choose a role under **Shadow** on a transcript with at least two lines. Install **Pitch comparison** for the Pitch view of a recorded sentence with text. Install **Listen across tracks** to search subtitles from the sidebar once you open a folder.

Existing subtitle plugins include the following.

- **Japanese furigana** adds reading annotations to Japanese subtitles; see the [plugin directory](https://shadowing.nihongo.day/plugins) for compatibility and details.

- **Casual contractions** expands common English and Japanese forms under the text, such as “we’re → we are” and “やっちゃった → やってしまった”. It reads subtitles offline.
- **Summary and mind map** adds **Five useful expressions** in version 0.2.0. Open it from the subtitles’ ⋯ menu to get up to five quotes with situations and variations. Click a quote to hear its source sentence. The app sends the subtitles to your configured Explanations AI service and keeps the key private.

## Import from a link (plugins)

- After installing an importer, copy a link and press `⌘V` in the app. Pick the subtitles and a folder to download into.
  - **Podcast import**: an Apple Podcasts episode or show link, a show's RSS feed, or a link to the audio file. For a whole
    show you pick the episode. You get the original audio, and the show's own subtitles when its feed has them
    (most podcasts don't; transcribe after importing).
  - **YouTube import**: the original m4a audio track (not re-encoded) and the human-made subtitles when there are any,
    or the picture too.
- Settings → Plugins lists the plugins in the [plugin directory](https://shadowing.nihongo.day/plugins),
  where you can confirm installation or update a plugin. With an importer installed, the import sheet can suggest another for an unsupported link.
  A plugin is installed only when its download matches the size and SHA-256 in the directory. The zips are also attached to each
  [release](https://github.com/mxggle/shadowing/releases/latest) for Settings → Plugins → Install from folder. To write your own, see [docs/plugin-dev.md](docs/plugin-dev.md).
- Some plugins run programs on your computer. Only install plugins you trust, and only download content you have the right to use.

## Player

- Open a folder and browse its audio. Change speed without changing pitch (0.5–2.0×), loop A–B or a single sentence,
  and pick up where you left off. Decoding, time-stretching, looping and output all run natively in Rust, so loops are seamless.
- Play order: in order, repeat all, repeat one, or stop when a track ends.

## Subtitles

- Import SRT / VTT (a subtitle file with the same name next to the audio is picked up automatically), or transcribe
  on your Mac (Whisper, Apple Silicon) or with a cloud service (Groq, OpenAI, or any compatible server; the only option on Windows).
  Sentence boundaries snap to real pauses, speakers in a dialog are told apart, and words the transcriber wasn't sure of are underlined.
- Click a sentence to play from there; `[` `]` move between sentences, `{` `}` between dialog sections.
- Fix the subtitles: edit a sentence, split or merge sentences, find and replace, or get AI proofreading suggestions
  that you confirm one by one. Edits are stored in the app and never written back to your subtitle files.

## Understand a sentence

- **Explain this sentence**: a translation, the sentence broken into chunks with the meaning (and grammar, when it matters)
  of each, and the tone to aim for when you shadow it. Answers are saved.
- Uses the AI you set up: OpenAI, Anthropic, Gemini, DeepSeek, OpenRouter, Ollama, LM Studio, any compatible server,
  or sign in with your ChatGPT plan.

## Add to Anki

- In a sentence's "…" menu, "Add to Anki" makes a card from its audio, its text and the saved explanation, in the
  "Shadowing" deck. Needs Anki for desktop open with the AnkiConnect add-on (code 2055492159); it only talks to Anki on
  this computer.

## Practice log

- Today, the last 7 days and all-time practice time, with a daily goal and a streak. Only real practice counts:
  playing, recording, and the moments you pause to shadow or read an explanation.

## Install

**macOS** (Apple Silicon, macOS 11 or later): download the `.dmg` from [Releases](https://github.com/mxggle/shadowing/releases/latest), open it and drag
Shadowing into Applications. After that, the app offers new versions itself and updates in one click.

The app isn't notarized by Apple, so macOS blocks it when it's downloaded from a browser, sometimes saying it's "damaged".
This line downloads the latest version again, installs it into Applications and opens it (it changes no system settings;
the script is [site/install.sh](site/install.sh)):

```bash
curl -fsSL https://shadowing.nihongo.day/install.sh | bash
```

If you already dragged it into Applications, removing the quarantine flag is enough:
`xattr -dr com.apple.quarantine /Applications/Shadowing.app`.

**Windows** (64-bit Windows 10 or 11): download `Shadowing-windows-x64-setup.exe` from [Releases](https://github.com/mxggle/shadowing/releases/latest) and run it.
It installs for your user, without admin rights, and updates itself the same way. The installer isn't code-signed yet, so
SmartScreen stops it at first: click "More info", then "Run anyway". On Windows, transcription uses a cloud service.

## Build from source

You need Rust, Node.js and cmake (for whisper.cpp):

```bash
brew install cmake
npm install
npm run app          # run in development mode
npx tauri build --bundles app   # build the .app
```

Other commands:

```bash
npm run check        # tsc + vite build + vitest + cargo fmt / clippy / test
npm run dev          # browser + mock backend, for UI work only
npm run smoke -- <folder>   # build a debug app and run the in-app self-test (make test audio with scripts/make-fixtures.sh)
```

## Privacy

- The app can only open folders you choose in the open dialog, plus its built-in samples.
- No telemetry and no account. The app itself goes online only for:
  - **updates**: at launch it reads the latest release's `latest.json` on GitHub;
  - **feedback you send**: when you write feedback in the app (Settings → Version → Feedback, or "Send Feedback…" in the
    app menu on Mac) and press Send, the text, your optional contact, the app version, system and interface language and,
    if you leave "Attach diagnostics" ticked, the diagnostics (macOS or Windows version, chip, memory, which transcription and
    explanation service and model, installed plugins; never keys, files or recordings) and any screenshots you attach go to
    shadowing.nihongo.day and are kept as an issue in the developer's private GitHub repository. The problem itself may be
    tracked publicly in this repository's issues with your contact and other personal details removed; contact,
    diagnostics and screenshots are never made public;
  - **AI you set up**: transcription uploads the audio to the service you chose, and explanations and proofreading send
    the sentences to the model you chose. With on-device options (Whisper, Ollama, LM Studio) nothing leaves your Mac.
    Settings says where each feature sends its content. All requests are made from Rust, not from the web view;
  - **models**: the on-device transcription and speaker models download from Hugging Face the first time you need them,
    at pinned versions with SHA-256 checks;
  - **the plugin list**: Settings → Plugins, and pasting a link no installed plugin takes, read the plugin directory
    (shadowing.nihongo.day/plugins.json); installing downloads the plugin's zip from GitHub Releases.
- **Plugins** may include programs that do their own networking. The app reads exercise plans locally. The YouTube plugin talks to YouTube and,
  on first use, downloads yt-dlp and QuickJS from GitHub (checksums verified), then checks for a newer yt-dlp at most once a day.
  The podcast plugin asks Apple's public iTunes lookup for a show's feed (for Apple Podcasts links), reads the feed and
  downloads the episode and its subtitles from wherever the show is hosted.
  Plugin programs run with your user account's permissions and could read and write your files, so only install plugins you trust.
  The import plugins write only to their own data folder and to a staging folder, and the app checks the files there
  before moving them into your folder.
- API keys and sign-in tokens are stored only on your computer: on macOS in a file in the app's own data folder that only your user account can read (it isn't encrypted; the Keychain asked for your password again after every update), on Windows in Credential Manager. Settings and the interface only ever see a hint like `sk-…abcd`.

## Third-party

- [whisper.cpp](https://github.com/ggml-org/whisper.cpp) (MIT) and the OpenAI Whisper models (MIT);
- the [3D-Speaker](https://github.com/modelscope/3D-Speaker) CAM++ speaker model (Apache-2.0), run with [tract](https://github.com/sonos/tract);
- symphonia, cpal, rubato, signalsmith-stretch and other audio libraries, see `src-tauri/Cargo.toml`;
- the YouTube plugin uses [yt-dlp](https://github.com/yt-dlp/yt-dlp) (Unlicense) and [QuickJS-ng](https://github.com/quickjs-ng/quickjs) (MIT), downloaded on first use; the podcast plugin reads feeds with [roxmltree](https://github.com/RazrFalcon/roxmltree) (MIT / Apache-2.0);
- the bundled sample recordings and texts are in the public domain; sources are in [src-tauri/samples/README.md](src-tauri/samples/README.md).

## License

[MIT](LICENSE)
