<h1 align="center">
  <img src="assets/icon.svg" width="88" height="88" alt="Shadowing logo"><br>
  Shadowing
</h1>

<p align="center">
  <strong>Hear your voice alongside the original.</strong><br>
  Practice speaking with your own audio and video on macOS and Windows.
</p>

<p align="center">
  <a href="#install">Download</a> ·
  <a href="https://shadowing.nihongo.day/en#try">Try online</a> ·
  <a href="CHANGELOG.en.md">What's new</a> ·
  <a href="README.zh-CN.md">简体中文</a>
</p>

> **Commercial use** · From v0.35.0, **you may not use Shadowing to offer a competing product or service to others**, even for free. Non-competing commercial use is allowed. [License and exceptions](#license)

<p align="center">
  <picture>
    <source media="(max-width: 640px) and (prefers-color-scheme: dark)" srcset="site/shots/hero-crop-dark.webp">
    <source media="(max-width: 640px)" srcset="site/shots/hero-crop-light.webp">
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/hero-dark.webp">
    <img src="site/shots/hero-light.webp" width="100%" alt="A Japanese conversation in Shadowing. The original waveform sits above the learner’s recording, which trails it by 0.42 seconds.">
  </picture>
  <br>
  <em>In this take, the learner is 0.42 seconds behind. Play both voices together to hear where the gap opens up.</em>
</p>

## Try one sentence

Shadowing is free. You can practice in any language. The built-in English and Japanese samples work offline without an account, plugins or an API key.

1. Choose **Practice with the sample** during setup. Click a sentence to hear it.
2. Press `M` to record. By default, you hear the original first and speak when it’s your turn.
3. Press `P` to replay the comparison. Click either waveform to hear a tricky part again.
4. Press `]` for the next sentence or `?` to see all shortcuts.

## Install

| Platform | Latest download | Installation |
| --- | --- | --- |
| macOS 11+ · Apple Silicon | [Download .dmg](https://github.com/mxggle/shadowing/releases/latest/download/Shadowing-macos-arm64.dmg) | Open the disk image and drag Shadowing into Applications. |
| Windows 10 or 11 · x64 | [Download .exe](https://github.com/mxggle/shadowing/releases/latest/download/Shadowing-windows-x64-setup.exe) | Run the installer for your user account. No administrator rights required. |

Both versions offer in-app updates. The interface follows your system language, or you can choose English, Simplified Chinese, Traditional Chinese, Japanese or Korean in Settings.

<details>
<summary>Installation warnings and the optional macOS installer</summary>

The Mac app isn't notarized by Apple. If macOS reports that the app is “damaged,” you can review the [install script](site/install.sh) before running it. It downloads the latest release, checks the app signature, installs it in Applications and opens it.

```bash
curl -fsSL https://shadowing.nihongo.day/install.sh | bash
```

The Windows installer is unsigned, so SmartScreen may show a warning. Verify that you downloaded the installer from [Shadowing Releases](https://github.com/mxggle/shadowing/releases) before choosing **More info → Run anyway**.

</details>

## Features

### Find something to practice

- Open a folder of **local audio or video files**. Shadowing remembers your position in each file and picks up matching SRT, VTT and LRC subtitles automatically.
- Browse the **Library** by language for podcasts, YouTube videos and learning sites. Filter podcast episodes by length or timed transcripts. Use **Add source** to save a public link for later.
- Paste a **direct audio or video link** with `⌘V` on Mac or `Ctrl+V` on Windows. For podcast feeds and YouTube pages, use the [import plugins](#plugins). Only download material you have the right to use.

### Catch the words you missed

Click a line to play it and press `S` to loop it. Use `[` and `]` to move between lines. Press `G` to leave a pause after each sentence for you to repeat it. Press `H` to hide the text, then hold it to peek at the current line.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/listen-crop-dark.webp">
    <img src="site/shots/listen-crop-light.webp" width="720" alt="A loop highlights the third line of a Japanese conversation. Each line has a timestamp and a speaker label.">
  </picture>
</p>

Even without subtitles, you can press `L` at the start and end of a phrase to loop that section. Press it again to clear the loop. Change speed from **0.5× to 2×** without changing pitch.

### Match the speaker’s rhythm

- Choose **Listen, then speak** to hear the original, repeat it, then play the two versions back to back. Check how much faster or slower you spoke.
- Choose **Speak along** to talk over the original, then play both voices together to hear how closely you kept time. Shadowing reduces the original audio picked up by your mic, so you can practice without headphones.
- Press `M` while a sentence loops to **record continuously**. Press `Space` to keep the take you like.
- Open **Shadow** to drill each line, read along or read on your own. Shadowing splits a full reading into sentences for comparison. `Shift+M` repeats your last mode.

With Bluetooth headphones, Shadowing prefers the Mac’s built-in microphone when available to keep playback quality high.

<details>
<summary>See a five-line reading split into individual takes</summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/reading-dark.webp">
    <img src="site/shots/reading-light.webp" width="720" alt="A 10.7-second reading compared with an 11-second original. The third sentence is open for a closer look at both waveforms.">
  </picture>
</p>

</details>

### Understand the line before repeating it

In the example below, the ending **って** in **わかってるって** gives “I know” an impatient edge. With an AI provider configured, press `I` for a translation, a breakdown of the sentence and notes on how the speaker sounds.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/explain-dark.webp">
    <img src="site/shots/explain-light.webp" width="720" alt="An explanation in Chinese under the Japanese line “わかってるって、今やろうと思ってたのに。” with readings, grammar and tone notes.">
  </picture>
</p>

- To **generate subtitles**, run Whisper locally on Apple Silicon, or use Groq, OpenAI or a compatible service on either platform. On Windows, automatic transcription requires a service. You can always use your own subtitle files.
- **Edit subtitles** to correct a word, split or merge sentences, or use find and replace. Review AI proofreading suggestions individually. Your edits stay in the app and leave the original files intact.
- Press `T` to show, blur or hide **translations**. For optional AI features, choose OpenAI, Anthropic, Gemini, DeepSeek, OpenRouter, Ollama, LM Studio or a compatible server, or sign in with ChatGPT.

### Come back to difficult sentences

- Press `B` to add a line to the **Sentence book** for review tomorrow. Successful reviews extend the interval to 7 and then 30 days. A difficult line comes back the next day.
- Choose **… → Add to Anki** to send the audio, text and saved explanation to the *Shadowing* deck. Run Anki Desktop with AnkiConnect (add-on `2055492159`) on the same computer.
- Set a daily goal and track your streak in the **Practice log**. Practice time includes playback, recording and short pauses to repeat a line or read an explanation.

<details>
<summary>See the practice log and activity calendar</summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/practice-dark.webp">
    <img src="site/shots/practice-light.webp" width="480" alt="Practice time for today, the last seven days and all time, with a daily goal, a 16-day streak and a six-month calendar.">
  </picture>
</p>

</details>

## Plugins

Open **Settings → Plugins** to install or update individual plugins from the [directory](https://shadowing.nihongo.day/plugins). Recording, replay and review work without them.

| Plugin | What it adds |
| --- | --- |
| Podcast import | Choose an episode from Apple Podcasts or RSS and import a timed transcript when available. |
| YouTube import | Import the original audio, optional video and human-made subtitles when available. |
| Role-play | Pick a speaker, reply to the other person and replay the conversation. |
| Pitch comparison | Compare pitch curves and click a word to hear it in both voices. |
| Listen across tracks | Find a phrase in the current folder’s subtitles and hear it in different contexts. |
| Japanese furigana | Show readings above kanji in hiragana, katakana or romaji. |
| Casual contractions | See the full form of expressions such as “we’re” and “やっちゃった”. |
| Summary and mind map | Use your configured AI to summarize an episode or pick up to five expressions. Click a quote to hear the original. |

You can disable or remove a plugin and keep its settings, data and practice history. To install manually, unzip a trusted package from [Releases](https://github.com/mxggle/shadowing/releases) and choose **Install from folder**. See the [plugin development guide](docs/plugin-dev.md) to write your own.

## License

Starting with **v0.35.0**, the app’s source is available under the [PolyForm Perimeter License 1.0.0](https://github.com/mxggle/shadowing/blob/v0.35.0/LICENSE).

- **Allowed** — Personal study, use at work and other non-competing commercial uses. For example, a company can use Shadowing for internal language practice.
- **Prohibited** — Using Shadowing to offer others a competing product or service. This includes selling a rebranded version or offering a competing hosted version for free.
- **Sharing code** — For permitted purposes, you may modify and distribute the code. Include the license text or its URL and preserve all `Required Notice:` lines.

[Releases through v0.34.2](https://github.com/mxggle/shadowing/blob/v0.34.2/LICENSE) and the contents of [plugins/](https://github.com/mxggle/shadowing/blob/main/plugins/LICENSE) remain under MIT. Third-party components retain their own licenses. See [LICENSE](LICENSE) for the terms of the version you checked out.

## Privacy

No account is required and the app has no usage telemetry. Play local files offline. Your recordings and practice history stay on your computer.

- The **Library** checks the public catalog for updates daily while open and keeps a copy for offline browsing. Your saved sources stay local. Looking up a link, loading a feed or downloading media contacts the relevant websites.
- **Cloud transcription** sends the selected audio to your provider. Translation, explanations, proofreading and summaries send the relevant text to the configured model. You can use local Whisper and a local Ollama or LM Studio server to keep that content on your Mac.
- On macOS, current releases store **keys and sign-in tokens** in an unencrypted file restricted to your user account. Windows uses Credential Manager.

<details>
<summary>Updates, downloads, plugins and feedback</summary>

- The app checks GitHub for **updates** at launch. On-device transcription and speaker models download from Hugging Face on first use. The app checks their SHA-256 hashes.
- The app reads the **plugin directory** when you browse plugins or look for an importer. It verifies the size and SHA-256 of plugin downloads from GitHub Releases. Exercise plans run locally. Executable plugins can access files and the network with your user permissions. Only install plugins you trust.
- The **YouTube plugin** contacts YouTube and downloads yt-dlp and, when needed, QuickJS from GitHub. It checks for yt-dlp updates at most once a day. Podcast import looks up Apple Podcasts links with Apple and fetches feeds, audio and subtitles from their hosts. The app checks staged files before moving them into your folder.
- When you press **Send** in the feedback form, the app sends your message, optional contact, screenshots you attach, app version, platform and interface language to shadowing.nihongo.day for a private GitHub issue. Optional diagnostics include system details, selected AI services and models, and installed plugins. They exclude keys, files and recordings. A public issue may describe the problem without your personal information, diagnostics or screenshots.

</details>

## Build from source

For development on macOS, install Rust and Node.js, then run the following from the repository root.

```bash
brew install cmake              # for whisper.cpp
npm ci
npm run app                     # desktop app in development mode
npx tauri build --bundles app   # build the macOS app
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Preview the UI in a browser with a mock backend. |
| `npm run check` | Build the frontend and run TypeScript, Vitest and Rust checks. |
| `npm run smoke -- <folder>` | Build a debug app and run its self-test. Create test audio with [make-fixtures.sh](scripts/make-fixtures.sh). |

## Third-party

- [whisper.cpp](https://github.com/ggml-org/whisper.cpp) (MIT) and the OpenAI Whisper models (MIT).
- The [3D-Speaker](https://github.com/modelscope/3D-Speaker) CAM++ speaker model (Apache-2.0), run with [tract](https://github.com/sonos/tract).
- See [Cargo.toml](src-tauri/Cargo.toml) for symphonia, cpal, rubato, signalsmith-stretch and other audio libraries.
- The YouTube plugin uses [yt-dlp](https://github.com/yt-dlp/yt-dlp) (Unlicense) and [QuickJS-ng](https://github.com/quickjs-ng/quickjs) (MIT), downloaded as needed. The podcast plugin reads feeds with [roxmltree](https://github.com/RazrFalcon/roxmltree) (MIT / Apache-2.0).
- The bundled sample recordings and texts are in the public domain. See the sources in [src-tauri/samples/README.md](src-tauri/samples/README.md).
