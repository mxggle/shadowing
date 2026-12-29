# Shadowing

**Hear your voice right next to a native speaker's.**

Shadowing is an app for macOS and Windows for practicing shadowing with your own audio: loop a sentence, say it with the speaker,
and see how your take lines up with the original. It works for Japanese, English or any other language.

[简体中文](README.zh-CN.md)

The player works fully without subtitles, models or API keys. Subtitles, transcription and AI are all optional.
The interface is in English, Simplified Chinese, Traditional Chinese, Japanese or Korean: it follows your system's language, and you can switch it in Settings.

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

Sentence practice, recording, replay and history work with no plugins. In **Settings → Plugins**, choose a plugin and confirm its installation, or unzip a trusted package and use **Install from folder**. You can disable, enable, update or remove any installed plugin. Removal preserves practice history, settings and plugin data.

Three independent packages require version 0.34.1 or later. Install **Role-play** to choose a role under **Shadow** on a transcript with at least two lines. Install **Pitch comparison** for the Pitch view of a recorded sentence with text. Install **Listen across tracks** to search subtitles from the sidebar once you open a folder.

Existing subtitle plugins include the following.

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
  [release](../../releases) for Settings → Plugins → Install from folder. To write your own, see [docs/plugin-dev.md](docs/plugin-dev.md).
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

**macOS** (Apple Silicon, macOS 11 or later): download the `.dmg` from [Releases](../../releases), open it and drag
Shadowing into Applications. After that, the app offers new versions itself and updates in one click.

The app isn't notarized by Apple, so macOS blocks it when it's downloaded from a browser, sometimes saying it's "damaged".
This line downloads the latest version again, installs it into Applications and opens it (it changes no system settings;
the script is [site/install.sh](site/install.sh)):

```bash
curl -fsSL https://shadowing.nihongo.day/install.sh | bash
```

If you already dragged it into Applications, removing the quarantine flag is enough:
`xattr -dr com.apple.quarantine /Applications/Shadowing.app`.

**Windows** (64-bit Windows 10 or 11): download `Shadowing-windows-x64-setup.exe` from [Releases](../../releases) and run it.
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

Shadowing is source-available under the [PolyForm Perimeter License 1.0.0](LICENSE).
You can read, use, change and share the code, at work too, but you can't use it to offer others a product that competes with Shadowing, even a free one.

- Versions up to and including v0.34.2 were released under the MIT License and stay under it.
- Everything in [plugins/](plugins/) is still [MIT](plugins/LICENSE), so you can start your own plugin from it.
- Third-party code, including `src-tauri/vendor/`, keeps its own license.

This is a summary; the [LICENSE](LICENSE) file is what applies.
