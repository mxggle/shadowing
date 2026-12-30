<h1 align="center">
  <img src="assets/icon.svg" width="88" height="88" alt="Shadowing 应用图标"><br>
  Shadowing
</h1>

<p align="center">
  <strong>把自己的声音和原声放在一起听。</strong><br>
  用自己的音频和视频，在 Mac 或 Windows 上逐句跟读。
</p>

<p align="center">
  <a href="#安装">下载安装</a> ·
  <a href="https://shadowing.nihongo.day/#try">在线试用</a> ·
  <a href="CHANGELOG.md">更新日志</a> ·
  <a href="README.md">English</a>
</p>

> **商用限制** · 自 v0.35.0 起，**禁止用 Shadowing 向他人提供与它竞争的产品或服务**，无论收费还是免费。允许非竞争性商用。[查看许可和例外](#许可)

<p align="center">
  <picture>
    <source media="(max-width: 640px) and (prefers-color-scheme: dark)" srcset="site/shots/hero-crop-dark.webp">
    <source media="(max-width: 640px)" srcset="site/shots/hero-crop-light.webp">
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/hero-dark.webp">
    <img src="site/shots/hero-light.webp" width="100%" alt="Shadowing 的日语对话练习界面。上方是原声波形，下方是跟读录音，跟读者比原声晚 0.42 秒。">
  </picture>
  <br>
  <em>这次跟读比原声晚了 0.42 秒。点「一起听」，听听从哪个字开始没跟上。</em>
</p>

## 先练一句

Shadowing 可以免费使用，练哪种语言都行。自带的英语和日语示例可以离线练习，无需注册、安装插件或填写 API Key。

1. 初次设置时选「用示例练一下」，点一句字幕听原声。
2. 按 `M` 录音。默认先播放原句，看到「轮到你了」再开口。
3. 按 `P` 再听一次对比。哪段没听清，就点波形上的相应位置，从那里再听。
4. 按 `]` 换到下一句，或按 `?` 查看全部快捷键。

## 安装

| 平台 | 下载最新版 | 安装方法 |
| --- | --- | --- |
| macOS 11 及以上 · Apple Silicon | [下载 .dmg](https://github.com/mxggle/shadowing/releases/latest/download/Shadowing-macos-arm64.dmg) | 打开磁盘映像，把 Shadowing 拖进「应用程序」。 |
| Windows 10 / 11 · x64 | [下载 .exe](https://github.com/mxggle/shadowing/releases/latest/download/Shadowing-windows-x64-setup.exe) | 运行安装程序，安装到当前用户账户，无需管理员权限。 |

两个版本都支持在应用内更新。界面默认跟随系统语言，也可以在设置里切换简体中文、繁體中文、英语、日语或韩语。

<details>
<summary>遇到系统拦截时怎么办？另附 macOS 安装脚本</summary>

Mac 版尚未通过 Apple 公证。若 macOS 提示应用「已损坏」，可先查看[安装脚本](site/install.sh)，再在终端运行以下命令。脚本会下载最新版、核对应用签名、装进「应用程序」并打开。

```bash
curl -fsSL https://shadowing.nihongo.day/install.sh | bash
```

Windows 安装包尚未签名，SmartScreen 可能弹出警告。请先确认安装包来自 [Shadowing 官方发布页](https://github.com/mxggle/shadowing/releases)，再选择「更多信息 → 仍要运行」。

</details>

## 功能介绍

### 找一段想练的素材

- 打开**本地文件夹**就能播放音频和视频。应用会记住每个文件的播放进度，自动读取同名 SRT、VTT 或 LRC 字幕。
- 在**素材库**里按语言找播客、YouTube 视频和学习网站。时间不多时，可以按时长筛选播客单集，也能只看带时间轴字幕的单集。常听的节目可以通过「添加来源」收藏。
- 复制**音频或视频直链**，在 Mac 上按 `⌘V`，在 Windows 上按 `Ctrl+V`。导入播客订阅源和 YouTube 页面时，使用对应的[插件](#插件)。请只下载你有权使用的内容。

### 听清容易漏掉的词

点一句字幕开始播放，按 `S` 循环这一句，用 `[` 和 `]` 切换前后句。按 `G` 可以让每句播完后停一下，给自己留出跟读时间。想试试自己能听懂多少，按 `H` 藏起字幕。听不清时，按住 `H` 就能看一眼当前句。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/listen-crop-dark.webp">
    <img src="site/shots/listen-crop-light.webp" width="720" alt="日语对话的第三句高亮显示，正在循环播放。每句左边都有时间和说话人标记。">
  </picture>
</p>

没有字幕也能练。在想听的片段开头和结尾各按一次 `L`，就能循环这段，再按一次取消。播放速度可在 **0.5× 到 2×** 之间调整，音调不变。

### 跟上原声的节奏

- 选**听完再说**，先听原句，再自己说一遍。回听时原声和录音依次播放，还能看到自己快了或慢了多少。
- 选**边听边说**，跟着原声一起开口，录完再点「一起听」，听听两个人的节奏合不合。不戴耳机时，应用会尽量消除麦克风录进去的原声。
- 循环一句时按 `M` 开始**连续录音**，一遍录完自动接下一遍。满意时按空格，留下这一遍。
- 想练**整段对话**，点「跟读」，选择「逐句跟读」「跟着原文读」或「自己读」。一口气读完整段后，应用会把录音按句切开，方便逐句对比。按 `Shift+M` 可以沿用上次的练习方式。

在 Mac 上戴蓝牙耳机时，Shadowing 会优先用电脑内置的麦克风录音，避免耳机切换到通话音质。

<details>
<summary>看看一段五句的录音如何拆开对比</summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/reading-dark.webp">
    <img src="site/shots/reading-light.webp" width="720" alt="原文 11 秒，整段朗读 10.7 秒。展开第三句可以单独对比原声和跟读波形。">
  </picture>
</p>

</details>

### 听懂一句话的语气

图里的「わかってるって」可以译作「都说了我知道啦」。这里的「って」带着一点不耐烦。配置好 AI 服务后，按 `I` 就能查看译文、词义、语法和跟读时要留意的语气。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/explain-dark.webp">
    <img src="site/shots/explain-light.webp" width="720" alt="日语原句「わかってるって、今やろうと思ってたのに。」下方展开中文译文、读音、语法和语气解释。">
  </picture>
</p>

- 素材没有字幕时，可以用**语音转写**生成字幕。Apple Silicon Mac 支持本机 Whisper。两个平台都能用 Groq、OpenAI 或兼容服务。Windows 版自动转写需要接入服务，也可以直接使用自己的字幕文件。
- **编辑字幕**时可以改错字、拆句、合并、查找替换，或逐条确认 AI 提出的校对建议。改动保存在应用里，原字幕文件保持不变。
- 按 `T` 可以显示、模糊或隐藏**译文**。需要 AI 功能时，可选用 OpenAI、Anthropic、Gemini、DeepSeek、OpenRouter、Ollama、LM Studio 或兼容服务，也可以用 ChatGPT 账号登录。

### 回头练卡住的句子

- 按 `B` 把这句话收进**句子本**，明天再练。顺利读出后，下次复习间隔依次延长到 7 天和 30 天。卡住了就明天再来。
- 点「… → **加入 Anki**」，将这一句的音频、原文和保存过的解释制成卡片，放进「Shadowing」牌组。需要在同一台电脑上打开 Anki 桌面版并安装 AnkiConnect（插件代码 `2055492159`）。
- 在**学习记录**里设定每日目标，查看连续达标天数。播放、录音，以及暂停下来跟读或看解释的短暂时间都会计入练习时长。

<details>
<summary>查看学习记录和练习日历</summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/practice-dark.webp">
    <img src="site/shots/practice-light.webp" width="480" alt="学习记录显示今天、最近 7 天和累计练习时长，以及每日目标、连续达标 16 天和近半年的练习日历。">
  </picture>
</p>

</details>

## 插件

在「设置 → 插件」里按需安装或更新[插件目录](https://shadowing.nihongo.day/plugins)中的插件。录音、回听和复习无需安装插件。

| 插件 | 用法 |
| --- | --- |
| 播客导入 | 从 Apple Podcasts 或 RSS 选择一集，有时间轴字幕时可以一起导入。 |
| YouTube 导入 | 导入原始音轨，可选视频画面和已有的人工字幕。 |
| 接话对练 | 选一个角色，听完对方的话再接话，最后回放整段对话。 |
| 音高对照 | 对比两条音高曲线，点一个字听原声和自己的读法。 |
| 跨节目听辨 | 搜索当前文件夹的字幕，听同一个表达在不同语境里的用法。 |
| 日语注音 | 在汉字上方标出平假名、片假名或罗马音。 |
| 口语缩略形式 | 显示日英口语的完整写法，如「やっちゃった → やってしまった」和「we’re → we are」。 |
| 总结和思维导图 | 用你配置的 AI 概括节目，或挑出最多五个实用表达，点击就能回听出处。 |

停用或移除插件会保留设置、插件数据和练习记录。手动安装时，解压 [Releases](https://github.com/mxggle/shadowing/releases) 里的可信插件包，选择「从文件夹安装」。想自己写插件，可以看[插件开发指南](docs/plugin-dev.md)。

## 许可

Shadowing 主程序的源码公开。从 **v0.35.0** 起，主程序采用 [PolyForm Perimeter License 1.0.0](https://github.com/mxggle/shadowing/blob/v0.35.0/LICENSE)。

- **允许的用途**包括个人学习、工作中使用和其他非竞争性商用。例如，企业可以用 Shadowing 组织内部语言练习。
- **禁止使用 Shadowing 向他人提供竞品**，包括换名打包出售，或改成与 Shadowing 竞争的在线服务免费提供。
- 在许可范围内可以**修改和分发**代码。分发时须附上许可原文或其网址，并保留所有以 `Required Notice:` 开头的声明。

[v0.34.2 及更早的版本](https://github.com/mxggle/shadowing/blob/v0.34.2/LICENSE)和 [plugins/ 目录中的内容](https://github.com/mxggle/shadowing/blob/main/plugins/LICENSE)仍采用 MIT 许可。第三方组件沿用各自的许可。具体条款以相应版本的 [LICENSE](LICENSE) 为准。

## 隐私

无需注册账号，应用不收集使用统计。本地文件可离线播放，跟读录音和练习记录都留在你的电脑上。

- **素材库**打开时每天检查一次公共目录更新，并保留一份离线副本。你收藏的来源存在本机。查询链接、加载订阅源或下载素材时会访问相应网站。
- **云端转写**会把所选音频发给你指定的服务。翻译、解释、校对和总结会把相关文字发给你配置的模型。使用本机 Whisper 和本机运行的 Ollama 或 LM Studio 时，这些内容留在 Mac 上。
- 当前 Mac 版把 **API Key 和登录令牌**保存在仅限当前用户读写的本地文件中，文件未加密。Windows 版使用系统凭据管理器。

<details>
<summary>更新、下载、插件和反馈会用到哪些数据</summary>

- 应用启动时会向 GitHub **检查更新**。本机转写和区分说话人的模型在初次使用时从 Hugging Face 下载，并校验 SHA-256。
- 浏览插件或查找导入插件时，应用会读取**插件目录**。从 GitHub Releases 下载的插件包会核对文件大小和 SHA-256。练习方案由应用在本地读取。包含可执行程序的插件可以用你的用户权限读写文件和联网，请只安装你信任的插件。
- **YouTube 插件**会访问 YouTube，从 GitHub 下载 yt-dlp，必要时还会下载 QuickJS。每天最多检查一次 yt-dlp 更新。**播客插件**会向 Apple 查询 Apple Podcasts 链接，并从节目所在的网站获取订阅源、音频和字幕。文件移入你的文件夹之前，应用会先检查暂存文件。
- 在**意见反馈**里点击「发送」后，反馈内容、选填的联系方式、你附上的截图、应用版本、系统和界面语言会发到 shadowing.nihongo.day，保存在开发者的私有 GitHub 仓库里。可选的诊断信息包含系统详情、选用的 AI 服务和模型、已装插件，不含密钥、文件或录音。问题本身可能公开跟进，个人信息、诊断信息和截图不会公开。

</details>

## 从源码构建

在 macOS 上开发，先安装 Rust 和 Node.js，再从仓库根目录运行以下命令。

```bash
brew install cmake              # whisper.cpp 所需
npm ci
npm run app                     # 以开发模式启动桌面应用
npx tauri build --bundles app   # 构建 macOS 应用
```

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 用模拟后端在浏览器中预览界面。 |
| `npm run check` | 构建前端并运行 TypeScript、Vitest 和 Rust 检查。 |
| `npm run smoke -- <folder>` | 构建调试版并运行应用内自测，可先用 [make-fixtures.sh](scripts/make-fixtures.sh) 生成测试音频。 |

## 第三方

- [whisper.cpp](https://github.com/ggml-org/whisper.cpp)（MIT）和 OpenAI Whisper 模型（MIT）。
- [3D-Speaker](https://github.com/modelscope/3D-Speaker) CAM++ 声纹模型（Apache-2.0），用 [tract](https://github.com/sonos/tract) 运行。
- symphonia、cpal、rubato、signalsmith-stretch 等音频库，见 [Cargo.toml](src-tauri/Cargo.toml)。
- YouTube 导入插件用 [yt-dlp](https://github.com/yt-dlp/yt-dlp)（Unlicense）和 [QuickJS-ng](https://github.com/quickjs-ng/quickjs)（MIT），按需下载。播客导入插件用 [roxmltree](https://github.com/RazrFalcon/roxmltree)（MIT / Apache-2.0）读 RSS。
- 自带的示例录音和文字属于公有领域，出处见 [src-tauri/samples/README.md](src-tauri/samples/README.md)。
