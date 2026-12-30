<h1 align="center">
  <img src="assets/icon.svg" width="88" height="88" alt="Shadowing のアプリアイコン"><br>
  Shadowing
</h1>

<p align="center">
  <strong>お手本の声と、自分の声を並べて聴く。</strong><br>
  ライブラリからポッドキャストを選んだり、YouTube や手元の音声・動画を読み込んだりできます。<br>
  macOS と Windows で、一文ずつ聴いて、話して、振り返りましょう。
</p>

<p align="center">
  <a href="#インストール">ダウンロード</a> ·
  <a href="https://shadowing.nihongo.day/ja#try">ブラウザで試す</a> ·
  <a href="CHANGELOG.en.md">更新履歴（英語）</a> ·
  <a href="README.md">English</a> ·
  <a href="README.zh-CN.md">简体中文</a>
  <br>
  <a href="#ライブラリ">ライブラリ</a> ·
  <a href="#プラグイン">プラグイン</a> ·
  <a href="#練習">練習</a> ·
  <a href="#動画の吹き替え">動画の吹き替え</a> ·
  <a href="#復習">例文帳と Anki</a>
</p>

> **商用利用について** · v0.35.0 以降、**Shadowing と競合する製品・サービスを第三者に提供する目的での利用は禁止されています（有償・無償を問わず）。** 競合しない商用利用は可能です。[ライセンスと例外](#ライセンス)

<p align="center">
  <picture>
    <source media="(max-width: 640px) and (prefers-color-scheme: dark)" srcset="site/shots/hero-crop-dark.webp">
    <source media="(max-width: 640px)" srcset="site/shots/hero-crop-light.webp">
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/hero-dark.webp">
    <img src="site/shots/hero-light.webp" width="100%" alt="日本語会話の練習画面。上にお手本、下に自分の録音の波形が並び、発話の遅れが 0.42 秒と表示されている。">
  </picture>
  <br>
  <em>この録音では、お手本より 0.42 秒遅れています。二つの声を同時に再生して、どこから遅れたのかを聴いてみましょう。</em>
</p>

## まずは一文

Shadowing は無料で、学習する言語も自由です。同梱の英語・日本語サンプルは、アカウント、プラグイン、API キーなしでオフラインでも練習できます。

1. 初期設定でサンプルを使った練習を選び、一文をクリックして聴きます。
2. `M` キーで録音します。初期設定では、まずお手本を聴いてから自分が話します。
3. `P` キーで聴き比べます。波形をクリックすると、気になる箇所から再生できます。
4. `]` キーで次の文へ、`?` キーでショートカット一覧を表示します。

## ライブラリ

起動画面またはサイドバーからライブラリを開きます。最初は学習言語の教材が表示されます。v0.35.2 同梱の[カタログ](site/library/v1.json)には、7 言語・135 件の教材（ポッドキャスト 111 件、YouTube 動画 15 件、学習サイト 7 件、GitHub の教材リスト 2 件）が掲載されています。日本語、英語、韓国語、中国語、フランス語、ドイツ語、スペイン語に切り替えられ、タイトル・作者・URL で検索できます。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/library-en-dark.webp">
    <img src="assets/readme/library-en-light.webp" width="840" alt="ライブラリで日本語のポッドキャストや学習教材を探す画面（英語表示）。">
  </picture>
  <br>
  <sub>英語表示の開発プレビュー（サンプルデータ）です。アプリは日本語表示にも対応しています。</sub>
</p>

### 短い日本語ポッドキャストで練習する

1. ライブラリで日本語、ポッドキャスト、3 分以内、タイムスタンプ付き字幕の条件を選びます。例えば **Nihongo Tree** を探してみましょう。各番組は最大 100 エピソードを表示し、5 分・10 分以内でも絞り込めます。
2. 番組カードの「+」を押して保存します。保存はブックマークであり、番組全体をダウンロードする操作ではありません。
3. エピソードをリンクから読み込みます。求められたら[ポッドキャスト読み込みプラグイン](#プラグイン)をインストールまたは有効にし、字幕言語（複数ある場合）と保存先を選択します。
4. 字幕をクリックし、`S` で一文をループ、`M` で連続録音。気に入った録音は `Space` で保存、`P` で聴き比べます。苦手な文は `B` で[例文帳](#復習)に追加して翌日復習できます。

### 自分の教材を追加する

- **公開リンクを保存**：Apple Podcasts、RSS、YouTube の動画・チャンネル・再生リスト、学習サイトなどを追加できます。タイトルやカバーを取得し、名前や言語を変更できます。個別の動画は YouTube で選んで読み込みます。
- **ローカルフォルダ**：音声・動画と同名の SRT、VTT、LRC 字幕を自動認識し、再生位置も記憶します。よく使うフォルダを固定できます。メディアの直接 URL は `⌘V` / `Ctrl+V` で読み込めます（プラグイン不要）。
- **オフラインでも練習**：ライブラリを開いている間は毎日更新を確認します。手動更新も可能です。最後に保存されたカタログやローカルファイルはオフラインで利用でき、ブックマークを削除してもダウンロード済みファイルや練習履歴は残ります。

## プラグイン

「設定 → プラグイン」または[プラグイン一覧](https://shadowing.nihongo.day/plugins)から、8 種類の公式プラグインを選べます。基本の録音・再生・復習はプラグインなしで使えます。

### 会話、イントネーション、聞き取り

**ロールプレイ**：字幕付き会話で練習範囲と自分の役を選びます。話者ラベルがある場合はそれを使い、行ごとに役を変更できます。自分の台詞を隠して相手の声を聴き、返答を録音します。一つの台詞だけやり直したり、会話全体を再生したりできます。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/role-en-dark.webp">
    <img src="assets/readme/role-en-light.webp" width="540" alt="会話の 4〜9 行目で B の役を選択し、自分の台詞を隠している画面（英語表示）。">
  </picture>
  <br>
  <em>「傘を持ってきましたか？」と聞こえたら、「いいえ、忘れてしまいました。」と返してみましょう。</em>
</p>

**音の高さの比較**：字幕付きの一文を録音した後、録音カードで音の高さを表示します。二つの曲線を見比べ、マークされた単語をクリックしてお手本と自分の声の上がり下がりを確認できます。

**複数の音声で聞き比べる**：サイドバーから、現在のフォルダにある字幕を横断検索します。「それなら」などを検索し、文字を見る前に別々の音声での使われ方を聴き比べてみましょう。

### ポッドキャストや YouTube を読み込む

サイドバーの「+」からリンク読み込みを選ぶか、アプリにリンクを貼り付けます。タイトル、字幕、保存先を確認し、ダウンロード中も練習を続けられます。利用する権利がある教材のみダウンロードしてください。

- **ポッドキャスト読み込み**：Apple Podcasts の番組・エピソードリンクと RSS に対応し、提供元からタイムスタンプ付き字幕が配信されている場合は同時に読み込めます。
- **YouTube 読み込み**：元の M4A 音声を保存します。音声と映像を選べば H.264 の MP4 を[吹き替え練習](#動画の吹き替え)に利用できます。人が作成した字幕がある場合は読み込み可能です。

### 字幕に読み方や元の形を表示

二つの字幕プラグインはオフラインで動作し、併用できます。再生設定からプラグインによる注釈の表示を切り替えられます。

- **日本語ふりがな**：ローカル辞書を使って、漢字の上にひらがな・カタカナ・ローマ字の読みを表示します。
- **会話の縮約形**：「やっちゃった → やってしまった」「we’re → we are」など、会話でよく使われる形を字幕の下に表示します。

### 練習したい表現を見つける

字幕右上の「⋯」からまとめとマインドマップを選びます。「文の解説」に設定した AI サービスで字幕全体を整理し、要点やマップの枝をクリックすると元の文に移動します。プラグインの設定で「5 つの実用表現」を選ぶと、最大 5 件の表現の使い方や言い換えも確認できます。結果はローカルに保存され、Markdown でコピーできます。

<details>
<summary>プラグインのインストール・更新・削除</summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/plugins-en-dark.webp">
    <img src="assets/readme/plugins-en-light.webp" width="760" alt="目的、バージョン、サイズ、インストールボタンが表示されたプラグイン設定（英語表示）。">
  </picture>
</p>

プラグインは自分で選んだものだけがインストールされます。説明と権限を確認してください。公式一覧からのインストール時にはサイズ、SHA-256、プラグイン ID、バージョンを検証します。[Releases](https://github.com/mxggle/shadowing/releases) から信頼できるパッケージを入手して解凍し、フォルダからインストールすることも可能です。

個別に有効化・無効化・更新・削除できます。無効にしたプラグインは更新後も無効のままです。削除しても設定、データ、読み込み済み音声、録音、練習履歴は残ります。

</details>

<details>
<summary>プラグインを開発する</summary>

- 練習プランは `manifest.json` の `contributes.exercise` と `exercise.json` で定義します。[ロールプレイ](https://github.com/mxggle/shadowing/tree/main/plugins/dialogue) がその一例です。外部プログラムは実行せず、再生と録音はアプリが担当します。
- 読み込み、注釈、要約プラグインは標準入出力を通して JSON-RPC 2.0 メッセージを交換します。要約プラグインは `ai/chat` で API キーを受け取らずに AI に応答を依頼できます。実行型プラグインは自分のユーザー権限で動作するので、信頼できるものだけを利用してください。

[開発ガイド](docs/plugin-dev.md)、[ローカルプレビュー手順](https://github.com/mxggle/shadowing/blob/main/docs/plugin-preview.md)（いずれも中国語）、[MIT ライセンスのサンプル](https://github.com/mxggle/shadowing/tree/main/plugins)をご参照ください。

</details>

## 練習

### 聞き取れなかった箇所を繰り返す

字幕をクリックして再生、`S` で一文をループ、`[` と `]` で前後の文へ。音程を変えずに再生速度を 0.5〜2 倍に調整できます。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/listen-crop-dark.webp">
    <img src="site/shots/listen-crop-light.webp" width="720" alt="日本語会話の 3 行目をループ再生する画面。各行にタイムスタンプと話者名が表示されている。">
  </picture>
</p>

- **先に音を聴く**：`H` で字幕を隠し、長押しで一時的に表示します。一文を聴いた後に字幕を表示することもできます。
- **一文ごとに待ってもらう**：`G` で文ごとの一時停止を有効にします。繰り返し回数と待ち時間を調整でき、発話が終わったことをマイクで検知して次の文を再生するモードもあります。このモードは録音を保存しません。
- **文の途中だけ繰り返す**：字幕がなくても、`L` を区間の始点・終点で押すと A–B ループが設定できます。両端を 0.1 秒単位で調整し、`M` で録音、`L` で解除できます。

### お手本のリズムに合わせる

- **聞いてから話す**：お手本を聴いてから発音し、二つの声を順番に再生します。話す速さの違いを確認できます。
- **聞きながら話す**：お手本に合わせて発音し、二つの声を同時に再生します。マイクに回り込むお手本の音声を低減するため、イヤホンなしでも練習できます。
- 一文をループ中に `M` で連続録音し、`Space` で気に入った録音を残します。
- シャドーイングの練習メニューでは、一文ずつの反復、通し読み、自分のペースでの朗読を選べます。通し録音を一文ずつに分割して比較でき、`Shift+M` で前回の練習を繰り返せます。

上の波形がお手本、下が自分の声です。各波形をクリックして聴き返せます。聞きながら話すモードでは発話の遅れも表示します。Bluetooth イヤホンでは遅れの測定が難しく、Mac では音質を保つため内蔵マイクを優先します（利用可能な場合）。

<details>
<summary>通し録音を一文ずつに分割した例</summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/reading-dark.webp">
    <img src="site/shots/reading-light.webp" width="720" alt="10.7 秒の朗読と 11 秒のお手本を比較し、3 文目の波形を表示している。">
  </picture>
</p>

</details>

### 動画の吹き替え

H.264 映像・AAC 音声の MP4、M4V、MOV ファイルを開き、`V` で映像を上、左右、シアター表示に切り替えます。映像に焼き込まれた字幕は覆うこともできます。

一文を聴いた後、聞きながら話すモードの吹き替え機能を選びます。元の音声をミュートした映像に口の動きを合わせて発音し、録音した声と映像を見返しましょう。

### 字幕を整える

- Apple Silicon Mac ではローカル Whisper で文字起こしできます。両 OS とも Groq、OpenAI、互換サービスを利用可能です。Windows の自動文字起こしはクラウドサービスが必要です。話者の識別、長い間での文の分割、単語のハイライトにも対応します。
- 認識が不確かな語には点線が付きます。`E` で字幕を編集し、分割・結合・検索・置換・取り消しができます。AI の校正候補は個別に確認できます。元のファイルは書き換えません。
- `T` で翻訳を表示・ぼかし・非表示に切り替えます。二言語字幕の翻訳が優先され、欠けている部分は AI で補うことができます。

### 一文を理解してから繰り返す

「わかってるって」のように語尾の「って」でいら立ちが表れることがあります。AI サービスを設定すると、`I` キーで翻訳、文の構造、話者の語調などを確認できます。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/explain-dark.webp">
    <img src="site/shots/explain-light.webp" width="720" alt="日本語の文「わかってるって、今やろうと思ってたのに。」の下に読み方、文法、語調を解説した中国語の画面。">
  </picture>
</p>

「設定 → AI 機能」で、文字起こしと文の解説を別々に設定できます。文の解説には OpenAI、Anthropic、Gemini、DeepSeek、OpenRouter、Ollama、LM Studio、互換サーバー、または ChatGPT でのサインインを利用できます。

## 復習

- `B` で苦手な文を例文帳に追加し、翌日もう一度聴いて録音します。できるようになれば復習間隔が 7 日、30 日と延び、まだ難しければ翌日に再挑戦できます。
- 「… → Anki に追加」で、その文の音声、テキスト、保存済みの解説を Shadowing デッキに登録できます。同じ PC で Anki Desktop を起動し、AnkiConnect（アドオンコード `2055492159`）を導入してください。
- 練習記録で一日の目標、達成日数、練習時間を確認できます。再生、録音、繰り返し発音や解説を読むための短い休止時間など、実際に練習している時間を記録します。

<details>
<summary>練習記録とカレンダーの表示例</summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/practice-dark.webp">
    <img src="site/shots/practice-light.webp" width="480" alt="今日、直近 7 日、累計の練習時間と目標、連続達成日数、6 か月のカレンダー。">
  </picture>
</p>

</details>

## インストール

| 対応 OS | 最新版 | インストール方法 |
| --- | --- | --- |
| macOS 11 以降・Apple Silicon | [DMG をダウンロード](https://github.com/mxggle/shadowing/releases/latest/download/Shadowing-macos-arm64.dmg) | DMG を開き、Shadowing を「アプリケーション」にドラッグします。 |
| Windows 10 / 11・x64 | [EXE をダウンロード](https://github.com/mxggle/shadowing/releases/latest/download/Shadowing-windows-x64-setup.exe) | ユーザー単位でインストールします（管理者権限不要）。 |

両 OS ともアプリ内更新に対応します。表示言語はシステム設定に従い、設定から日本語、英語、簡体字中国語、繁体字中国語、韓国語に切り替えられます。

<details>
<summary>インストール時の注意事項</summary>

Mac 版は Apple の公証に未対応です。「壊れている」と表示される場合は、公式リリースおよび[インストールスクリプト](site/install.sh)の内容を確認してください。スクリプトは最新版のダウンロード、アプリの署名確認、「アプリケーション」へのインストール、起動を行います。

```bash
curl -fsSL https://shadowing.nihongo.day/install.sh | bash
```

Windows 版インストーラーはコード署名に未対応のため SmartScreen の警告が表示される場合があります。[公式リリース](https://github.com/mxggle/shadowing/releases)から入手したファイルであることを確認してください。

</details>

## ライセンス

v0.35.0 以降、アプリのソースコードは [PolyForm Perimeter License 1.0.0](https://github.com/mxggle/shadowing/blob/v0.35.0/LICENSE) の下で公開されています。

- **許可される利用**：個人学習、職場内での利用、その他の競合しない商用利用（例えば、社内の語学研修）。
- **禁止される利用**：Shadowing を用いて競合する製品やサービスを第三者に提供すること。名称を変更したものの販売や、競合するホスティングサービスの無償提供も含みます。
- **コードの共有**：許可される目的で改変・配布する場合は、ライセンス本文または URL を添付し、すべての `Required Notice:` 行を保持してください。

[v0.34.2 までのリリース](https://github.com/mxggle/shadowing/blob/v0.34.2/LICENSE)と [plugins/](https://github.com/mxggle/shadowing/blob/main/plugins/LICENSE) 内のコードは MIT のままです。サードパーティー製のコンポーネントにはそれぞれのライセンスが適用されます。利用するバージョンの正式な条件は [LICENSE](LICENSE) をご確認ください。

## プライバシー

アカウント登録は不要で、アプリの利用状況を収集するテレメトリーはありません。ローカルファイルはオフラインで再生でき、録音や練習履歴は自分のコンピューターに保存されます。

- ライブラリは開いている間に毎日公開カタログの更新を確認します。保存したリンクはローカルに保管されます。リンクの情報取得やフィードの読み込み・メディアのダウンロードなどは該当ウェブサイトと通信します。
- クラウド文字起こしでは選択した音声をサービスに、翻訳・解説・校正・要約では該当テキストを設定先モデルに送信します。ローカル Whisper とローカルの Ollama または LM Studio を利用すれば処理内容を端末内に保持できます。
- 現在の macOS 版では API キーやサインイントークンを本人のみアクセス可能な暗号化されていないファイルに保存します。Windows 版は資格情報マネージャーを利用します。

<details>
<summary>更新、モデル・プラグインの取得、フィードバック</summary>

- 起動時に GitHub でアプリの更新を確認します。ローカル文字起こし・話者識別のモデルは初回利用時に Hugging Face からダウンロードし、SHA-256 を検証します。
- プラグインを探すときに公式一覧を取得し、GitHub Releases からのパッケージのサイズと SHA-256 を検証します。練習プランはローカルで動作しますが、実行型プラグインはユーザー権限でファイルやネットワークにアクセスできるため、信頼できるものだけを導入してください。
- YouTube プラグインは YouTube と通信し、GitHub から yt-dlp や必要に応じて QuickJS を取得します。yt-dlp の更新確認は 1 日 1 回までです。ポッドキャスト読み込みは Apple Podcasts の情報を Apple から、フィード・音声・字幕を配信元から取得し、アプリは一時保存されたファイルを確認してから指定先へ移動します。
- フィードバックの送信ボタンを押すと、本文、任意の連絡先と添付画像、アプリのバージョン、OS、表示言語を shadowing.nihongo.day に送り、非公開の GitHub Issue として記録します。任意の診断情報には端末情報、設定した AI サービス・モデル、導入済みプラグインが含まれますが、キー、ファイル、録音は含みません。問題の内容のみ、個人情報や診断情報・添付画像を除いて公開 Issue に記載される場合があります。

</details>

## ソースからビルド

macOS での開発例です。Rust、Node.js を導入し、リポジトリのルートで実行します。

```bash
brew install cmake              # whisper.cpp 用
npm ci
npm run app                     # デスクトップ開発モード
npx tauri build --bundles app   # macOS アプリをビルド
```

| コマンド | 内容 |
| --- | --- |
| `npm run dev` | モックバックエンドによるブラウザの UI プレビュー |
| `npm run check` | フロントエンドのビルド、TypeScript、Vitest、Rust のチェック |
| `npm run smoke -- <folder>` | デバッグアプリのセルフテスト。音声フィクスチャは [make-fixtures.sh](scripts/make-fixtures.sh) で作成できます。 |

## サードパーティー

- [whisper.cpp](https://github.com/ggml-org/whisper.cpp)（MIT）および OpenAI Whisper モデル（MIT）。
- [3D-Speaker](https://github.com/modelscope/3D-Speaker) の CAM++ 話者モデル（Apache-2.0）。[tract](https://github.com/sonos/tract) で実行します。
- symphonia、cpal、rubato、signalsmith-stretch などの音声ライブラリは [Cargo.toml](src-tauri/Cargo.toml) の記載をご参照ください。
- YouTube プラグインは必要に応じて [yt-dlp](https://github.com/yt-dlp/yt-dlp)（Unlicense）と [QuickJS-ng](https://github.com/quickjs-ng/quickjs)（MIT）をダウンロードします。ポッドキャストは [roxmltree](https://github.com/RazrFalcon/roxmltree)（MIT / Apache-2.0）でフィードを読み込みます。
- 同梱サンプルの音声・テキストはパブリックドメインです。出典は [src-tauri/samples/README.md](src-tauri/samples/README.md) をご参照ください。
