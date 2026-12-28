<div align="center">

<img src="src-tauri/icons/icon.png" width="112" height="112" alt="Shadowing 应用图标">

<h1>Shadowing</h1>

<p><strong>把你的声音，放在母语者旁边听。</strong></p>
<p>免费、开源的桌面跟读练习工具。循环一句，录下自己的声音，然后对照原声。</p>

<p><a href="README.md">English</a> · <b>简体中文</b> · <a href="README.ja.md">日本語</a></p>

<p>
  <a href="https://github.com/mxggle/shadowing/releases/latest"><img src="https://img.shields.io/github/v/release/mxggle/shadowing?style=flat-square&label=release" alt="最新版本"></a>
  <a href="https://github.com/mxggle/shadowing/releases/latest/download/Shadowing-macos-arm64.dmg"><img src="https://img.shields.io/badge/macOS-Apple%20Silicon-24292f?style=flat-square&logo=apple&logoColor=white" alt="下载 Apple Silicon Mac 版"></a>
  <a href="https://github.com/mxggle/shadowing/releases/latest/download/Shadowing-windows-x64-setup.exe"><img src="https://img.shields.io/badge/Windows-x64-2563eb?style=flat-square" alt="下载 Windows x64 版"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/mxggle/shadowing?style=flat-square" alt="MIT 许可证"></a>
</p>

<p><a href="https://shadowing.nihongo.day">官方网站</a> · <a href="https://shadowing.nihongo.day#try">在浏览器中试用</a> · <a href="https://shadowing.nihongo.day/plugins">插件目录</a> · <a href="https://github.com/mxggle/shadowing/releases/latest">版本下载</a></p>

<p><sub>Mac 版尚未通过 Apple 公证 · Windows 安装包尚未进行代码签名。请查看下方安装说明。</sub></p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/shots/hero-dark.webp">
  <img src="site/shots/hero-light.webp" alt="Shadowing 日语会话界面：原声与跟读录音对齐显示两条波形" width="860">
</picture>

</div>

用自己喜欢的音频练日语、英语或其他语言。核心播放、录音、回听和学习记录不需要账号、插件或 API Key；字幕、转写和 AI 都是可选的。界面支持简体中文、繁體中文、English、日本語和한국어，跟随系统语言，也可以在设置里切换。

## 快速开始

1. 从上面的下载入口选择系统对应的安装包。请先查看[安装说明](#安装)。
2. 打开本地音频文件夹或自带示例，有字幕时选择一句，没有字幕时可设置 A–B 循环。
3. 点句子旁的麦克风（或按 `M`）录音。原声和自己的声音可一起回听，也可分别播放。

## 应用截图

<table>
  <tr>
    <td width="50%" align="center">
      <b>录音和对比</b><br>
      <picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/shots/take-dark.webp">
  <img src="site/shots/take-light.webp" alt="跟读录音卡片中对齐的原声和自己声音波形">
</picture>
    </td>
    <td width="50%" align="center">
      <b>理解一句话</b><br>
      <picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/shots/explain-dark.webp">
  <img src="site/shots/explain-light.webp" alt="日语句子的译文及语法解释">
</picture>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <b>整段练习</b><br>
      <picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/shots/reading-dark.webp">
  <img src="site/shots/reading-light.webp" alt="整段朗读和逐句录音对比">
</picture>
    </td>
    <td width="50%" align="center" valign="top">
      <b>学习记录</b><br>
      <picture>
  <source media="(prefers-color-scheme: dark)" srcset="site/shots/practice-dark.webp">
  <img src="site/shots/practice-light.webp" alt="含练习趋势图和日历的学习记录">
</picture>
    </td>
  </tr>
</table>

<sub>截图来自官网的真实界面演示（简体中文界面，应用也支持其他界面语言）。其中包含较早版本演示图，并非从 v0.34.1 重新抓取；界面细节可能与最新版有所不同。</sub>

## 跟读录音

- **每句都能录**：点句子右边的麦克风（或按 `M`），说一遍，和原句对比。不戴耳机也可以：喇叭放出的原句被麦克风录进去，录完会自动去掉，只留下你的声音。
- **两种跟读方式**：**听完再说**（先放一遍原句，然后轮到你）和**边听边说**（跟着原句一起说）。说完自动结束。
- **知道差在哪**：你的波形和原句的上下对齐，写着节奏比原句快 / 慢多少，或比原声晚多少秒。“一起听”听合不合拍，点波形上的任意位置就从那里听。
- **一遍遍接着录**：「连续录」录完一遍自动接下一遍，满意了按空格留下这一遍。
- **整段一口气读**（`⇧M`）：读完一整段对话或全文，自己读或跟着原文读都行；读完自动按句子分开，每句都能和原文对比。也可以逐句跟读，每句录几遍自己定。
- 留下的每次录音都自动保存（连续录和逐句跟读只留你选的那一遍或最后一遍）。播放时，录过的句子下面像歌词一样展开你的录音。
- 用 AirPods 等蓝牙耳机时，改用 Mac 自带的麦克风录音，耳机里的声音不会变成打电话的音质。

## 插件

逐句跟读、整段录音、回听和练习记录都可以直接使用。所有插件默认不安装，由你按需选择。需要其他功能时，打开「设置 → 插件」，选择插件，核对说明后安装。也可以解压可信的插件包，选择「从文件夹安装…」。已安装的插件可以停用、再次启用、更新或移除。移除保留练习记录、设置和插件数据。

以下三个插件需要 0.34.1 或更新版本。安装「接话对练」后，有两句以上字幕时可以在「跟读」里选择角色。安装「音高对照」后，有文字的单句录音卡片可以切换到「音高」。安装「跨节目听辨」后，可在侧栏搜索当前文件夹的字幕。

现有字幕插件包括以下几项。

- **日语注音**为日语字幕添加假名读音，兼容性与功能介绍见[插件目录](https://shadowing.nihongo.day/plugins)。

- **口语缩略形式**在字幕下方显示日英口语的完整写法，例如 “we’re → we are” 和 “やっちゃった → やってしまった”。全程在本地匹配文字。
- **总结和思维导图**从 0.2.0 起提供「五个实用表达」。点字幕右上角的「⋯」打开，最多选出五个表达，附上场景和替换例句，点一下回听出处。应用把字幕发给你为「句子解释」配置的 AI 服务，插件拿不到 Key。

## 从链接导入（插件）

- 先安装导入插件。复制链接，回到应用按 `⌘V`，选好字幕和文件夹就能下载。
  - **播客导入**：Apple Podcasts 的单集或节目链接、节目的 RSS 地址、音频文件的直链；整个节目时从里面选一集。导入原始音频，节目在 RSS 里自带字幕时一起导入（大多数播客没有，导入后用转写生成）。
  - **YouTube 导入**：YouTube 原来的 m4a 音轨（不转码），有人工字幕时一起导入，也可以连画面一起。
- 「设置 → 插件」列出[插件目录](https://shadowing.nihongo.day/plugins)里的插件，确认后安装，也可以在这里更新。已有导入插件时，粘贴一个它无法导入的链接，导入框会推荐能导入它的插件。下载的插件要和目录里写的大小、SHA-256 一致才会安装。插件的 zip 也在每个版本的 [Releases](https://github.com/mxggle/shadowing/releases/latest) 附件里，可以在 设置 → 插件 → 从文件夹安装 里装。自己写插件见 [docs/plugin-dev.md](docs/plugin-dev.md)。
- 部分插件会在电脑上运行程序，请只安装你信任的插件。只下载你有权使用的内容。

## 播放

- 打开文件夹浏览音频，变速不变调（0.5–2.0×），A–B 循环、句子循环，记住每个音频听到哪里。解码、变速、循环、输出都在 Rust 里完成，循环接回没有缝。
- 播放顺序：顺序播放、列表循环、单曲循环、播完停止。

## 字幕

- 导入 SRT / VTT（音频旁的同名字幕自动读取），或者转写：本机 Whisper（Apple Silicon），或云端服务（Groq / OpenAI / 自建兼容服务；Windows 版只用云端服务）。句子边界对齐到真实停顿，对话里区分说话人，转写时没把握的字画虚线。
- 点一句从这一句播放，`[` `]` 换句，`{` `}` 换对话段落。
- 修改字幕：改一句、断句和合并句子、查找和全部替换、AI 校对（只给建议，由你确认）。改动只存在应用自己的数据里，不改写音频旁的字幕文件。

## 解释这一句

- 译文、把整句按顺序拆成几块讲意思（需要时讲语法），还有跟读时要照着说的语气。答案会保存。
- 用你自己设置的大模型：OpenAI、Anthropic、Gemini、DeepSeek、OpenRouter、Ollama、LM Studio、自定义服务，或用 ChatGPT 账号登录。

## 加入 Anki

- 句子右边的「…」→「加入 Anki」：这一句的录音、原文和保存过的解释做成一张卡片，放进「Shadowing」牌组。要开着 Anki 电脑版并装好 AnkiConnect 插件（代码 2055492159），只和这台电脑上的 Anki 通信。

## 学习记录

- 今天、最近 7 天、累计练了多久，每日目标和连续达标天数。只算真正在练的时间：播放、录音，以及暂停下来跟读、看解释的时候。

## 安装

**macOS**（Apple Silicon，macOS 11 及以上）：到 [Releases](https://github.com/mxggle/shadowing/releases/latest) 下载 `.dmg`，双击打开后把 Shadowing 拖进“应用程序”。装好以后有新版本时应用里会提示，点一下就能更新。

这个版本没有 Apple 公证，浏览器下载的会被系统拦下，有时提示“已损坏”。在终端运行下面这一行，它会重新下载最新版、装进“应用程序”并打开（不改系统设置，脚本在 [site/install.sh](site/install.sh)）：

```bash
curl -fsSL https://shadowing.nihongo.day/install.sh | bash
```

已经拖进“应用程序”的，也可以只去掉隔离标记：`xattr -dr com.apple.quarantine /Applications/Shadowing.app`。

**Windows**（64 位的 Windows 10 / 11）：到 [Releases](https://github.com/mxggle/shadowing/releases/latest) 下载 `Shadowing-windows-x64-setup.exe` 运行，装在当前用户下，不需要管理员权限，以后同样在应用里更新。安装包还没有代码签名，SmartScreen 会先拦一下：点“更多信息”，再点“仍要运行”。Windows 版转写用云端服务。

## 从源码构建

需要 Rust、Node.js 和 cmake（whisper.cpp 要用）：

```bash
brew install cmake
npm install
npm run app          # 开发模式启动
npx tauri build --bundles app   # 打包 .app
```

其他命令：

```bash
npm run check        # tsc + vite build + vitest + cargo fmt / clippy / test
npm run dev          # 浏览器 + mock 后端，只用来调 UI
npm run smoke -- <文件夹>   # 构建调试版，在真实应用里跑自测（先用 scripts/make-fixtures.sh 生成测试音频）
```

## 隐私

- 应用只访问你在对话框里选择的文件夹，加上自带的示例。
- 没有遥测，不用注册账号。应用自己只在这些时候联网：
  - **检查更新**：打开时读 GitHub 上最新版本的 `latest.json`；
  - **你发的反馈**：在应用里写了反馈（设置 → 版本 → 意见反馈，或 Mac 上应用菜单里的“发送反馈…”）并按下发送时，你写的内容、选填的联系方式、应用版本、系统和界面语言，以及诊断信息（没取消勾选“附上诊断信息”时才有：macOS 或 Windows 版本、芯片、内存、转写和句子解释用的服务与模型、装了哪些插件；不含 Key、文件和录音）和你附上的截图会发到 shadowing.nihongo.day，作为一条 issue 存在开发者的私有 GitHub 仓库里。问题本身可能会去掉联系方式等个人信息后，公开在本仓库的 issue 里跟进；联系方式、诊断信息和截图不公开；
  - **你设置的 AI**：转写会上传音频给你选的服务，解释和校对会把句子发给你选的模型；选本机模型（Whisper、Ollama、LM Studio）则不出这台电脑。设置里每个功能都写明内容发到哪里。请求都从 Rust 发出，不经过网页界面；
  - **下载模型**：本机转写和区分说话人的模型在第一次用到时从 Hugging Face 下载，固定版本并校验 SHA-256；
  - **插件列表**：打开 设置 → 插件，或粘贴一个已装的插件都导入不了的链接时，读插件目录（shadowing.nihongo.day/plugins.json）；安装时从 GitHub Releases 下载插件的 zip。
- **你安装的插件**如果包含程序，可以自行联网。练习方案文件由应用在本地读取。YouTube 导入插件会访问 YouTube，第一次用时从 GitHub 下载 yt-dlp 和 QuickJS（校验 SHA-256），之后每天最多查一次 yt-dlp 新版本。播客导入插件对 Apple Podcasts 的链接会查 Apple 公开的 iTunes 接口找到节目的 RSS，然后从节目所在的网站读 RSS、下载这一集和它的字幕。插件程序以你的用户权限运行，能读写你的文件，所以只安装你信任的插件。导入插件只写自己的数据文件夹和一个暂存文件夹，应用检查过里面的文件才移进你的文件夹。
- API Key 和登录 token 只存在你自己的电脑上：macOS 上是应用数据文件夹里一个只有你的用户账户能读的文件（没有加密；存钥匙串的话每次更新后都会重新要密码），Windows 上是凭据管理器。设置和界面里只有 `sk-…abcd` 这样的提示。

## 第三方

- [whisper.cpp](https://github.com/ggml-org/whisper.cpp)（MIT）和 OpenAI Whisper 模型（MIT）；
- [3D-Speaker](https://github.com/modelscope/3D-Speaker) CAM++ 声纹模型（Apache-2.0），用 [tract](https://github.com/sonos/tract) 运行；
- symphonia、cpal、rubato、signalsmith-stretch 等音频库，见 `src-tauri/Cargo.toml`；
- YouTube 导入插件用 [yt-dlp](https://github.com/yt-dlp/yt-dlp)（Unlicense）和 [QuickJS-ng](https://github.com/quickjs-ng/quickjs)（MIT），第一次用时下载；播客导入插件用 [roxmltree](https://github.com/RazrFalcon/roxmltree)（MIT / Apache-2.0）读 RSS；
- 自带的示例录音和文字属于公有领域，出处见 [src-tauri/samples/README.md](src-tauri/samples/README.md)。

## 许可

[MIT](LICENSE)
