<h1 align="center">
  <img src="assets/icon.svg" width="88" height="88" alt="Shadowing logo"><br>
  Shadowing
</h1>

<p align="center">
  <strong>Hear your voice alongside the original.</strong><br>
  Pick a podcast from the Library, import a YouTube video or open your own files.<br>
  Practice speaking line by line on macOS and Windows.
</p>

<p align="center">
  <a href="#install">Download</a> ·
  <a href="https://shadowing.nihongo.day/en#try">Try online</a> ·
  <a href="CHANGELOG.en.md">What's new</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="README.ja.md">日本語</a>
  <br>
  <a href="#library">Library</a> ·
  <a href="#plugins">Plugins</a> ·
  <a href="#practice">Practice</a> ·
  <a href="#video-dubbing">Video dubbing</a> ·
  <a href="#review">Sentence book &amp; Anki</a>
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

## Library

Open **Library** from the welcome screen or sidebar. **Discover** starts with your study language. The [catalog](site/library/v1.json) bundled with v0.35.2 lists **135 sources in seven languages** — 111 podcasts, 15 YouTube videos, seven learning sites and two GitHub resource lists. Switch between Japanese, English, Korean, Chinese, French, German and Spanish, or search by title, author or URL.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/library-en-dark.webp">
    <img src="assets/readme/library-en-light.webp" width="840" alt="Discover shows Japanese podcasts, YouTube videos, learning sites and resource lists, with filters for length and timed transcripts.">
  </picture>
</p>

### Find a short Japanese podcast episode

1. **Find an episode.** In **Discover**, select Japanese, **Podcast**, **Up to 3 min** and **Timed transcripts**. Try **Nihongo Tree**. Each show lists up to 100 episodes, with transcript links supplied by the publisher. You can also filter for episodes up to five or ten minutes long.
2. **Save the show.** Click **+** on its card to add it to **Saved**. This bookmarks the show without downloading the whole series.
3. **Download one episode.** Click **Import from link** beside the episode. Install or enable [Podcast import](#plugins) if prompted. Choose a transcript language if the show offers several, pick a folder and confirm the download.
4. **Practice one line.** Click a sentence, press `S` to loop it and `M` to record successive takes. Press `Space` to keep one you like and `P` to compare. Still missing the rhythm? Press `B` to put it in the [Sentence book](#review) for tomorrow.

### Bring your own sources and files

- **Save a public link.** Use **Add source** for Apple Podcasts, RSS, a YouTube video, channel or playlist, or a learning site. Shadowing looks up the title and cover. You can rename the source and choose its language. Open channels and playlists on YouTube to pick an individual video to import.
- **Open a local folder.** Shadowing matches audio and video with same-name SRT, VTT or LRC files and remembers your place in each track. Pin frequently used folders. To import a direct media URL, paste it with `⌘V` or `Ctrl+V` in the app. No plugin is needed.
- **Practice offline.** The Library checks for updates daily while open. You can also refresh it manually. Browse the last saved catalog and play local files offline. Removing a source from **Saved** leaves downloaded files and practice history in place.

## Plugins

Choose from **eight official plugins** in **Settings → Plugins** or browse the [plugin directory](https://shadowing.nihongo.day/plugins). For a conversation, try **Role-play** to take one speaker’s part, then **Pitch comparison** to hear where your voice rises or falls. Recording, replay and review work without any plugins.

### Practice conversation, intonation and listening

**Role-play** — Open a conversation with subtitles and choose **Shadow → Role-play**. Pick the first and last lines and choose a role. Shadowing uses speaker labels when available. Click any line to reassign it. Hide your lines, listen to your partner and record each reply. Redo a single turn or replay the conversation.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/role-en-dark.webp">
    <img src="assets/readme/role-en-light.webp" width="540" alt="Role-play set to lines 4 through 9. You play B and your three replies are hidden.">
  </picture>
  <br>
  <em>When you hear “傘を持ってきましたか？” (Did you bring an umbrella?), try answering “いいえ、忘れてしまいました。” (No, I forgot it.)</em>
</p>

**Pitch comparison** — Record a line with subtitles, then click **Pitch** on the recording card. Compare the two pitch curves and click a marked word to hear the original followed by your take. Listen for where one voice rises and the other falls.

**Listen across tracks** — Open this tool in the sidebar and try searching for “それなら” in a folder of Japanese episodes. Shadowing searches the folder’s subtitles. Listen to one example from each matching track before revealing the text.

### Import a podcast or YouTube video

Click **+ → Import from link** in the sidebar or paste a link into the app. Check the title and available subtitles, choose a folder and keep practicing while the download runs. Only download material you have the right to use.

- **Podcast import** accepts Apple Podcasts show and episode links and RSS feeds. Pick an episode and download the publisher’s timed transcript with it when available. If there are several transcript languages, choose the one you want to practice.
- **YouTube import** saves the original M4A audio. Choose **Sound + picture** to save an H.264 MP4 for [dubbing](#video-dubbing). Import human-made captions when available.

### See readings and expanded forms as you listen

Both subtitle plugins work offline and can run together. Click the playback speed and use **Playback settings → Plugin marks** to show or hide their annotations.

- **Japanese furigana** uses a local dictionary to show readings above kanji in hiragana, katakana or romaji.
- **Casual contractions** expands common Japanese and English forms beneath the line, such as “やっちゃった → やってしまった” and “we’re → we are”.

### Find expressions worth practicing

Choose **⋯ → Summary and mind map** at the top right of the subtitles. The plugin uses your **Explanations** AI service to organize the full transcript. Click a key point or map branch to jump to the original line. In the plugin’s settings, switch to **Five useful expressions** for up to five quotes with usage notes and variations. Results are saved locally and can be copied as Markdown.

<details>
<summary>Install, update or remove a plugin</summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/plugins-en-dark.webp">
    <img src="assets/readme/plugins-en-light.webp" width="760" alt="Plugin settings show the version, purpose, download size and Install button for each available plugin.">
  </picture>
</p>

Plugins install only when you choose them. Review each plugin’s description and permissions first. When installing from the directory, Shadowing checks the download size, SHA-256, plugin ID and version. You can also unzip a trusted package from [Releases](https://github.com/mxggle/shadowing/releases) and choose **Install from folder**.

Enable, disable, update or remove plugins individually. Disabled plugins stay disabled after updates. Removing a plugin preserves its settings and data, imported audio, recordings and practice history.

</details>

<details>
<summary>Build a plugin</summary>

- **Exercise plans** declare `contributes.exercise` in `manifest.json` and set rules in `exercise.json`. For example, [Role-play](https://github.com/mxggle/shadowing/tree/main/plugins/dialogue) defines the roles and turn order. Shadowing handles playback and recording. These packages contain data and run no external program.
- **Importers, annotators and summarizers** exchange JSON-RPC 2.0 messages with the app over standard input and output. A summarizer can request a model response via `ai/chat` without receiving an API key through the interface. Executable plugins run with your user permissions. Install only plugins you trust.

See the [development guide](docs/plugin-dev.md) and [local preview instructions](https://github.com/mxggle/shadowing/blob/main/docs/plugin-preview.md) (both in Chinese), plus the [MIT-licensed plugin examples](https://github.com/mxggle/shadowing/tree/main/plugins).

</details>

## Practice

### Catch the words you missed

Click any subtitle to start there. Press `S` to loop the line and `[` or `]` to move between sentences. Adjust playback from **0.5× to 2×** without changing pitch.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/listen-crop-dark.webp">
    <img src="site/shots/listen-crop-light.webp" width="720" alt="A loop highlights the third line of a Japanese conversation. Each line has a timestamp and a speaker label.">
  </picture>
</p>

- **Listen before reading.** Press `H` to hide the subtitles and hold it to peek at the current line. Choose **Show after** to see each line only once you’ve heard it.
- **Let the player wait for you.** Press `G` to turn on **Pause each**. Set the repeat count and match the pause to the sentence length, choose a fixed duration or wait for a key. In **I’ve said it** mode, the mic detects when you finish speaking and the next line plays automatically. This mode saves no recording.
- **Work on half a sentence.** Even without subtitles, press `L` at both ends of a phrase to set an A–B loop. Use **‹ ›** to adjust either end by 0.1 seconds. Press `M` to record or `L` again to clear the loop.

### Match the speaker’s rhythm

- Choose **Listen, then speak** to hear the original, repeat it, then play the two versions back to back. Check how much faster or slower you spoke.
- Choose **Speak along** to talk over the original, then play both voices together to hear how closely you kept time. Shadowing reduces the original audio picked up by your mic, so you can practice without headphones.
- Press `M` while a sentence loops to **record continuously**. Press `Space` to keep the take you like.
- Open **Shadow** to drill each line, read along or read on your own. Shadowing splits a full reading into sentences for comparison. `Shift+M` repeats your last mode.

The upper waveform shows the original and the lower one shows your voice. Click either to replay a difficult part. **Listen, then speak** compares your pace. **Speak along** shows how many seconds you trail the speaker. Bluetooth headphones make that delay hard to measure. On a Mac, Shadowing prefers the built-in microphone to keep Bluetooth playback quality high.

<details>
<summary>See a five-line reading split into individual takes</summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/reading-dark.webp">
    <img src="site/shots/reading-light.webp" width="720" alt="A 10.7-second reading compared with an 11-second original. The third sentence is open for a closer look at both waveforms.">
  </picture>
</p>

</details>

### Video dubbing

Open an MP4, M4V or MOV file with H.264 video and AAC audio. Press `V` to switch between **Picture above**, **Side by side** and **Theater**. Use **Cover subtitles** to hide captions burned into the picture.

Listen to a line, then choose **Speak along** and turn on **Dub**. The video plays with the original muted. Match the speaker’s lips, then choose **Watch the dub** to hear your voice against the picture.

### Prepare subtitles for practice

- **Transcribe and split dialogue.** Run Whisper locally on Apple Silicon, or use Groq, OpenAI or a compatible service on either platform. On Windows, automatic transcription requires a service. Shadowing can distinguish speakers, separate dialogues at long pauses and highlight the words as you hear them.
- **Edit as you listen.** Dotted underlines flag uncertain words. Press `E` to edit a line. Split or merge sentences, use find and replace, or undo a change. Review AI proofreading suggestions individually. Edits stay in the app and leave the original files intact.
- **Read in two languages.** Press `T` to show, blur or hide translations. Shadowing uses the translations in bilingual subtitles first. You can ask AI to fill in missing lines.

### Understand the line before repeating it

In the example below, the ending **って** in **わかってるって** gives “I know” an impatient edge. With an AI provider configured, press `I` for a translation, a breakdown of the sentence and notes on how the speaker sounds.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/explain-dark.webp">
    <img src="site/shots/explain-light.webp" width="720" alt="An explanation in Chinese under the Japanese line “わかってるって、今やろうと思ってたのに。” with readings, grammar and tone notes.">
  </picture>
</p>

Set up transcription and sentence explanations separately in **Settings → AI features**. For explanations, choose OpenAI, Anthropic, Gemini, DeepSeek, OpenRouter, Ollama, LM Studio or a compatible service, or sign in with ChatGPT.

## Review

- Press `B` to add a line to the **Sentence book**. The next day, replay the original and record another take. Choose **Got it** to extend the review interval to seven days, then 30. Choose **Still stuck** to try again tomorrow.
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
