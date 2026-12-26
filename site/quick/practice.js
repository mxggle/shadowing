// A browser warm-up, independent of the full player’s playback and recording.
// Share the audio context, waveform rendering and silence detection.
(() => {
  const labels = {
    "zh-CN": {
      title: "听一句，跟着说。", sub: "先试一句，桌面版能练任何语言。", topic: "练习语言", languages: ["英语", "日语", "法语", "德语"],
      play: "听原声", begin: "开始跟读", next: "下一句", again: "再录一次", compare: "对比听听", stop: "停止播放",
      original: "原声", mine: "我的", longer: "比原声多用了", shorter: "比原声少用了", same: "和原声用时差不多", unit: "秒",
      wait: "请允许使用麦克风", listen: "先听原声", speak: "轮到你了", finish: "说完了", cancel: "取消",
      denied: "请在浏览器中允许麦克风访问，再试一次。", mic: "无法使用麦克风，请用系统浏览器打开这个网页。",
      load: "原声加载失败，点一下再试。", silent: "没听到声音，靠近麦克风再试一次。", retry: "重试",
      privacy: "无需安装，录音不会上传", more: "了解桌面版", credits: "例句与录音出处",
      share: "分享这句给朋友", copy: "复制这句的链接", copied: "已复制例句链接",
    },
    "zh-TW": {
      title: "聽一句，跟著說。", sub: "先試一句，電腦版能練任何語言。", topic: "練習語言", languages: ["英語", "日語", "法語", "德語"],
      play: "聽原音", begin: "開始跟讀", next: "下一句", again: "再錄一次", compare: "比較聽聽", stop: "停止播放",
      original: "原音", mine: "我的", longer: "比原音多用了", shorter: "比原音少用了", same: "和原音用時差不多", unit: "秒",
      wait: "請允許使用麥克風", listen: "先聽原音", speak: "換你說了", finish: "說完了", cancel: "取消",
      denied: "請在瀏覽器允許使用麥克風後再試一次。", mic: "無法使用麥克風，請用系統瀏覽器開啟這個網頁。",
      load: "無法載入原音，請再試一次。", silent: "沒聽到聲音，請靠近麥克風再試一次。", retry: "重試",
      privacy: "免安裝，錄音不會上傳", more: "瞭解電腦版", credits: "例句與錄音來源",
      share: "分享這句給朋友", copy: "複製這句的連結", copied: "已複製例句連結",
    },
    en: {
      title: "Listen. Then repeat.", sub: "Try a sample here. Practice any language on desktop.", topic: "Practice language", languages: ["English", "Japanese", "French", "German"],
      play: "Listen", begin: "Start shadowing", next: "Next", again: "Try again", compare: "Compare", stop: "Stop",
      original: "Original", mine: "You", longer: "longer", shorter: "shorter", same: "About the same length", unit: "s",
      wait: "Allow microphone access", listen: "Listen first", speak: "Your turn", finish: "Done speaking", cancel: "Cancel",
      denied: "Allow microphone access in your browser and try again.", mic: "Can't access the mic. Open this page in your device’s browser.",
      load: "Couldn’t load the audio. Try again.", silent: "No speech detected. Move closer to the mic and try again.", retry: "Try again",
      privacy: "No install. Audio stays local.", more: "Explore the desktop app", credits: "Audio and sentence credits",
      share: "Share this sentence", copy: "Copy sentence link", copied: "Sentence link copied",
    },
    ja: {
      title: "聞いて、声に出す。", sub: "ここで一文。アプリならどんな言語でも。", topic: "練習する言語", languages: ["英語", "日本語", "フランス語", "ドイツ語"],
      play: "聞く", begin: "録音してみる", next: "次の文", again: "もう一度", compare: "聞き比べる", stop: "停止",
      original: "お手本", mine: "自分", longer: "長め", shorter: "短め", same: "お手本とほぼ同じ長さです", unit: "秒",
      wait: "マイクの使用を許可してください", listen: "まずはお手本", speak: "あなたの番です", finish: "録音を終える", cancel: "キャンセル",
      denied: "マイクの使用を許可して、もう一度お試しください。", mic: "マイクが使えません。端末のブラウザで開いてください。",
      load: "音声を読み込めませんでした。", silent: "声が聞こえませんでした。マイクに近づいてみてください。", retry: "再試行",
      privacy: "インストール不要。録音は端末内のみ", more: "デスクトップ版を見る", credits: "例文と音声の出典",
      share: "この例文を共有", copy: "例文のリンクをコピー", copied: "リンクをコピーしました",
    },
    ko: {
      title: "듣고 따라 말해 보세요", sub: "여기서 한 문장, 앱에서는 어떤 언어든 연습하세요.", topic: "연습할 언어", languages: ["영어", "일본어", "프랑스어", "독일어"],
      play: "듣기", begin: "따라 말하기", next: "다음 문장", again: "다시 녹음", compare: "비교 듣기", stop: "정지",
      original: "원음", mine: "내 목소리", longer: "더 길어요", shorter: "더 짧아요", same: "원음과 길이가 비슷해요", unit: "초",
      wait: "마이크 사용을 허용해 주세요", listen: "먼저 들어 보세요", speak: "따라 말해 보세요", finish: "녹음 끝내기", cancel: "취소",
      denied: "브라우저에서 마이크를 허용하고 다시 시도해 주세요.", mic: "마이크를 사용할 수 없어요. 기본 브라우저에서 열어 주세요.",
      load: "원음을 불러오지 못했어요.", silent: "목소리가 들리지 않아요. 마이크에 가까이 대고 다시 시도해 주세요.", retry: "다시 시도",
      privacy: "설치 없이 기기에서만 녹음해요", more: "데스크톱 앱 알아보기", credits: "예문 및 녹음 출처",
      share: "이 문장 공유하기", copy: "문장 링크 복사", copied: "링크가 복사됐어요",
    },
  };
  const lang = document.documentElement.lang;
  const t = labels[lang] || labels.en;
  // The sample language is independent of the page language. If they
  // match, provide a usage cue instead of repeating the same sentence.
  const samples = {
    en: [
      [1158663, "Coffee or tea?", "咖啡还是茶？", "咖啡還是茶？", "Offering a drink", "コーヒーと紅茶、どちらにしますか？", "커피 드릴까요, 차 드릴까요?"],
      [1249033, "Here we go!", "开始啦！", "開始囉！", "Getting started", "さあ、始めよう！", "자, 시작하자!"],
      [1099930, "Good morning, sunshine!", "早安，小太阳！", "早安，小太陽！", "A playful greeting", "おはよう、今日も元気だね！", "좋은 아침이야, 우리 햇살!"],
      [1249068, "Where is this place?", "这个地方在哪儿？", "這個地方在哪裡？", "Asking for directions", "この場所はどこですか？", "이곳은 어디예요?"],
      [1247582, "Where are you at?", "你现在在哪儿？", "你現在在哪裡？", "Meeting a friend", "今どこにいるの？", "지금 어디야?"],
      [1249377, "Thanks for the correction!", "谢谢你帮我纠正！", "謝謝你幫我糾正！", "Responding to feedback", "直してくれてありがとう！", "고쳐 줘서 고마워!"],
    ],
    ja: [
      [1283533, "お<ruby>疲<rt>つか</rt></ruby>れ<ruby>様<rt>さま</rt></ruby>。", "辛苦了。", "辛苦了。", "Good work today.", "仕事のあとに", "수고했어요."],
      [1283526, "<ruby>何<rt>なに</rt></ruby>を<ruby>食<rt>た</rt></ruby>べた？", "你吃了什么？", "你吃了什麼？", "What did you eat?", "食事の話", "뭘 먹었어?"],
      [1283528, "<ruby>電話<rt>でんわ</rt></ruby>して。", "给我打个电话。", "打電話給我。", "Give me a call.", "連絡のお願い", "전화해 줘."],
      [1283522, "<ruby>行<rt>い</rt></ruby>くの？", "你要去吗？", "你要去嗎？", "Are you going?", "予定の確認", "갈 거야?"],
      [1283523, "<ruby>怖<rt>こわ</rt></ruby>かった。", "刚才好吓人。", "剛才好可怕。", "That was scary.", "驚いたあとに", "무서웠어."],
      [1283521, "<ruby>彼女<rt>かのじょ</rt></ruby>は<ruby>先生<rt>せんせい</rt></ruby>です。", "她是老师。", "她是老師。", "She's a teacher.", "人を紹介するとき", "그녀는 선생님이에요."],
    ],
    fr: [
      [473865, "Comment ça va ?", "你最近怎么样？", "你最近好嗎？", "How are you?", "元気？", "잘 지내?"],
      [472619, "Allons-y !", "走吧！", "走吧！", "Let’s go!", "行こう！", "가자!"],
      [474315, "J'aime les chats.", "我喜欢猫。", "我喜歡貓。", "I like cats.", "猫が好きです。", "고양이를 좋아해요."],
      [473636, "Qu'est-ce que c'est ?", "这是什么？", "這是什麼？", "What’s this?", "これは何ですか？", "이게 뭐예요?"],
      [474581, "J'ai besoin de temps.", "我需要点时间。", "我需要一點時間。", "I need some time.", "少し時間が必要です。", "시간이 좀 필요해요."],
      [473040, "Je t'entends.", "我能听见你说话。", "我聽得到你說話。", "I can hear you.", "声が聞こえるよ。", "네 목소리가 들려."],
    ],
    de: [
      [745154, "Wie geht es euch?", "你们好吗？", "你們好嗎？", "How are you all?", "みんな元気？", "다들 잘 지내?"],
      [690424, "Ich suche den Bahnhof.", "我在找火车站。", "我在找火車站。", "I’m looking for the train station.", "駅を探しています。", "기차역을 찾고 있어요."],
      [108412, "Es schneit gerade.", "现在正在下雪。", "現在正在下雪。", "It’s snowing right now.", "今、雪が降っています。", "지금 눈이 오고 있어요."],
      [45427, "Du siehst gut aus!", "你看起来真好看！", "你看起來真好看！", "You look great!", "すてきだね！", "멋져 보여!"],
      [745223, "Wohin sollen wir gehen?", "我们去哪儿好呢？", "我們去哪裡好呢？", "Where should we go?", "どこに行こうか？", "우리 어디로 갈까?"],
      [74726, "Da fährt unser Bus.", "我们的公交车开走了。", "我們的公車開走了。", "There goes our bus.", "私たちのバスが行っちゃった。", "우리 버스가 가 버리네."],
    ],
  };
  const meaningIndex = { "zh-CN": 2, "zh-TW": 3, en: 4, ja: 5, ko: 6 }[lang] ?? 4;
  let target = "en";
  try {
    const saved = localStorage.getItem("shadowing-practice-language");
    if (Object.hasOwn(samples, saved)) target = saved;
  } catch { /* The exercise also works without persistent storage. */ }
  const paths = {
    mic: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1m-7 8v4m-3 0h6"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
    play: '<path fill="currentColor" d="M7 4.8v14.4L19 12z"/>',
    stop: '<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>',
    right: '<path d="m9 6 6 6-6 6"/>', down: '<path d="M12 4v16m-6-6 6 6 6-6"/>',
    repeat: '<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>',
    share: '<path d="M12 15V3m-4 4 4-4 4 4M7 10H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2"/>',
  };
  const icon = key => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[key]}</svg>`;
  const element = document.createElement("section");
  element.id = "quick";
  element.setAttribute("aria-labelledby", "quick-title");
  element.innerHTML = `
    <h2 id="quick-title">${t.title}</h2>
    <p class="q-sub">${t.sub}</p>
    <div class="q-card">
      <div class="q-top">
        <div class="q-languages" role="group" aria-label="${t.topic}">
          ${Object.keys(samples).map((code, i) =>
            `<button type="button" data-language="${code}">${t.languages[i]}</button>`).join("")}
        </div>
        <button type="button" data-do="next" aria-label="${t.next}"><span class="q-index"></span> ${icon("right")}</button>
      </div>
      <div class="q-line" aria-live="polite"><p></p><p></p></div>
      <div class="q-panel"></div>
      <span class="sr" role="status"></span>
    </div>
    <div class="q-foot"><p class="q-privacy">${icon("lock")}${t.privacy}</p></div>
    <a class="q-more" href="#desktop">${t.more}${icon("down")}</a>`;
  const find = selector => element.querySelector(selector);
  const panel = find(".q-panel");
  let index = 0, original, recording, operation = 0, mode = "idle", activeAction;
  let source, stream, input, capture, timeout, frame;
  const credits = document.createElement("a");
  credits.href = "quick/credits.txt";
  credits.className = "q-credits";
  credits.textContent = t.credits;
  document.querySelector("footer").append(credits);
  const hero = document.querySelector("main .hero");
  hero.id = "desktop";
  const intro = document.createElement("div");
  intro.className = "practice-intro";
  hero.before(intro);
  intro.append(element, hero);
  const fullPlayer = hero.querySelector('a[href="#try"]').cloneNode(true);
  fullPlayer.className = "q-full";
  fullPlayer.insertAdjacentHTML("beforeend", icon("down"));
  find(".q-foot").append(fullPlayer);
  const tryLink = document.querySelector('.nav-links > a[href="#try"]');
  if (tryLink) tryLink.href = "#quick";
  const languages = [...element.querySelectorAll("[data-language]")];
  const localeLinks = document.querySelectorAll(".lang-menu a, .lang-foot a");
  for (const option of languages) {
    option.onclick = () => {
      if (option.dataset.language === target) return;
      target = option.dataset.language;
      try { localStorage.setItem("shadowing-practice-language", target); } catch {}
      choose(0);
    };
  }

  const button = (action, text, symbol, style = "") =>
    `<button type="button" data-do="${action}" class="${style}">${symbol ? icon(symbol) : ""}${text}</button>`;
  const seconds = clip => clip.duration.toFixed(1) + t.unit;
  function durationDifference() {
    // Report the same difference a learner can read off the two labels.
    const delta = Math.round(recording.duration * 10) - Math.round(original.duration * 10);
    if (!delta) return t.same;
    const value = (Math.abs(delta) / 10).toFixed(1) + t.unit;
    const dir = delta > 0 ? t.longer : t.shorter;
    if (lang.startsWith("zh")) return dir + " " + value;
    return (lang === "ja" ? "お手本より " : "") + value + " " + dir;
  }
  function clipFor(buffer) {
    const pcm = mono(buffer), sr = buffer.sampleRate;
    const range = voiced(pcm, sr, 0, buffer.duration);
    if (!range) return null;
    const [start, end] = range;
    return { buffer, start, duration: end - start, bars: peaks(pcm, sr, start, end) };
  }
  function wave(clip, width = 1) {
    if (!clip) return '<span class="q-wave"></span>';
    const peak = Math.max(...clip.bars, 0.001);
    const svg = laneSvg(clip.bars.map(x => (x / peak) ** 1.45), 1, 1, Math.max(1, Math.round(54 * width)));
    return `<span class="q-wave" aria-hidden="true"><span style="width:${width * 100}%">${svg}<i>${svg}</i></span></span>`;
  }
  function lane(which, label, clip) {
    const longest = Math.max(original.duration, recording.duration);
    return button(which, `<span>${label}</span>${wave(clip, clip.duration / longest)}<small>${seconds(clip)}</small>`, "", "q-lane");
  }

  function render(state = "idle", message = "") {
    mode = state;
    const active = ["wait", "listen", "record"].includes(state);
    find(".q-top [data-do=next]").disabled = active;
    for (const option of languages) option.disabled = active;
    find(".q-card").dataset.phase = state;
    let content;
    if (state === "done") {
      const error = message;
      message = message || durationDifference();
      content = lane("original", t.original, original) + lane("mine", t.mine, recording)
        + `<p class="${error ? "q-error" : "q-hint"}">${message}</p>`
        + button("compare", t.compare, "play", "q-primary")
        + `<div class="q-row">${button("start", t.again, "repeat")}${button("next", t.next, "right")}</div>`
        + button("share", navigator.share ? t.share : t.copy, "share", "q-share");
    } else if (active) {
      message = state === "record" ? t.speak : t[state];
      content = `<div class="q-prompt">${message}${state === "record" ? '<span class="q-meter" aria-hidden="true">' + "<i></i>".repeat(26) + "</span>" : wave(original)}</div>`
        + (state === "record" ? button("finish", t.finish, "stop", "q-primary") : "")
        + button("cancel", t.cancel, "", "q-cancel");
    } else {
      content = (state === "failed" ? "" : button("sample", `<span>${t.play}</span>${wave(original)}<small>${original ? seconds(original) : "…"}</small>`, "play", "q-sample"))
        + (message ? `<p class="q-error">${message}</p>` : "")
        + (state === "failed" ? button("retry", t.retry, "repeat", "q-primary") : button("start", t.begin, "mic", "q-primary"));
    }
    panel.innerHTML = content;
    find('[role="status"]').textContent = message;
  }

  // Every action invalidates late microphone grants, decodes and playback callbacks.
  function release() {
    activeAction = null;
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
    if (source) { source.onended = null; source.stop(); source.disconnect(); source = null; }
    if (capture) { capture.onaudioprocess = null; capture.disconnect(); capture = null; }
    if (input) { input.disconnect(); input = null; }
    if (stream) { stream.getTracks().forEach(track => track.stop()); stream = null; }
  }
  function stop() {
    operation++;
    release();
    render(recording ? "done" : "idle");
  }
  function fail(message) {
    operation++;
    release();
    render(recording ? "done" : original ? "idle" : "failed", message);
  }

  // Only link to a public example. Never include audio, results or referral parameters.
  async function shareSentence(control) {
    const url = new URL("/", location.origin);
    url.searchParams.set("sentence", samples[target][index][0]);
    if (navigator.share) {
      try {
        await navigator.share({ title: "Shadowing", url: url.href });
        return;
      } catch (error) {
        if (error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url.href);
      if (!control.isConnected) return;
      control.textContent = t.copied;
      find('[role="status"]').textContent = t.copied;
    } catch {
      const field = document.createElement("input");
      field.type = "url";
      field.readOnly = true;
      field.setAttribute("aria-label", t.copy);
      field.value = url.href;
      control.replaceWith(field);
      field.select();
    }
  }

  let loading;
  function choose(i) {
    operation++;
    release();
    index = i;
    original = recording = null;
    const lines = samples[target];
    const [id, sentence] = lines[index];
    for (const link of localeLinks) link.search = "?sentence=" + id;
    for (const option of languages) option.setAttribute("aria-pressed", String(option.dataset.language === target));
    element.dataset.language = target;
    find(".q-line p").lang = target;
    find(".q-index").textContent = [i + 1, lines.length].map(n => String(n).padStart(2, "0")).join(" / ");
    find(".q-line p").innerHTML = sentence;
    const plainText = sentence.replace(/<rt>.*?<\/rt>|<\/?ruby>/g, "");
    find(".q-line").classList.toggle("q-long", plainText.length > (target === "ja" ? 7 : 17));
    find(".q-line p + p").textContent = lines[index][meaningIndex];
    render();
    // Decode off the playback context so first paint never needs mic permission.
    const request = loading = fetch(`quick/${id}.mp3`)
      .then(response => { if (!response.ok) throw Error(); return response.arrayBuffer(); })
      .then(bytes => {
        const Decoder = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        return new Decoder(1, 1, 24000).decodeAudioData(bytes);
      })
      .then(buffer => {
        if (request !== loading) return;
        original = clipFor(buffer);
        if (!original) throw Error();
        if (mode === "idle") render();
      })
      .catch(() => { if (request === loading) fail(t.load); });
  }

  function playClip(c, clip, target, done) {
    const offset = clip === original ? 0 : Math.max(0, clip.start - 0.08);
    const track = source = c.createBufferSource();
    track.buffer = clip.buffer;
    track.connect(c.destination);
    const start = c.currentTime + clip.start - offset;
    const row = find(target);
    row.classList.add("q-playing");
    function progress() {
      const elapsed = (c.currentTime - start) / clip.duration;
      row.style.setProperty("--played", Math.max(0, Math.min(100, elapsed * 100)) + "%");
      frame = requestAnimationFrame(progress);
    }
    track.onended = () => {
      cancelAnimationFrame(frame);
      row.classList.remove("q-playing");
      track.disconnect();
      source = null;
      done();
    };
    track.start(0, offset, clip === original ? clip.buffer.duration : clip.duration + 0.2);
    progress();
  }

  async function run(action) {
    const id = ++operation;
    if (activeAction) render(recording ? "done" : "idle");
    release();
    activeAction = action;
    // The two players must never play or capture on top of each other.
    if (busy()) cancelTake();
    if (take.playing || take.both) { take.both = false; stopPlayback(); drawButtons(); }
    audio.pause();
    try {
      const c = ctx();
      if (!c) return fail(t.load);
      const starting = action === "start";
      if (starting) {
        if (!navigator.mediaDevices?.getUserMedia) return fail(t.mic);
        render("wait");
        const mic = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true}});
        if (id !== operation) { mic.getTracks().forEach(track => track.stop()); return; }
        stream = mic;
        // A stalled decode or interrupted audio session must not hold the mic.
        timeout = setTimeout(() => fail(t.load), 10000);
      }
      await loading;
      if (id !== operation) return;
      if (c.state !== "running") await c.resume();
      if (id !== operation) return;
      if (starting) {
        render("listen");
        playClip(c, original, ".q-prompt", () => record(c));
        return;
      }
      const control = find(`[data-do="${action}"]`);
      control.setAttribute("aria-label", t.stop);
      if (action === "compare") control.innerHTML = icon("stop") + t.stop;
      if (action === "sample") control.querySelector("svg").outerHTML = icon("stop");
      const end = () => { activeAction = null; render(recording ? "done" : "idle"); };
      const mine = () => playClip(c, recording, '[data-do="mine"]', end);
      if (action === "mine") mine();
      else playClip(c, original, action === "sample" ? ".q-sample" : '[data-do="original"]',
        action === "compare" ? () => { timeout = setTimeout(mine, 250); } : end);
    } catch (error) {
      if (id === operation) fail(error.name === "NotAllowedError" ? t.denied : action === "start" ? t.mic : t.load);
    }
  }

  function record(c) {
    clearTimeout(timeout);
    const chunks = [];
    let samples = 0, speech = 0, quiet = 0;
    try {
      input = c.createMediaStreamSource(stream);
      // Match the full player’s local PCM capture. No encoding or network transfer.
      capture = c.createScriptProcessor(2048, 1, 1);
      const mute = c.createGain();
      mute.gain.value = 0;
      input.connect(capture).connect(mute).connect(c.destination);
    } catch { fail(t.mic); return; }
    render("record");
    const bars = find(".q-meter").children;
    capture.onaudioprocess = event => {
      const data = event.inputBuffer.getChannelData(0).slice();
      chunks.push(data);
      samples += data.length;
      let power = 0;
      for (const v of data) power += v * v;
      const rms = Math.sqrt(power / data.length);
      const bar = bars[0];
      bar.style.height = Math.min(100, 9 + rms * 700) + "%";
      bar.parentNode.append(bar);
      if (rms > 0.012) { speech += data.length; quiet = 0; }
      else quiet += data.length;
      if (speech > 0.15 * c.sampleRate && quiet > 0.95 * c.sampleRate) finish();
    };
    function finish() {
      release();
      if (!samples) return fail(t.silent);
      const buffer = c.createBuffer(1, samples, c.sampleRate);
      let offset = 0;
      for (const chunk of chunks) { buffer.getChannelData(0).set(chunk, offset); offset += chunk.length; }
      const clip = clipFor(buffer);
      if (!clip) return fail(t.silent);
      recording = clip;
      render("done");
    }
    find('[data-do="finish"]').onclick = finish;
    timeout = setTimeout(finish, 8000);
  }

  element.addEventListener("click", event => {
    const control = event.target.closest("button");
    const action = control?.dataset.do;
    if (!action || action === "finish") return;
    if (action === "next") choose((index + 1) % samples[target].length);
    else if (action === "share") shareSentence(control);
    else if (action === "retry") choose(index);
    else if (action === "cancel" || action === activeAction) stop();
    else run(action);
  });
  const interrupt = () => { if (activeAction) stop(); };
  find(".q-more").addEventListener("click", interrupt);
  fullPlayer.addEventListener("click", interrupt);
  sheet.addEventListener("click", interrupt, true);
  sheet.addEventListener("keydown", interrupt, true);
  audio.addEventListener("play", interrupt);
  document.addEventListener("visibilitychange", () => { if (document.hidden) interrupt(); });
  window.addEventListener("pagehide", stop);
  // Resolve shared IDs against the bundled examples, never as arbitrary file paths.
  const requested = new URLSearchParams(location.search).get("sentence");
  for (const [code, lines] of Object.entries(samples)) {
    const match = lines.findIndex(([id]) => String(id) === requested);
    if (match < 0) continue;
    target = code;
    index = match;
    break;
  }
  choose(index);
})();
