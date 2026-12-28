<div align="center">

<img src="src-tauri/icons/icon.png" width="112" height="112" alt="Shadowing のアプリアイコン">

<h1>Shadowing</h1>

<p><strong>お手本の声と、自分の声を並べて聴く。</strong></p>
<p>無料・オープンソースのデスクトップ向けシャドーイングアプリ。一文を繰り返し、自分の声を録音して、お手本と聴き比べられます。</p>

<p><a href="README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <b>日本語</b></p>

<p>
  <a href="https://github.com/mxggle/shadowing/releases/latest"><img src="https://img.shields.io/github/v/release/mxggle/shadowing?style=flat-square&label=release" alt="最新リリース"></a>
  <a href="https://github.com/mxggle/shadowing/releases/latest/download/Shadowing-macos-arm64.dmg"><img src="https://img.shields.io/badge/macOS-Apple%20Silicon-24292f?style=flat-square&logo=apple&logoColor=white" alt="Apple Silicon Mac 版のダウンロード"></a>
  <a href="https://github.com/mxggle/shadowing/releases/latest/download/Shadowing-windows-x64-setup.exe"><img src="https://img.shields.io/badge/Windows-x64-2563eb?style=flat-square" alt="Windows x64 版のダウンロード"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/mxggle/shadowing?style=flat-square" alt="MIT ライセンス"></a>
</p>

<p><a href="https://shadowing.nihongo.day/ja">公式サイト</a> · <a href="https://shadowing.nihongo.day/ja#try">ブラウザで試す</a> · <a href="https://shadowing.nihongo.day/plugins">プラグイン一覧</a> · <a href="https://github.com/mxggle/shadowing/releases/latest">リリース</a></p>

<p><sub>Mac 版は Apple の公証未対応 · Windows 版インストーラーはコード署名未対応。下記の注意事項をご確認ください。</sub></p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/shots/hero-dark.webp">
  <img src="site/shots/hero-light.webp" alt="日本語の会話画面にお手本の音声と自分の録音の波形を並べて表示" width="860">
</picture>

</div>

日本語、英語など、好きな言語の音声を自分の教材にできます。基本の再生、録音、聴き返し、練習記録はアカウント、プラグイン、API キーなしで使えます。字幕、文字起こし、AI の利用は任意です。インターフェースは日本語、英語、簡体字中国語、繁体字中国語、韓国語に対応し、システムの言語に合わせて表示するほか、設定から切り替えられます。

## はじめかた

1. 上のダウンロードボタンからお使いの OS のインストーラーを入手します。先に[インストールの注意事項](#インストール)を確認してください。
2. 手元の音声フォルダ、または同梱のサンプルを開き、字幕がある場合は一文ずつ、字幕がない場合は A–B 間のループ再生で練習します。
3. 文の横にあるマイク、または `M` キーで録音します。お手本と自分の声を同時に、あるいは個別に再生して聴き比べましょう。

## 画面イメージ

<table>
  <tr>
    <td width="50%" align="center">
      <b>録音と聴き比べ</b><br>
      <picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/shots/take-dark.webp">
  <img src="site/shots/take-light.webp" alt="お手本と自分の声の波形および発音のタイミングの比較">
</picture>
    </td>
    <td width="50%" align="center">
      <b>一文を理解する</b><br>
      <picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/shots/explain-dark.webp">
  <img src="site/shots/explain-light.webp" alt="日本語の一文に対する翻訳と文法の解説">
</picture>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <b>通し練習</b><br>
      <picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/shots/reading-dark.webp">
  <img src="site/shots/reading-light.webp" alt="セクション全体の録音と各文の比較">
</picture>
    </td>
    <td width="50%" align="center" valign="top">
      <b>練習記録</b><br>
      <picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/shots/practice-dark.webp">
  <img src="site/shots/practice-light.webp" alt="日別の練習時間グラフとカレンダー">
</picture>
    </td>
  </tr>
</table>

<sub>公式サイトで使用している UI のデモ画面です（簡体字中国語表示。他の表示言語にも対応しています）。以前のバージョンの画面を含み、v0.34.1 で撮り直したものではありません。最新版とは細部が異なる場合があります。</sub>

## シャドーイング録音

- **一文ずつ録音**：文の横のマイク、または `M` キーを押して発音し、お手本と比べます。イヤホンなしでも練習可能です。スピーカーからマイクに回り込んだお手本の音声を録音後に取り除き、自分の声を残します。
- **2つの練習方法**：「聞いてから話す」（お手本の再生後に自分が話す）と「聞きながら話す」（お手本に合わせて発音する）。話し終わったら録音が自動で止まります。
- **違いが分かる**：お手本と自分の波形が上下に並び、テンポの差や発音の遅れが表示されます。同時再生でリズムを聴き比べたり、波形の途中から再生したりできます。
- **連続録音**：一度の録音が終わると次の録音を自動で開始します。気に入った録音で Space キーを押して保存します。
- **通し練習（`⇧M`）**：会話や文章を最初から最後まで、自分のペースで、またはお手本に合わせて読み上げられます。録音後に一文ずつに分割され、各文をお手本と比較できます。一文ずつ繰り返す練習では、文ごとの録音回数も選べます。
- 残した録音はすべて保存されます（連続録音と反復練習では選択したもの、または最後のものが残ります）。再生中には、録音が該当する文の下に順番に表示されます。
- Mac で AirPods などの Bluetooth イヤホンを使う場合、Mac の内蔵マイクで録音してイヤホンの音質を保ちます。

## プラグイン

一文ずつの練習、通し録音、聴き返し、練習記録はプラグインなしで使えます。プラグインはすべて任意で、デフォルトではインストールされません。必要なものを「設定 → プラグイン」で選び、説明を確認してインストールします。信頼できるプラグインパッケージを解凍し、「フォルダからインストール」を選ぶ方法もあります。インストールしたプラグインは無効化、有効化、更新、削除が可能です。削除しても練習履歴、設定、プラグインデータは残ります。

次の3つはアプリのバージョン 0.34.1 以降が必要です。

- **ロールプレイ**：2行以上の字幕がある場合に、「シャドーイング」から自分が担当する役を選べます。
- **音の高さを比較**：テキスト付きの一文を録音した後、「音の高さ」表示に切り替えて比較できます。
- **複数の音声で聞き比べる**：フォルダを開いた後、サイドバーから字幕を横断検索できます。

字幕関連のプラグインも用意されています。

- **日本語ふりがな**：日本語の字幕に読み仮名を表示します。対応環境や詳細は[プラグイン一覧](https://shadowing.nihongo.day/plugins)を確認してください。
- **会話の縮約形**：「we’re → we are」や「やっちゃった → やってしまった」のような日英の縮約形を展開し、字幕の下に表示します。字幕の処理はローカルで行います。
- **まとめとマインドマップ**：プラグインのバージョン 0.2.0 から「5つの実用表現」を利用できます。字幕の「⋯」メニューから最大5つの表現、その使用場面、言い換えを確認できます。表現をクリックすると元の文を再生します。字幕は「文の解説」に設定した AI サービスへ送られ、プラグインが API キーを受け取ることはありません。

## リンクから読み込む（プラグイン）

読み込み用プラグインをインストールした後、リンクをコピーしてアプリ内で `⌘V`（Mac）を押し、字幕と保存先を選択します。

- **ポッドキャスト読み込み**：Apple Podcasts のエピソード・番組リンク、RSS フィード、音声ファイルの直接リンクに対応します。番組を指定した場合はエピソードを選びます。元の音声と、RSS に字幕がある場合はその字幕も読み込みます。字幕がない場合は読み込んだ後に文字起こしできます。
- **YouTube 読み込み**：元の m4a 音声トラック（再エンコードなし）、人が作成した字幕がある場合はその字幕も読み込めます。必要に応じて映像も読み込めます。
- 「設定 → プラグイン」では[プラグイン一覧](https://shadowing.nihongo.day/plugins)の内容を確認し、インストールや更新ができます。読み込み用プラグインが入っている状態で未対応のリンクを貼り付けると、対応するプラグインが案内されることがあります。配布パッケージのサイズと SHA-256 が一覧に記録された値と一致する場合のみインストールされます。[リリース](https://github.com/mxggle/shadowing/releases/latest)には ZIP パッケージも添付されています。プラグインを自作する方法は[開発ガイド](docs/plugin-dev.md)を参照してください。
- 一部のプラグインはコンピューター上でプログラムを実行します。信頼できるプラグインのみインストールし、利用する権利のあるコンテンツだけをダウンロードしてください。

## プレイヤー

- フォルダを開いて音声を選び、音程を変えずに再生速度を変更（0.5〜2.0倍）、A–B 間や一文をループ再生できます。前回の再生位置も記憶します。デコード、速度変更、ループ、音声出力を Rust のネイティブ処理で行うため、ループが滑らかです。
- 再生順：順番に再生、全曲リピート、一曲リピート、曲の終了時に停止。

## 字幕

- SRT / VTT を読み込めます（音声と同名の字幕ファイルは自動認識）。Mac（Apple Silicon）では Whisper によるローカル文字起こし、または Groq、OpenAI、互換サーバーなどのクラウドサービスを利用できます。Windows の文字起こしはクラウドサービスのみです。発話の間に合わせて文を区切り、会話中の話者を区別し、認識が不確かな語には下線を表示します。
- 文をクリックしてその位置から再生。`[` `]` で前後の文、`{` `}` で前後の会話セクションへ移動します。
- 字幕の編集、文の分割・結合、検索と置換、AI 校正候補の個別確認が可能です。変更内容はアプリ内に保存し、元の字幕ファイルは書き換えません。

## 一文を理解する

- **文の解説**：翻訳、まとまりごとの意味（必要に応じて文法も）、シャドーイングで意識したい語調などを確認できます。解説は保存されます。
- 自分で設定した AI（OpenAI、Anthropic、Gemini、DeepSeek、OpenRouter、Ollama、LM Studio、互換サーバー）を利用するか、ChatGPT のプランでサインインできます。

## Anki に追加

- 文の「…」メニューから「Anki に追加」を選ぶと、その文の音声、テキスト、保存済みの解説を「Shadowing」デッキに登録できます。デスクトップ版 Anki を起動し、AnkiConnect アドオン（コード 2055492159）を入れておく必要があります。通信は同じコンピューター内で完結します。

## 練習記録

- 今日、直近7日間、累計の練習時間、1日の目標、連続達成日数を確認できます。再生や録音、シャドーイング・解説確認のための一時停止など、実際に練習していた時間だけが計測されます。

## インストール

**macOS**（Apple Silicon、macOS 11 以降）：[最新版の DMG](https://github.com/mxggle/shadowing/releases/latest/download/Shadowing-macos-arm64.dmg) を開き、Shadowing を「アプリケーション」フォルダへドラッグします。インストール後はアプリ内に更新通知が表示されます。

現在の配布版は Apple の公証に未対応です。ブラウザからダウンロードすると macOS の警告が表示され、開けない場合があります。公式の[リリース情報](https://github.com/mxggle/shadowing/releases/latest)を確認してください。

**Windows**（64ビット版 Windows 10 / 11）：[最新版のセットアップ EXE](https://github.com/mxggle/shadowing/releases/latest/download/Shadowing-windows-x64-setup.exe) を入手します。現在のユーザー環境にインストールされ、管理者権限は不要です。Mac と同様にアプリ内から更新できます。現在の Windows インストーラーはコード署名に未対応のため、Microsoft Defender SmartScreen の警告が表示される場合があります。Windows 版の文字起こしはクラウドサービスを利用します。

## ソースからビルド

Rust、Node.js、cmake（whisper.cpp 用）が必要です。以下は macOS での開発例です。

```bash
brew install cmake
npm install
npm run app
npx tauri build --bundles app
```

その他のコマンド：

```bash
npm run check        # tsc + vite build + vitest + cargo fmt / clippy / test
npm run dev          # ブラウザ + モックバックエンド（UI 開発用）
npm run smoke -- <folder>   # デバッグアプリでセルフテスト
```

テスト用音声は `scripts/make-fixtures.sh` で作成できます。

## プライバシー

- アプリがアクセスするのはファイル選択ダイアログで指定したフォルダと同梱サンプルです。
- テレメトリーやアカウント登録はありません。アプリ自身が外部と通信する用途は次のとおりです。
  - **更新確認**：起動時に GitHub 上の最新リリースの `latest.json` を取得します。
  - **自分で送信したフィードバック**：「設定 → バージョン → フィードバック」（Mac のアプリメニューからも利用可能）で送信した本文、任意の連絡先、アプリのバージョン、OS、表示言語が shadowing.nihongo.day に送られ、開発者の非公開 GitHub リポジトリの issue として保管されます。「診断情報を添付」が選択されている場合に限り、OS のバージョン、チップ、メモリ、文字起こしや解説で利用するサービスとモデル、インストール済みプラグインの情報が付きます（API キー、ファイル、録音は含みません）。自分で添付したスクリーンショットも送られます。問題そのものは個人情報を除いたうえでこの公開リポジトリの issue に記録される場合がありますが、連絡先、診断情報、スクリーンショットは公開されません。
  - **自分で設定した AI**：文字起こしでは音声を、文の解説や校正では字幕を選択したサービスへ送ります。ローカルの Whisper、Ollama、LM Studio を利用する場合、処理する内容は端末の外に出ません。各機能がどこへ内容を送るかは設定に記載されています。リクエストは WebView ではなく Rust から送信されます。
  - **モデルのダウンロード**：ローカル文字起こしや話者識別のモデルは、初回利用時に Hugging Face から固定バージョンを取得し、SHA-256 を検証します。
  - **プラグイン一覧の取得**：「設定 → プラグイン」や、インストール済みプラグインで読み込めないリンクを貼り付けた際に、プラグイン一覧（shadowing.nihongo.day/plugins.json）を取得します。インストール時は GitHub Releases から ZIP をダウンロードします。
- **プラグイン**が独自のプログラムを実行し、ネットワークへアクセスする場合があります。練習プランのファイルはローカルで読み込みます。YouTube プラグインは YouTube と通信し、初回に GitHub から yt-dlp と QuickJS（チェックサムを検証）を取得します。yt-dlp の更新確認は1日1回までです。ポッドキャストプラグインは Apple の公開 iTunes API で RSS を探し、その配信サイトからエピソードと字幕をダウンロードします。プラグインのプログラムは自分のユーザーアカウントの権限で動作するため、ファイルの読み書きが可能です。信頼できるもののみインストールしてください。読み込みプラグインは自身のデータフォルダと一時保存先に書き込み、アプリがファイルを確認してから指定したフォルダに移動します。
- API キーやサインイントークンは端末内に保存します。Mac ではアプリのデータフォルダにあるユーザー本人のみ読み取れるファイル（暗号化はされません）、Windows では資格情報マネージャーを使用します。画面や設定には `sk-…abcd` のようなヒントだけが表示されます。

## サードパーティー

- [whisper.cpp](https://github.com/ggml-org/whisper.cpp)（MIT）および OpenAI Whisper モデル（MIT）。
- [3D-Speaker](https://github.com/modelscope/3D-Speaker) の CAM++ 話者モデル（Apache-2.0）。[tract](https://github.com/sonos/tract) で実行します。
- symphonia、cpal、rubato、signalsmith-stretch などの音声ライブラリ。詳細は `src-tauri/Cargo.toml` を参照してください。
- YouTube プラグインは [yt-dlp](https://github.com/yt-dlp/yt-dlp)（Unlicense）と [QuickJS-ng](https://github.com/quickjs-ng/quickjs)（MIT）を初回利用時にダウンロードします。ポッドキャストプラグインは [roxmltree](https://github.com/RazrFalcon/roxmltree)（MIT / Apache-2.0）で RSS を読み込みます。
- 同梱のサンプル音声・テキストはパブリックドメインです。出典は [src-tauri/samples/README.md](src-tauri/samples/README.md) を参照してください。

## ライセンス

[MIT](LICENSE)
