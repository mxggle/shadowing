# Changelog

Changes in each version that people using the app can see. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/).
This is the English copy of [CHANGELOG.md](CHANGELOG.md) (Chinese): every version is in both.

## [0.35.3] - 2026-12-31

### Added
- Open the developer’s X profile by selecting @szyproto in About.

## [0.35.2] - 2026-12-30

### Added
- The **two-step Library tour** highlights Library and Add source so you can save a podcast, YouTube video or learning site from a public link. Skip the tour at any time or replay it from What's New.

### Improved
- What's New opens the latest release and the most recent feature release in full. Update notices group changes by version so features stay visible through successive patches.

### Fixed
- Selecting audio or video in the sidebar or using Previous or Next now takes you back to the selected track from the sentence book or summary. Reviewing a saved sentence still keeps the book open.

## [0.35.1] - 2026-12-30

### Fixed
- **Chinese translations** could repeat the original Japanese or leave a line blank. Shadowing now retries affected lines once and keeps the other translations. It also checks saved translations when you reopen a track.

## [0.35.0] - 2026-12-30

### Added
- Open the **Library** to find podcasts, YouTube videos and learning sites in the language you’re studying. Start with 135 sources across seven languages. For a short practice session, filter podcast episodes by length or look for timed transcripts.
- Save a source with the plus button, or paste a public link to fetch its title and cover. The catalog checks for updates daily and has a refresh button. You can browse the last saved catalog offline. Your own sources stay separate on this device.
- Import public links to audio and video files directly. Podcast and YouTube imports use their respective plugins when needed.

### Improved
- **Podcast Import 0.2.0** lets you choose a language when an episode offers timed transcripts in several languages. Update the plugin in Settings → Plugins.

### Changed
- From this version, Shadowing's code is under the **PolyForm Perimeter License 1.0.0**: the source stays public, but it can't be used to offer a product that competes with Shadowing. The app is still free to use. Version 0.34.2 and earlier and the official plugins stay under MIT.

## [0.34.2] - 2026-12-30

### Fixed
- **AI proofreading** handles more response formats and checks proposed edits against the model’s corrected sentence when available. Retry an interrupted check on the same transcript to resume from the unfinished section.
- The confirmation shows the sentence count and selected model more clearly. Controls wrap below the message in narrow windows.
- Translation, sentence explanations and cloud transcription handle incomplete responses more reliably. Retrying a translation keeps completed lines.
- **Summary and mind map 0.2.1** keeps completed section summaries when the final summary is unusable. If you have the plugin, update it in Settings → Plugins.

## [0.34.1] - 2026-12-26

### Improved
- **Install plugins when you need them.** Sentence practice, recording and replay work without plugins. Setup starts with nothing selected. Launching or updating the app never installs plugins automatically.
- Install Role-play, Pitch comparison and Listen across tracks individually in Settings → Plugins. Enable, disable, update or remove any plugin there. Scene lessons are temporarily unavailable. Existing recordings are kept, though you cannot replay them inside those lessons yet.
- Existing plugins, preferences, recordings and practice history are preserved. Retry failed updates without losing the previous installation. Disabled plugins stay disabled after updates. Removal keeps settings and plugin data.

## [0.34.0] - 2026-12-26

### Added
- Pick a role in **Shadow → Role-play** and record replies with your lines hidden. Try three built-in **English dialogues** with synthetic voices.
- Compare **Pitch** on your recording card or **Listen across tracks** to hear a phrase in different recordings. All four practice options work offline and have individual switches in Settings → Plugins.
- **Casual contractions** expands common English and Japanese forms under the subtitles. The **Summary and mind map** plugin can now pick up to five useful expressions with situations, variations and links to the original lines.

## [0.33.0] - 2026-12-26

### Added
- **Choose Light or Dark** in Settings → General → Appearance, or keep the default to match your system. Changes take effect immediately and persist across launches.

## [0.32.0] - 2026-12-26

### Improved
- **Shadowing that explains itself**: “Read a section” above the sentences is now called “Shadow”, and it opens on three ways to practise, each with a small animation of when the original sounds and when you speak: “Sentence drill” (hear one, say one), “Read along” (speak along with the original) and “Read on your own” (no original). Pick one and it starts, with nothing to set first.
  - “Sentence drill” comes first, marked “Start here” until you've recorded something on the track. Set how many passes each sentence gets right below it.
  - `⇧M` still starts the one you used last, and that one shows the shortcut. The first time, it starts a sentence drill.

## [0.31.0] - 2026-12-25

### Improved
- **A quieter interface that leaves the room to the sentences**: we went through every screen, and things you rarely look at no longer take a prominent place.
  - The track's name is now one line in the top bar's path instead of a two-line headline, so the sentences move up and more of them fit. When a name is too long, hover over it for the full name and the time practiced.
  - The number of sentences, speakers and unsure spots moved from above the list into the “⋯” menu; pick the unsure spots there to play the next one. Unsure words in the sentences keep their dotted underline, a little fainter.
  - “Rescan” moved from the top of the sidebar into its “＋” menu; “Collapse all” and the folder counts show when the pointer is over the sidebar. A section's sentence count and length show when you hover over its line.
  - Things said twice are gone: only the loop strip says which sentence is looping, the Sentence book has no headline, the pause menu no longer lists the shortcuts again (press `?` for all of them), and the plugin list no longer repeats what each one does.
  - While waiting for an AI explanation it just says “Explaining this sentence…”; the model used is written under the explanation once it's there.

## [0.30.1] - 2026-12-25

### Improved
- **AI models come live from the service, and you pick**: the model field in settings is always a list of what the service offers right now, with the recommended one first. The app no longer has fixed default models built in: once your key is in, it selects the recommended one from that list, and you can change it any time. If a model you picked is no longer on the list, it tells you to pick another. When a service has no list, you can type a name.

### Fixed
- **Retired models are replaced automatically**: OpenAI's old default, gpt-5-mini, was shut down on December 11, 2026 and only returned a 404 error. When a service shuts down a model the app selected for you, the app now moves to the recommended one on the list, with no need to enter the key again. Models you picked yourself are never changed. For OpenAI that is currently gpt-6.1-terra, which costs more per token than gpt-5-mini; to spend less, pick gpt-6-luna.
- **No green dot after a failed test**: the line for an AI feature showed a green dot as soon as a key and a model were filled in. It now turns into a yellow warning when the test fails or the model isn't on the list.

## [0.30.0] - 2026-12-25

### Improved
- **Plugins follow the interface language**: in Settings → Plugins, the official plugins' names, descriptions, what they do before you install them, and their options were Chinese whatever the interface language. They now come in 简体中文, 繁體中文, English, 日本語 and 한국어, and so do the progress and error messages of YouTube import (0.3.2) and Podcast import (0.1.1). If you write a plugin, you can add translations under `locales` in its manifest.
- **Pick the interface language on first launch**: the onboarding and the welcome screen have a language menu in the top-right corner, and changing it keeps you on the same step. Before, you had to open a folder first to reach Settings.

### Fixed
- **Onboarding follows the system language**: with settings left over from a very early version that was never set up, the onboarding was always in Chinese. It now follows the system language, like a new install.

## [0.29.3] - 2026-12-23

### Fixed
- **Clearer help when YouTube blocks a link**: “asks you to sign in to confirm you're not a bot” usually means YouTube doesn't trust the network you are on (often a VPN or proxy server), not that anything is wrong with the video. The YouTube import plugin (0.3.1) now tries once more over IPv4 by itself; if that doesn't help, it says what to do: switch VPN server, turn the VPN off, or use your phone's hotspot. Age-restricted videos used to be reported as this error too, and now say what they are. Thanks to the learner who reported it.

## [0.29.2] - 2026-12-22

### Fixed
- **No more repeated Keychain password prompts on the Mac**: after every update, opening the AI settings or using an AI feature made macOS ask for your login password again for each saved key, because the Keychain treats every new version as an unknown app. API keys and the ChatGPT sign-in are now kept in the app's own folder, in a file only your user account can read (it isn't encrypted). Keys you saved before move over the first time they're used, which may ask one last time: choose Allow. If you choose Deny it won't keep asking, and you can enter the key again instead. Windows is not affected.

## [0.29.1] - 2026-12-22

### Improved
- **Tidier details across the app**: with readings shown, the time on the left of a sentence and the buttons on the right line up with its text instead of sitting too high; drop-down lists share one arrow; Settings → Shortcuts reads down each column, so back / forward and previous / next sentence sit together; the two columns of the shortcut sheet are balanced, so it fits without scrolling; with the sentence book open, only its own row on the left looks selected; numbers and their units (“4.9 s”, “Today 3”) no longer sit too far apart.

### Fixed
- **The top-left corner of the window lines up**: on a Mac the red, yellow and green buttons sat higher than the icons and folder path beside them; they are now on one line.
- **Update notes have their bullets**: the points in the update card had none, so they read as one block of text.
- **A few things that collided or were cut off**: the small dot on Translation no longer covers its label; the two cards in Settings → About no longer touch; in a very narrow window “A–B” no longer shrinks to “A”; the first two months in the practice calendar no longer run together; a focused text field no longer has two outlines.

## [0.29.0] - 2026-12-21

### Added
- **Podcast summary and mind map (plugin)**: install the official “Summary and mind map” plugin (Settings → Plugins), then choose Summary and mind map from the subtitles' ⋯ to turn a whole episode into a short summary, key points and a mind map. Every point and branch has its time: click it to play from that sentence, and the one playing lights up. Drag the map to move it, scroll or pinch to zoom, or fit it to the window in one click. You can copy it all as Markdown. It uses the AI service you chose for explanations, and what it makes is kept, so it isn't paid for twice. Plugins can now use the app's AI service too (the app does the asking; plugins never see the key).
- **Buy the developer a coffee**: a small coffee cup in the top bar, and a small card at the bottom of the welcome screen, Practice log, Settings → About and What's new. It opens Buy Me a Coffee, or shows a WeChat code to scan with your phone (shown right away in Simplified Chinese, one click away in other languages). It never pops up by itself and never covers your practice; no pressure at all.

## [0.28.2] - 2026-12-21

### Improved
- **The recording card follows you to the next sentence**: with the shadow-recording card open, pressing ] / [, clicking another sentence or moving to another section takes the card to that sentence, so the record key now records the sentence you're on, with no need to click that row's mic. While a take is recording it stays put. To record one sentence after another hands-free, use Sentence drill. Thanks to the learner who sent this in.

## [0.28.1] - 2026-12-19

### Improved
- **Clicking a sentence no longer wipes out an A–B loop you set**: with your own A–B loop on, clicking a sentence just plays from it, and a second click doesn't turn it into a sentence loop, so your loop stays. To loop that sentence instead, use the loop button on its row or the shortcut. While a sentence or section loops, clicking another sentence still moves the loop there. Thanks to the learner who sent this in.

### Fixed
- **The sentence list follows a long jump on the progress bar**: jumping from the start to late in the track used to leave the list scrolled only partway, with the playing sentence out of sight. Thanks to the learner who sent this in.
- **A sentence's "…" menu isn't cut off at the bottom of the list**: longer labels (English and others) make the menu taller, so near the bottom part of it was hidden; it now opens up or down by its real height. Thanks to the learner who sent this in.

## [0.28.0] - 2026-12-19

### Added
- **Traditional Chinese, Japanese and Korean interface**: the app uses them when your system is set to one of them, and you can switch in Settings → General → Language. Every button, hint and error message is translated, and AI explanations, translations and proofreading notes are written in the language you pick. Systems set to Taiwan or Hong Kong get Traditional Chinese. The language choice is now a drop-down instead of segmented buttons.

## [0.27.2] - 2026-12-19

### Improved
- **Release notes in English**: with the English interface, the new-version notice, "Updated to …" and What's New now list what each version changed in English (before, they were Chinese only and the English interface listed no highlights). The notes on each GitHub release are in English too, with the Chinese in a fold below.
- **A clearer row above the sentence list**: it now has three parts. On the left, which section you're in; in the middle, the Hide text and Translation switches; on the right, Read a section and a ⋯. Find and replace, AI proofreading, importing other subtitles and removing them all moved into ⋯, which also says how many sentences and speakers the subtitles have and where they came from. In a narrow window, Read a section keeps its label and the two switches shrink to icons first.

## [0.27.1] - 2026-12-17

### Improved
- **Listen to just this sentence's take**: the recording card has a new **Play on** switch. On, it works as before: when this sentence ends, the next recorded one plays, so you can listen through the whole text. Off, playback stops after this sentence, like the automatic replay right after recording, and doesn't move on. The switch is remembered, and `P` and the waveform shown while playing follow it too. Thanks to a user for the feedback.
- **Click a take's waveform to listen from there**: click anywhere on the Original or Mine waveform on the recording card to start playing from that point, or press, drag and release. No more listening from the start every time. ▶ Original and ▶ Mine still play from the start. Thanks to a user for the feedback.

## [0.27.0] - 2026-12-16

### Added
- **Learn how to use a plugin as soon as it's installed**: installing a plugin in Settings opens a short guide for it. YouTube and podcast import have a step-by-step demo you can pause or jump around in, or paste a link and start importing right away. Japanese furigana lets you preview hiragana, katakana and romaji, and a switch takes effect at once.
  - If you install several plugins at once on first launch, the All set page lets you open each one's guide. Later, open it any time with How to use in Settings → Plugins.
  - When a plugin is installed from a link, the app goes on to load that link and shows the next step in the import window.

## [0.26.0] - 2026-12-15

### Added
- **Pick plugins during onboarding**: first launch has a new Plugins step listing the official plugins that suit you (Japanese furigana if you're learning Japanese, plus YouTube import and podcast import). The common ones are already ticked: click Install and continue and they install in the background, or just skip. You can install or remove them any time in Settings → Plugins.

## [0.25.1] - 2026-12-15

### Fixed
- **Transcript bar menus on macOS 13 are no longer transparent and unclickable**: on older systems such as macOS 13, menus opened from the transcript bar (the arrow next to Translation, Read a section and others) were covered by the sentences below, looked transparent and couldn't be clicked. Menus now always sit above the sentences. Thanks to a user for the feedback and screenshot.
- **The A point no longer disappears when you click a sentence**: after setting A with `L`, clicking a sentence (or jumping with `[` `]` or a section) keeps A, so you can press `L` again where you want B. Thanks to a user for the feedback.

### Improved
- **Delete a half-downloaded model**: when a local transcription model download is cancelled halfway, there's now Delete next to Resume, so you can remove the partial download and pick another model. Thanks to a user for the feedback.

## [0.25.0] - 2026-12-15

### Added
- **Attach screenshots to feedback**: the feedback window takes up to 3 screenshots: paste one straight in (`⌘V`, `Ctrl+V` on Windows), drag images into the window, or click Add screenshot to pick files. Large images are shrunk before sending. Only the developer can see them. Thanks to a user for the feedback.
  - Issues raised in feedback may later be followed up publicly on GitHub with contact details and other personal information removed; the window says so.

## [0.24.1] - 2026-12-14

### Fixed
- **Pop-ups on older macOS are no longer transparent and unclickable**: on older systems such as macOS 13, Settings, menus and other pop-ups sometimes didn't show up yet blocked the whole window, so nothing could be clicked. On these systems pop-ups now appear straight away without the fade-in animation. Thanks to a user for the feedback.
  - If the update notice or question card in the top right is still open when you open a menu (speed, the shortcut sheet), the card moves out of the way instead of covering the top of the menu.

## [0.24.0] - 2026-12-10

### Improved
- **Settings reorganized**: Settings is no longer one long page. The left side has five pages, General, AI features, Keyboard shortcuts, Plugins and About, and you see one at a time.
  - In AI features, transcription and sentence explanation each get a card that shows only the service and model in use; open it for the service, key and model. Anything not set up yet opens by itself.
  - A small green dot next to About means there's a new version. Check settings and More ways to import… open the right page directly, and ⌘, takes you back to the page you last viewed.

## [0.23.0] - 2026-12-10

### Added
- **Podcast import**: paste a podcast link to import an episode into the open folder and practise with it. Install the new Podcast import plugin to use it.
  - Paste an Apple Podcasts episode or show link, a show's RSS feed, or a direct link to an audio file. If you paste a whole show, pick an episode from the latest 100 in the confirm dialog.
  - Subtitles that come with the show in its RSS feed (WebVTT, SRT or JSON) are imported too. Most podcasts don't have them, and Japanese ones almost never do: transcribe after importing.
  - Saved by default to a subfolder named after the show; you can change it.
  - Only downloads the original audio the RSS feed publishes for podcast apps, without re-encoding. Only download content you have the right to use.
- **Find and install plugins in the app**: Settings → Plugins lists the plugins in the plugin directory. Click Install to install one, and Update to … when there's a new version. No more downloading a zip and installing from a folder. Thanks to 雨太郎 for the idea!
  - When you paste a link no installed plugin can import, the import dialog suggests a plugin that can. Click Install and load this link and it loads the link once installed.
  - Import from link… under the ＋ at the top of the list is now always there, even with no plugins installed.
  - A downloaded plugin is only installed if its size and SHA-256 match the plugin directory exactly.

## [0.22.0] - 2026-11-29

### Added
- **Bilingual subtitles can be one sentence again**: for subtitles that come with a translation, choose Separate (the original is the sentence, the translation sits on a line below and can be blurred or hidden) or Together (original and translation as one sentence, as before 0.21). Switch with the small arrow to the right of Translation in the transcript bar; your choice is remembered. Thanks to a user for the feedback.

## [0.21.0] - 2026-11-17

### Added
- **A translation under each sentence**: each sentence in the list gets a line of translation below it. Translation in the transcript bar switches between show, blur and off (shortcut T). Blurred, the translation stays fuzzy until you hover to check the meaning after shadowing; click to keep it shown.
  - The AI set up for sentence explanation translates the whole audio in one go. Translations are saved and never repeated. The small arrow next to Translation picks the target language (the interface language by default).
  - Bilingual subtitles (one line of original and one of translation per cue) use their own translation, no AI needed. Only the original line is the sentence, so the two languages are no longer joined into one.
  - Translations still show when the text is hidden, so you can follow the meaning and shadow by ear. Anki cards get the translation on the back when there's no explanation.
- **Playback time to a hundredth of a second**: click the current time on the left of the player bar to switch between `8:47` and `8:47.05`; your choice is remembered. Handy for finding a moment against the subtitles. Thanks to a user for the feedback.

### Fixed
- **No more crash during local transcription**: some audio (such as several short dialogues with pauses joined into one file) made the whole app quit when transcribed with a local model. It now transcribes fine; a few very short pieces use ordinary word timings instead.

## [0.20.0] - 2026-11-14

### Added
- **Add a sentence to Anki**: in the … to the right of a sentence, click Add to Anki to turn it into an Anki card: the front has the original and its audio, the back the translation and the saved explanation (for sentences you've had explained), in the Shadowing deck. Thanks to a user for the feedback.
  - Needs Anki desktop running with the AnkiConnect add-on (code 2055492159). If it can't connect, the app walks you through installing it; then click Try again.
  - A sentence that's already been added isn't added twice.

## [0.19.2] - 2026-11-14

### Fixed
- **Furigana shows up in Theater**: opening a video in Theater (full-size picture) sometimes left the subtitles without furigana until you switched to Side by side and back. Now it shows whatever layout the video opens in. Thanks to a user for the feedback.

## [0.19.1] - 2026-11-10

### Fixed
- **Edit this sentence no longer shrinks to a thin line**: after clicking it, the sentence sometimes vanished, leaving only a thin bar like a progress bar, and couldn't be edited. The box now always shows the whole sentence and grows as you type. Thanks to a user for the feedback.

## [0.19.0] - 2026-11-08

### Improved
- **Read a section is easier to find, and the app suggests how to practise**: Read a section at the top of the sentence list is now a labelled button, and the first time you open audio with subtitles there's a line suggesting how to practise. Sentence drill is in its menu (How → Sentence drill); in a narrow window (such as a video side by side) only the icon shows. Thanks to a user for the feedback.
  - **How to practise**: the first time you open audio with subtitles, the top of the sentence list says "How to practise: ① Listen all the way through → ② Sentence drill → ③ Read a section". Click a step to start it; steps you've done on this audio get a tick, and the next one is bold. Click ✕ and it won't appear by itself again; bring it back from How to practise in the Read a section menu. It moves aside while you record or drill.
  - After recording one sentence with the microphone on its right and moving on to another, a hint suggests Sentence drill once: click its button to start from the next sentence, moving on automatically after each one instead of clicking the microphone every time.
- **Editing a sentence shows how to split it**: the scissors under Edit this sentence now say Split, with a line explaining it: put the cursor where you want the break and click Split or press `⇧↩` (`Shift+Enter` on Windows) to make two sentences. Thanks to a user for the feedback.

### Fixed
- **Shortcuts can be combinations with Return**: Settings → Keyboard shortcuts now accepts combinations with Return such as `⌃⌥↩` (`Ctrl+Alt+Enter` on Windows), keypad Enter too. Return on its own still saves edits, and `⌘↩` (`Ctrl+Enter` on Windows) stays for sending feedback. Thanks to a user for the feedback.

## [0.18.0] - 2026-11-07

### Added
- **Feedback**: write to the developer from inside the app. Click Write under Version in Settings, or on a Mac use Shadowing → Send Feedback… in the menu bar. Describe a problem or a feature you'd like, leave contact details if you want, and click Send.
  - With Attach diagnostics ticked, the system version, chip, memory, transcription and explanation services and installed plugins go along to help track down the problem; What's attached shows each line first. No API keys, files or recordings.
  - Only goes online when you click Send. If sending fails, your text is still there to try again, or use Copy text to send it another way.
- **One question after 3 days of practice**: once you've practised on 3 days (at least a minute each), a small card in the top right asks "What's the most awkward part?". Write a line to send it to the developer; the feature you want most is welcome too.
  - Asked only once: No thanks or ✕ and it won't come back. It only appears when you've been idle for 20 seconds and moves away as soon as you play or record.
  - Sends only the version, system and interface language: no audio, subtitles or diagnostics.
- **Switch folders quickly**: click the folder name at the top of the sidebar (or press `⌘O`) to see every folder you've opened and switch with one click, instead of digging through the system dialog.
  - Pin to top keeps folders you use often at the top; the rest are listed by most recent, up to 6. Remove the ones you don't want. Folders that moved or are on a disconnected drive are marked as missing.
  - Each folder remembers the audio you were last listening to, so you pick up where you left off (playback position was already kept per file). `⌘O` then Return flips between your last two folders.
  - Clicking a sentence-book sentence from another folder switches to that folder. If the last folder can't be opened, the welcome page lists recent folders too.
- **Click a sentence to play it**: click a sentence's text to play from there; click the playing sentence again to loop it, and click the looping one to start it over. Selecting text by dragging and double-clicking a word work as usual without jumping.
- **LRC subtitles**: a `.lrc` with the same name next to the audio (common with textbook MP3s) is read automatically, and Import other subtitle file can pick LRC too. Each line plays until the next one starts, and original and translation lines with the same time become one sentence.

### Improved
- **Subtitles in older encodings just work**: SRT / VTT / LRC in Shift_JIS, GBK, Big5, Windows-1252 and other encodings are recognized when opened, no need to re-save as UTF-8 first.
- **Fewer buttons beside a sentence**: hovering a sentence shows only explain, loop, record and …; edit, merge with next, start a new section here and add to the sentence book are in …, with the same shortcuts. Sentences in the sentence book still show a lit ☆.
- **One step fewer in onboarding**: the AI sign-in step is gone, leaving intro, transcription and start. Sentence explanation is set up the first time you click explain.

### Fixed
- **Same-name subtitles load more reliably**: subtitles next to an audio or video file load automatically whenever the names look the same, without importing by hand. For example a full-width ＋ in the video name and a half-width + in the subtitle name, full-width and half-width letters and digits, different capitalization, or Japanese kana stored in another form on macOS (が versus か + ゛).
  - If there's more than one same-name subtitle file and one can't be read (it's empty, say), the next is used.

## [0.17.2] - 2026-11-04

### Fixed
- **The Theater picture no longer grows and shrinks**: the subtitles under the picture now have a fixed height, so the picture doesn't rescale and flicker when the subtitle goes from two lines to three. Long sentences first drop the next sentence, then use a slightly smaller font if they still don't fit.
  - The Theater picture is also bigger: less margin around it, a shorter subtitle area than before for long sentences, and wider subtitle lines.

## [0.17.1] - 2026-11-03

### Fixed
- **The video picture no longer goes blank**: clicking the playing video again, or double-clicking it in the list, no longer leaves a blank picture with sound only. Before, you had to switch to another video and back to get the picture.
  - Switching videos or picture layouts no longer leaves the old picture reading the video file in the background.

## [0.17.0] - 2026-10-31

### Added
- **Hide text**: shadow by ear without reading. Hide text above the subtitles, or `H`, turns each sentence into a grey bar as long as the sentence; the playing one is followed, so you still see how long sentences are and where you are.
  - Click a bar to see just that sentence; it hides again when another one plays. Hold `H` to peek at the playing sentence and let go to hide it.
  - The small arrow next to it has Show after: each sentence shows only once it has played through, so with Pause to repeat on you see it during the pause.
  - Translations, explanations and plugin marks (such as furigana) hide too; find and replace and Read a section still show everything. Theater's hide-this-sentence uses the same switch.
- **Wait until I've finished**: Pause to repeat's Wait can now be I've said it, so you don't have to guess how many seconds to pause. After each sentence the microphone listens, and once you've finished and it's quiet for a moment the next sentence plays. The button says "Your turn · listening".
  - It only listens for when you've finished and records nothing; the first use asks for microphone access. If you don't speak it waits for Space, and `Esc` switches to waiting for a key too.
- **Sentence book**: come back tomorrow to sentences you're stuck on. Hover a sentence and click ☆ (or press `B`) to add it; it comes back tomorrow, in 7 days and in 30 days. Whatever audio they're from, they're all under Sentence book · today 3 at the bottom of the sidebar.
  - Start takes them one by one: it opens the sentence's audio and loops it, with Pause to repeat and Hide text as you set them. When you can say it, click Got it (or press `]`); if you're still stuck it comes back tomorrow. You can also Record once to compare.
  - Sentences recorded 3 or more times show a faint ☆ asking whether to add them.

### Improved
- **Pause to repeat is easier to find and understand**: the button at the bottom says Pause each when off, and the result when on, such as "Pause 2 s each", "Pause by length" or "Wait each"; it keeps its label in a narrow window too.
  - How long to pause is one of three: by length (short / standard / long, standard being the sentence length plus 1 second), fixed seconds (1, 2, 3 or 5 with one click, or 0–30 seconds in fine steps, 0 meaning no pause), or wait. The old "no pause" became 0 seconds, and a custom length multiplier is still under Custom….
  - The panel works out this sentence's pause for you: "This sentence 2.8 s → pause 3.8 s".
  - While looping a sentence, the loop bar says "Pause 3.8 s between repeats"; click to adjust. When off it asks "Pause between repeats?"; click to turn it on.
- **A hint when you need it**: pausing by hand at the end of sentences several times in a row, looping a sentence many times, or always continuing early or pressing `Esc` during the pause brings up one question about turning on Pause to repeat or making it longer or shorter; click the hint's button to change it. Each hint appears only once.
- The sample practice has a new step, pause after each sentence.
- Speak along recordings now describe the "0.42 s behind the original" figure: close behind, typical for learners, or more like listening and then repeating (as a guide only).

## [0.16.0] - 2026-10-30

### Added
- **Media keys and headphone buttons**: ⏯ ⏮ ⏭ on the keyboard and the buttons on your headphones now control shadowing, even when you've switched to another app.
  - ⏯ is the same as the play key on the player bar: play / pause, or pause / resume while recording or replaying a take.
  - ⏭ goes to the next sentence, ⏮ replays this one from the start (press again quickly for the previous one); without subtitles they skip back and forward. While looping a sentence they loop the previous / next one instead.
  - On AirPods, one, two and three presses are ⏯ ⏭ ⏮, so you can shadow away from the computer.
  - The audio you're practising shows in the Mac's Control Center and the Windows media overlay; turn this off in Settings → Keyboard shortcuts.
- **Custom key combinations**: when changing a key in Settings → Keyboard shortcuts you can now hold Ctrl or Alt (or ⌘ on a Mac) and press a key for a combination, such as `⌃⌥T` on a Mac or `Ctrl+Alt+T` on Windows. Default single keys are unchanged, and keys you've already changed keep working.
  - While you hold modifiers the button shows `⌃⌥…`, and the next key completes it. A combination the app or system already uses (such as `⌘C`) gets a note asking you to pick another.
  - Before, pressing a combination while changing a key got stuck on "Press a key…".
- Shortcuts can also be `F1`–`F12`, handy for foot pedals and presenter remotes.

## [0.15.0] - 2026-10-29

### Added
- **Pause to repeat**: pause after each sentence so you can say it, then play the next one automatically. Click Pause next to the A–B loop at the bottom to turn it on and again to turn it off (or press `G`); your pause settings are kept.
  - The small arrow next to it sets how to pause after each sentence: no pause, fixed seconds (0.5–30), by length (longer sentences pause longer, and slower playback pauses longer too), or wait for Space.
  - Each sentence can play several times (1–10) before moving on, like a language-lab repeater.
  - The button counts down during the pause; Space continues at once, and `Esc` switches to waiting until you've finished.
  - Works while looping a sentence, a section or an A–B loop too: it pauses between repeats.
- **Copy the current sentence**: with no text selected, `⌘C` (`Ctrl+C` on Windows) copies the original text of the sentence that's playing or looping.
- **Custom shortcuts**: every playback shortcut can be changed in Settings → Keyboard shortcuts; picking a key that's already in use swaps the two. The shortcut sheet (`?`) and button tooltips follow.

### Fixed
- Installing a plugin written for another version (such as a Japanese furigana plugin tried before 0.14) now explains in Settings → Plugins that this version of the app can't use it, instead of installing and doing nothing.

## [0.14.0] - 2026-10-27

### Added
- **Plugin marks**: plugins can now mark up the sentences of a transcript. The first is Japanese furigana, which shows readings above the kanji in Japanese subtitles.
  - Japanese furigana: in Settings → Plugins, choose hiragana, katakana or romaji (romaji follows the kana spelling, e.g. 東京 is toukyou). Word splitting and readings run on this computer (the plugin carries the IPADIC dictionary), with no network. Readings come from the dictionary, so a few words (rendaku, names) may be wrong.
  - Plugin marks in the playback settings shows or hides them, for when you want to test yourself.
  - Mark plugins can draw more than readings: small text above characters (pinyin, phonetics), notes on hover (meanings), underline or bold (grammar points, new words), and a line under the sentence (translation). Future plugins like this won't need an app update.
  - Plugins can have their own options (a set of buttons, a switch, a text box), under the plugin in Settings → Plugins.
  - Plugin and app versions are more forgiving: anything in a plugin the app doesn't recognize is skipped instead of refusing the install. Plugin authors, see `docs/plugin-dev.md`.

## [0.13.0] - 2026-10-27

### Added
- **Video**: mp4, m4v and mov videos show up in the list alongside audio (with a small film icon after the name). Open one to see the picture above and the sentences below.
  - Sound still comes from the player: speed, A–B loop, sentence loop, recording and transcription all work as with audio. The picture follows the sound when slowing down, jumping and looping.
  - Drag the bar under the picture to resize it; clicking the picture plays / pauses too.
  - WebM and MKV videos are listed but can't be played yet: opening one explains why and what to do.
  - Three layouts, cycled with `V` (also at the top right of the picture and in the playback settings): picture on top; **Side by side** (the default in a wide window: picture and the current sentence on the left, the whole transcript on the right); **Theater** (the picture as large as possible, with this sentence and the next below; this one can be hidden so you shadow without reading).
  - **Cover subtitles**: downloaded videos often have subtitles burned into the picture. Turn this on in the playback settings to cover them with a blurred band, and drag its top and bottom edges on the picture to fit.
  - The playback settings also have No picture, just listen.
  - **YouTube import can bring the picture too** (YouTube import plugin 0.3.0): choose Sound + picture and a resolution (360p–1080p, with an approximate size) in the confirm dialog. It downloads the H.264 picture and the original m4a audio and joins them into one mp4, without re-encoding or ffmpeg. Sound only is still the default, and your last choice is remembered.
  - **Dub**: a new way to record over video. The picture plays without the original sound, so you speak to the lip movements; the take is saved like Speak along, and the card says how far behind the lips you were. Watch the dub plays the picture with your voice.

## [0.12.0] - 2026-10-24

### Added
- **Word-by-word highlight**: in transcribed subtitles, the playing sentence lights up character by character with the sound (word by word in English), with the part not yet spoken in grey. Pausing stops where it got to.
  - Only transcribed subtitles know when each character is said. Imported SRT / VTT, subtitles next to the audio, YouTube subtitles and the samples still light up a whole sentence at a time; subtitles transcribed before this version need transcribing again.
  - Editing text, AI proofreading, splitting and merging keep the timing of each character, and with it, splits land more accurately.
  - If you don't want it, switch Highlight to Sentence in the playback settings (the speed button on the right of the player bar).

## [0.11.0] - 2026-10-19

### Added
- **Windows version**: 64-bit Windows 10 / 11 is supported. Download `Shadowing-windows-x64-setup.exe` from the website or the Releases page; it installs for the current user without admin rights, and updates in the app like the Mac version.
  - The interface, playback, loops and recording are the same as on the Mac, with Ctrl in place of ⌘. Transcription uses cloud services only (Groq, OpenAI and others); local transcription is Mac only.
  - The YouTube import plugin has a Windows version too (`…-windows-x86_64.zip`).

### Known limitations
- The Windows installer isn't code-signed yet, so SmartScreen says "Windows protected your PC": click "More info", then "Run anyway".

## [0.10.0] - 2026-10-18

### Added
- **English interface**: the interface, menus, hints and error messages are now available in English.
  - New installs follow the Mac's language: Chinese if Chinese is the preferred system language, otherwise English. Existing installs stay in Chinese.
  - Switch any time in Settings → Language (Same as Mac / 简体中文 / English); it takes effect at once.
  - With the English interface, sentence explanations and AI proofreading notes are written in English too. Chinese explanations you saved before are still there when you switch back.

### Known limitations
- Release notes and What's New were Chinese only for now (the English update notice listed no highlights). The YouTube import plugin's name, description and messages were still in Chinese too.

## [0.9.1] - 2026-10-18

### Fixed
- After unzipping the zip version with anything other than the built-in Archive Utility, macOS said Shadowing "is damaged", even with "Anywhere" allowed: the unzipped app had extra hidden files that broke its signature. The zip no longer contains them, so it opens whatever you unzip it with.

## [0.9.0] - 2026-10-18

### Added
- **Plugins, and the first plugin, YouTube import**: paste a YouTube link to import the video's audio into the open folder and practise with it.
  - Copy a link somewhere else, come back to the app and press `⌘V` (or click ＋ at the top of the list → Import from link…). You first see the title, length and whether there are human-made subtitles; pick the subtitles and the subfolder (YouTube by default), then click Download.
  - Keep practising while it downloads. The audio appears in the list straight away, in the folder it's going to, with progress and a cancel button; more links queue up and download one at a time. When done it's an ordinary row you click to listen.
  - The ＋ at the top of the list is where all audio gets added: import from a link, open another folder (the old folder icon moved here), more ways to import (to Settings → Plugins).
  - The audio is YouTube's original m4a track, not re-encoded, so quality is unchanged. Human-made subtitles come along (automatic ones don't); if the sentence breaks are poor, remove the subtitles and transcribe instead.
  - Plugins are installed and removed in Settings → Plugins. This version only installs from a folder, with a plugin store to come later: the YouTube import plugin is attached to this release (`Shadowing-YouTube-plugin-…-macos-arm64.zip`); unzip it and install from the folder. The first YouTube import downloads yt-dlp (about 51 MB) from GitHub.
  - Plugins are programs that run on your Mac, so only install plugins you trust. Only download content you have the right to use.

### Improved
- **Sentence explanations go into more detail**: instead of picking a few words and grammar points, the whole sentence is broken into chunks in order, each with its meaning and, where needed, grammar: a verb's dictionary form, the full form of a spoken contraction (なんない = ならない), sentence-final tone.
  - A Tone line under the translation (such as "caring, a little reproachful") tells you how to say it when shadowing.
  - Long sentences are split into bigger chunks so the whole explanation stays short.
  - Explanations saved before are in the old format and get explained again when opened.

## [0.8.1] - 2026-10-17

### Added
- **What's New**: see what changed in each version inside the app.
  - The first launch after an update says "Updated to …" in the top right with what's new; click See what's new for the full notes.
  - Open it any time: Shadowing → What's New… in the menu, or What's New next to the version number in Settings. The newest version is on top; click an older one to expand it.

## [0.8.0] - 2026-10-17

### Added
- **Split and merge sentences yourself**: automatic transcription sometimes cuts a sentence in two or joins two into one; now you can fix that.
  - Press `E` to edit the sentence, put the cursor where it should break and press `⇧↩` to make two sentences. `⌫` at the start merges with the previous sentence, `⌦` at the end with the next one. The edit box has these three buttons too.
  - Without editing, hover a sentence and click Merge with next.
  - Splits snap to a nearby pause, so looping the sentence won't cut a word in half.
  - Made a mistake? `⌘Z` undoes it.
- **Practise a sentence several times in a row**: catching up with the original's pace often takes several tries, and you no longer click for each one.
  - **Continuous**: click Continuous on the recording card (or press `M` while looping a sentence). Each take starts the next one automatically, and the card shows "Take 3". When you're happy press Space to keep just that take; `Esc` discards them all. A whole take without speaking stops it and keeps the previous one.
  - **Sentence drill**: Read a section (`⇧M`) has a new way to read: one sentence at a time, recorded as many times as you choose (1 to 20) before moving to the next automatically, keeping the last take of each.
  - The recording card is simpler too: click Original or Mine to the left of the waveforms to play, with only the common buttons below.
- **The play key pauses recording and replay**: while recording or replaying a take, the play key in the middle of the player bar pauses, and pressing it again carries on from where it stopped.
  - Works for single-sentence recording, Continuous, Sentence drill, Read a section and replaying takes.
  - Nothing you say while paused is recorded, and the original sentence resumes where it stopped.
  - Space works as before.

### Improved
- **Speak along works properly**: you now really speak along with the original. Start talking as soon as it plays; once the original ends and you finish your last words, recording stops by itself instead of switching to "your turn".
  - The button while recording is now Stop, and skip original is gone.
  - Quiet shadowing is recorded too. Before, it often stopped before you'd finished, or said it didn't hear you.
  - A fan in the room or the original leaking from the speakers into the microphone is no longer saved as your voice.

### Known limitations
- In Speak along, if someone keeps talking or there's other noise in the room, a take where you didn't speak may count as one where you did.
- With Bluetooth headphones, a little of the original may be lost where it resumes after a pause.

## [0.7.0] - 2026-10-15

### Added
- Shadowing recording: each sentence has a microphone on its right (or press `M`) to record yourself saying it and compare it with the original. Works without headphones.
  - Two ways, switched on the recording card: **Listen, then speak** (the original plays once, then it's your turn) and **Speak along** (speak together with the original).
  - Recording ends by itself when you pause after speaking, no key needed; Space ends it too, `Esc` cancels.
  - Without headphones the microphone picks up the original from the speakers; it's removed afterwards, leaving only your voice.
  - With AirPods or other Bluetooth headphones, the Mac's built-in microphone records instead: opening the headphones' microphone turns what you hear into phone-call quality.
  - Takes replay automatically: Listen, then speak plays the original and then you; Speak along plays both together so you hear whether you're in time. The original's and your waveforms are lined up, with how much faster or slower your rhythm was, or how many seconds behind the original you were. Click a waveform to hear just that one; `P` replays the last take.
  - Every take is saved in the app; the card lets you go through earlier takes and delete unwanted ones. Sentences you've recorded show the number of takes on their microphone.
  - Without subtitles you can record once an A–B loop is set.
  - The first recording asks for microphone access in macOS.
  - Recording and listening to takes counts towards the practice log (recording time is in the light part of the bar chart, like shadowing while paused).
  - Settings has a new Recording section: how much space takes use, and one click to delete takes whose original audio can no longer be found (moved or deleted).
- Read a section: read a whole section (or the whole text) in one go, without stopping after each sentence. It's split into sentences afterwards, each one comparable with the original.
  - The book button above the subtitles (or `⇧M`) chooses what to read (this section / the whole text) and how; a section heading can also record that section directly.
  - **Read on your own**: the original doesn't play and you read at your own pace. The highlight follows you, moving to the next sentence when you pause at the end of one (`[` `]` correct it if it falls behind), and it ends after the last sentence.
  - **Read along**: the original keeps playing and you read with it; it ends when the original has finished and you stop. Works without headphones.
  - The result sits right in the transcript: a line above the section shows your time against the original (or, reading along, how far behind you were on average), with Compare each sentence (original then yours for each), My reading and Together. Earlier readings of the section are there too.
  - Each sentence's piece shows up on that sentence's microphone too, comparable and deletable like single-sentence takes.
- Listen all the way through: Together, Compare, Original or Mine on the recording card (or clicking the expanded waveform, or `P`) plays on to the next recorded sentence when this one ends, the same way as the first, so you can listen through the whole text. Sentences without takes are skipped; Space or `Esc` stops at the sentence that's playing. The automatic replay right after recording plays just that sentence.
- Like lyrics: when playback reaches (or stops on, or loops) a recorded sentence, your take unfolds below it: the original's and your waveforms, how much faster or slower or how far behind, and a click on a waveform plays that sentence's comparison. It folds away when the next sentence plays. Read a section's Compare each sentence unfolds whichever sentence it's on. The full recording card (switch modes, earlier takes, delete, record again) is still the microphone or `M`.

## [0.6.0] - 2026-10-13

### Added
- Dialog sections: when an audio has several dialogues (one per question in a listening exercise, say), the subtitles are split into sections, each with a small heading such as "Dialog 2". It happens automatically after transcribing or importing subtitles (at clearly longer pauses, or when one group of speakers changes to another; offline, no AI), and older subtitles are split when opened. With only one section the interface is as before.
  - Click a heading to rename it; hover a heading to merge it into the section above, or hover a sentence to start a new section there. Changes are kept in the app and don't touch the subtitle file next to the audio.
  - Loop this section on a heading sets the whole section as an A–B loop; `{` / `}` jump to the previous / next section (a running loop moves along).
  - The top of the subtitle list shows which section is playing; click it to jump to any section.

## [0.5.1] - 2026-10-12

### Fixed
- After an update, the system asked for your login password before the app could read the API keys in the keychain (once for every new version). The app is now signed with a fixed certificate, so macOS knows a new version is still the same app. Updating to this version asks one last time: click "Always Allow" and later updates won't ask again.
- The keychain item holding your keys is renamed from "dev.shadowing.app" to "Shadowing" (the old name looked like a development build). Keys already saved move over automatically.

## [0.5.0] - 2026-10-12

### Added
- First launch has onboarding in four steps: the main features and your learning language → local transcription → AI sign-in → practise with a sample or open your own folder. The middle two can be skipped and finished later in Settings.
  - Local transcription: shows this Mac's chip, memory and free space, recommends a suitable Whisper model and says why, and downloads it in the background with one click; you can carry on before it finishes. Intel Macs set up cloud transcription instead.
  - AI sign-in: sign in in the browser with a ChatGPT plan or an OpenRouter account and the model is chosen for you; or enter an API key for OpenAI, Anthropic, Gemini, DeepSeek and others, or use Ollama / LM Studio on this computer.

### Changed
- The download is now a .dmg: open it and drag Shadowing into Applications, no unzipping. The website's download button points to the .dmg too (the zip is still there).
- The recommended local model now looks at the chip and free space as well as memory: Max / Ultra chips with 32 GB or more get the most accurate Large v3, and a nearly full disk gets a smaller model that fits. The model list in Settings says why too.

## [0.4.0] - 2026-10-12

### Added
- Practice log (the chart button in the top bar): how long you practised today, in the last 7 days and in total, and your streak; a daily bar chart of the last 14 days (playing and paused shadowing shown separately), a calendar of the last six months, and the audio you practised most in the last 30 days.
  - Only real practice counts: all playback time counts (even with the window in the background); after pausing, time until your next action within 90 seconds counts too, for shadowing or reading explanations. Longer than that counts as being away.
  - Each day starts at 4 a.m., so late-night practice counts for the day before. The log stays on this Mac only.
- Daily goal (15 minutes by default; change it to 5–60 minutes or none in the practice log): the top bar button becomes a ring that fills as you practise, turns into a green tick when you reach the goal, and says once "Today's 15-minute goal is done".
  - The practice log has a goal line (how much is left, how many of the last 7 days hit it), the bar chart shows the goal line, and the streak now counts days in a row that hit the goal.
  - Changing the goal only affects today onwards; earlier days use the goal they had, so raising it doesn't reset your streak.
- Progress without opening the log: next to the goal ring the top bar shows today's minutes (such as "12/15 min", or "✓ 18 min" when done); under the audio title is how long you've practised that audio in total ("1 h 39 min practised").
- In-app updates: the app checks for a new version when opened and shows a notice in the top right; click "Update and reopen" to download, replace and reopen it, keeping your settings and subtitles, with no zip to download. You can also check by hand from Shadowing → Check for Updates… or under Version at the bottom of Settings.
  - Updates are signed and aren't installed if the check fails.
  - Works from this version on: earlier versions need one more manual download.

### Changed
- A new app icon: a dark background with a ring of loop arrows around three sound bars.

## [0.3.0] - 2026-10-11

### Changed
- When transcription reaches telling speakers apart, the button changes from Cancel to Skip: the finished subtitles are kept, just without speakers (before, the whole transcription was lost).
- Built-in cloud services (OpenAI, Anthropic, Gemini, ChatGPT accounts and others) can no longer have their address changed; only local and custom services take an address, so keys can't be sent elsewhere.
- Smaller download: the zip went from 13.4 MB to 11.0 MB and the app itself from 37 MB to 25 MB.
- The minimum system is now listed as macOS 11 (the earliest on Apple Silicon) instead of 10.13.

### Fixed
- Opening an audio that can't be opened no longer leaves the previous one playing in the background (the interface had switched, but the old audio couldn't be stopped).
- When a file is shorter than it claims (common with partly downloaded MP3s), setting an A–B loop near the end no longer makes the app quit.
- On systems with WebKit older than Safari 16.4 (such as un-updated macOS 12 and macOS 13.0–13.2), the app could open to a blank window: a hint used syntax older WebKit doesn't support.
- Holding Space, `L`, `S`, `R`, `I` or `E` no longer keeps toggling; `←` `→` `↑` `↓` `[` `]` `−` `=` still repeat when held.
- The tenths of A / B points are no longer rounded down (12.6 seconds used to show as 12.5).
- `[` in hints is drawn as a key too.
- Pressing ⌘, while the AI setup wizard is open no longer stacks two windows.
- Transcription: sentence boundaries snapped to pauses no longer overlap the next sentence (looping a sentence won't start in the middle of the previous one).
- If the network drops during a model download without closing the connection, Cancel now works at once; after a minute with no data the download stops with a message, and downloading again resumes where it left off.
- Saving is sturdier: data is flushed to disk before writing, so a power cut or crash can't leave the settings file empty (which used to be treated as corrupt, losing folders, settings and AI setup). Playback position is saved in the background, so the interface no longer waits for the disk while playing.
- AI proofreading and local models (Ollama, LM Studio) wait longer for an answer, so long subtitles time out less.
- During ChatGPT / OpenRouter browser sign-in, a fake callback from another program on the computer no longer makes sign-in fail.

## [0.2.0] - 2026-10-10

### Added
- Play order: in order (the default), repeat all, repeat one, or stop at end, cycled with `R` or chosen in the playback settings.
  While a section is looping (A–B or sentence loop), playback won't move on to another audio.

### Changed
- The player bar at the bottom is now in three parts: the A–B loop on the left, playback controls in the middle, and a single playback settings button on the right.
  - The settings button shows the current speed (such as `0.85×`), with the play order's icon in front when it isn't "in order".
  - The common speeds 0.75 / 0.85 / 1.0 / 1.25 moved into the playback settings, with fine speed, skip length and play order.
  - Pressing `−` `=` `R` makes the settings button shrink briefly, to show where the change is.
  - In a narrow window the loop button shows short text ("A–B", "Set B", "Sentence 3").
- The old continuous play switch became play order; if you had continuous play off, it's now "stop at end".

## [0.1.0] - 2026-10-09

The first public version (macOS, Apple Silicon).

### Added
- Native playback: speed change without pitch change, A–B loop, sentence loop, loop count.
- Subtitles: import SRT / VTT, or transcribe with local Whisper or a cloud service, with speakers told apart.
- Edit subtitles, find and replace all, AI proofreading, explain a sentence (translation, new words, grammar points; answers are saved).
- First launch has a sample to practise with and an AI setup wizard.

[Unreleased]: https://github.com/mxggle/shadowing/compare/v0.17.1...HEAD
[0.17.1]: https://github.com/mxggle/shadowing/compare/v0.17.0...v0.17.1
[0.17.0]: https://github.com/mxggle/shadowing/compare/v0.16.0...v0.17.0
[0.16.0]: https://github.com/mxggle/shadowing/compare/v0.15.0...v0.16.0
[0.15.0]: https://github.com/mxggle/shadowing/compare/v0.14.0...v0.15.0
[0.14.0]: https://github.com/mxggle/shadowing/compare/v0.13.0...v0.14.0
[0.13.0]: https://github.com/mxggle/shadowing/compare/v0.12.0...v0.13.0
[0.12.0]: https://github.com/mxggle/shadowing/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/mxggle/shadowing/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/mxggle/shadowing/compare/v0.9.1...v0.10.0
[0.9.1]: https://github.com/mxggle/shadowing/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/mxggle/shadowing/compare/v0.8.1...v0.9.0
[0.8.1]: https://github.com/mxggle/shadowing/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/mxggle/shadowing/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/mxggle/shadowing/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/mxggle/shadowing/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/mxggle/shadowing/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/mxggle/shadowing/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/mxggle/shadowing/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/mxggle/shadowing/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/mxggle/shadowing/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/mxggle/shadowing/releases/tag/v0.1.0
