<h1 align="center">
  <img src="assets/icon.svg" width="88" height="88" alt="Shadowing 应用图标"><br>
  Shadowing
</h1>

<p align="center">
  <strong>把自己的声音和原声放在一起听。</strong><br>
  从素材库挑一集播客，导入 YouTube 视频，或打开自己的音视频文件。<br>
  在 Mac 或 Windows 上逐句跟读、录音、复习。
</p>

<p align="center">
  <a href="#安装">下载安装</a> ·
  <a href="https://shadowing.nihongo.day/#try">在线试用</a> ·
  <a href="CHANGELOG.md">更新日志</a> ·
  <a href="README.md">English</a> ·
  <a href="README.ja.md">日本語</a>
  <br>
  <a href="#素材库">素材库</a> ·
  <a href="#插件系统">插件系统</a> ·
  <a href="#跟读练习">跟读练习</a> ·
  <a href="#视频配音">视频配音</a> ·
  <a href="#复习">句子本与 Anki</a>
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

## 素材库

从欢迎页或侧栏打开「素材库」，就能按正在学的语言找节目。v0.35.2 随附的[素材目录](site/library/v1.json)收录了 **7 种语言的 135 个来源**，包括 111 档播客、15 个 YouTube 视频、7 个学习网站和 2 份 GitHub 资源清单。可以切换日语、英语、韩语、中文、法语、德语和西班牙语，也可以按标题、作者或网址搜索。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/library-zh-dark.webp">
    <img src="assets/readme/library-zh-light.webp" width="840" alt="素材库按学习语言显示日语播客、YouTube 视频、学习网站和资源清单，可按时长和时间轴筛选。">
  </picture>
</p>

### 挑一集三分钟以内的日语播客

1. **筛选节目。** 在「发现素材」选日语和播客，时长选「3 分钟内」，勾上「有时间轴」。试试打开 **Nihongo Tree**，看看哪些单集带有节目方提供的字幕链接。每档节目最多列出 100 集，也能按 5 分钟或 10 分钟以内筛选。
2. **收藏节目。** 点卡片上的「＋」，以后就能从「我添加的」直接打开。收藏只保存来源，不会把整档节目下载到电脑上。
3. **下载单集。** 在想练的单集旁点「从链接导入」，按提示安装或启用[播客导入](#插件系统)。如果节目提供多种语言的时间轴字幕，选好字幕语言和保存文件夹，再确认下载。
4. **跟读和复习。** 点一句字幕，按 `S` 循环听，再按 `M` 连续跟读。满意时按空格保留这一遍，按 `P` 对比原声。还跟不上的句子按 `B` 收进[句子本](#复习)，明天接着练。

### 把常听的节目和自己的文件放进来

- **收藏公开链接。** 点「添加来源」，粘贴 Apple Podcasts、RSS、YouTube 视频、频道、播放列表或学习网站的公开链接。应用会尝试读取标题和封面，你可以改名、选学习语言。频道和播放列表会打开原站，选好单条视频再导入。
- **直接打开文件。** 打开本地音视频文件夹，应用会自动匹配同名的 SRT、VTT、LRC 字幕，记住每个文件的播放位置。可以置顶常用文件夹。复制音视频直链后，在应用里按 `⌘V` 或 `Ctrl+V` 即可导入，无需插件。
- **离线继续练。** 素材库打开时每天检查一次目录更新，也能手动刷新。断网后仍能浏览上次保存的目录、播放本地文件。从「我添加的」移除来源，会保留已下载的文件和练习记录。

## 插件系统

[官方目录](https://shadowing.nihongo.day/plugins)里有 **8 个插件**，在「设置 → 插件」里按需安装。例如，想练日剧对白，可以先用「接话对练」扮演一个角色，再用「音高对照」听听自己把哪个字读高了。只想用本地文件录音、回听和复习，直接打开就能练。

### 练接话、语调和听辨

**接话对练**　打开一段带字幕的对话，在「跟读 → 接话对练」里选起止句和角色。应用优先按说话人分配台词，也能点一句换角色。藏起自己的台词，听完对方再接话。哪句不满意就单独重录，最后回放整段对话。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/role-zh-dark.webp">
    <img src="assets/readme/role-zh-light.webp" width="540" alt="接话对练选中第 4 到第 9 句。你扮演 B，自己的三句台词已隐藏。">
  </picture>
  <br>
  <em>听到「傘を持ってきましたか？」时，试着不看台词回答「いいえ、忘れてしまいました。」</em>
</p>

**音高对照**　录完一句带字幕的话，在录音卡片上点「音高」，对照原声和自己的音高曲线。点标出的字，依次听两种读法，分辨哪儿该升、哪儿该降。

**跨节目听辨**　在侧栏打开「跨节目听辨」，试着搜「それなら」。插件会搜索当前文件夹的字幕，从每个匹配的文件里取一句。先听这个表达在不同语境里怎么用，再揭开原句核对。

### 从播客和 YouTube 导入

在侧栏点「＋ → 从链接导入」，也可以直接粘贴链接。先看标题和有哪些字幕，选好目标文件夹再下载。下载时可以继续练别的内容。请只下载你有权使用的素材。

- **播客导入**支持 Apple Podcasts 节目、单集和 RSS。选一集，连同节目方提供的时间轴字幕一起下载。一个节目有多个字幕版本时，可以选要练的语言。
- **YouTube 导入**可以只取原始 M4A 音轨，也可以选「声音 + 画面」保存 H.264 MP4，用来练[视频配音](#视频配音)。有人工字幕时可以一起导入。

### 看懂字幕里的读音和省略

两个标注插件都能离线用，也能同时打开。点播放条上的倍速，在「播放设置 → 插件标注」里统一显示或隐藏。

- **日语注音**用本地词典在汉字上方标读音，可选平假名、片假名或罗马音。
- **口语缩略形式**在字幕下方补出日语和英语的完整写法，例如「やっちゃった → やってしまった」和「we’re → we are」。

### 从整集节目里挑出想练的表达

点字幕右上角的「⋯ → **总结和思维导图**」，用「句子解释」里配置的 AI 服务整理整集字幕。点要点或导图分支，就能跳回对应的原句。也可以在插件设置中选「五个实用表达」，一次挑出最多五句，看看分别适合什么场合、还能怎么说。结果会保存在本机，也能复制为 Markdown。

<details>
<summary>安装、更新和移除插件</summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/readme/plugins-zh-dark.webp">
    <img src="assets/readme/plugins-zh-light.webp" width="760" alt="设置里的插件目录展示每个插件的版本、用途、下载大小和安装按钮。">
  </picture>
</p>

应用不会自动安装插件。安装前请查看插件说明和权限。通过目录安装时，应用会核对下载包大小、SHA-256、插件 ID 和版本。也可以从 [Releases](https://github.com/mxggle/shadowing/releases) 下载可信的插件包，解压后选「从文件夹安装」。

插件可以单独启用、停用、更新或移除。停用后再更新，插件仍保持停用。移除插件会保留设置、插件数据、已导入的音频、录音和练习记录。

</details>

<details>
<summary>开发自己的插件</summary>

- **练习方案**用 `manifest.json` 声明 `contributes.exercise`，在 `exercise.json` 里配置练习规则。例如[接话对练](https://github.com/mxggle/shadowing/tree/main/plugins/dialogue)定义角色和轮次，播放和录音由应用负责。这类插件只提供数据，不运行外部程序。
- **导入、标注和总结插件**通过标准输入输出与应用交换 JSON-RPC 2.0 消息。总结插件可通过 `ai/chat` 请应用调用已配置的模型，接口不会传递 API Key。带程序的插件以当前用户权限运行，请只安装可信来源的插件。

参阅[插件开发指南](docs/plugin-dev.md)、[本地预览与验收](https://github.com/mxggle/shadowing/blob/main/docs/plugin-preview.md)和 [MIT 许可的官方插件源码](https://github.com/mxggle/shadowing/tree/main/plugins)。

</details>

## 跟读练习

### 听清容易漏掉的词

点一句字幕就能从那儿开始听。按 `S` 循环当前句，按 `[` 和 `]` 切换前后句。播放速度可在 **0.5× 到 2×** 之间调整，音调保持不变。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/listen-crop-dark.webp">
    <img src="site/shots/listen-crop-light.webp" width="720" alt="日语对话的第三句高亮显示，正在循环播放。每句左边都有时间和说话人标记。">
  </picture>
</p>

- **先听再看。** 按 `H` 藏起字幕，按住就能偷看当前句。也可以选「听完再看」，每句播完才显示字幕。
- **每句停一下。** 按 `G` 打开「每句停」，在旁边的设置里选每句放几遍、停多久。可以按句长自动调整、固定停几秒，或等你按键。选「说完继续」，应用会通过麦克风判断你何时说完，自动播放下一句，不保存录音。
- **只练半句话。** 没有字幕也能练。在片段开头和结尾各按一次 `L` 设置 A–B 循环，用「‹ ›」每次微调 0.1 秒。按 `M` 跟读录音，或再按一次 `L` 取消循环。

### 跟上原声的节奏

- 选**听完再说**，先听原句，再自己说一遍。回听时原声和录音依次播放，还能看到自己快了或慢了多少。
- 选**边听边说**，跟着原声一起开口，录完再点「一起听」，听听两个人的节奏合不合。不戴耳机时，应用会尽量消除麦克风录进去的原声。
- 循环一句时按 `M` 开始**连续录音**，一遍录完自动接下一遍。满意时按空格，留下这一遍。
- 想练**整段对话**，点「跟读」，选择「逐句跟读」「跟着原文读」或「自己读」。一口气读完整段后，应用会把录音按句切开，方便逐句对比。按 `Shift+M` 可以沿用上次的练习方式。

对比时，上下两条波形分别显示原声和你的录音。点波形可以从卡住的地方重听。「听完再说」看语速相差多少，「边听边说」看自己落后原声几秒。蓝牙耳机的延迟会影响测量。在 Mac 上，应用会优先用内置麦克风录音，避免耳机切换到通话音质。

<details>
<summary>看看一段五句的录音如何拆开对比</summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/reading-dark.webp">
    <img src="site/shots/reading-light.webp" width="720" alt="原文 11 秒，整段朗读 10.7 秒。展开第三句可以单独对比原声和跟读波形。">
  </picture>
</p>

</details>

### 视频配音

打开 MP4、M4V 或 MOV 视频（H.264 画面、AAC 音频），按 `V` 在「画面在上」「并排」「影院」之间切换。画面里自带字幕时，打开「遮字幕」挡住提示。

先听一遍对白，再选「边听边说」并打开「配音」。这时只放画面，你来配音。看着口型说完，点「看配音」，听听自己的声音和画面能不能对上。

### 做出适合跟读的字幕

- **转写和分段。** 没有字幕时，Apple Silicon Mac 可以用本机 Whisper，两个平台都可接入 Groq、OpenAI 或兼容服务。Windows 自动转写需要接入服务。转写可以区分说话人，按停顿划分对话，播放时跟着声音逐字或逐词高亮。
- **边听边改。** 虚线标出转写没把握的地方。按 `E` 改当前句，也可以拆句、合并、查找替换或撤销。用 AI 校对时逐条决定是否采纳。改动保存在应用里，原字幕文件保持不变。
- **双语对照。** 按 `T` 显示、模糊或隐藏译文。优先使用双语字幕里已有的翻译，缺少译文的句子可以交给 AI 补齐。

### 听懂一句话的语气

图里的「わかってるって」可以译作「都说了我知道啦」。这里的「って」带着一点不耐烦。配置好 AI 服务后，按 `I` 就能查看译文、词义、语法和跟读时要留意的语气。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="site/shots/explain-dark.webp">
    <img src="site/shots/explain-light.webp" width="720" alt="日语原句「わかってるって、今やろうと思ってたのに。」下方展开中文译文、读音、语法和语气解释。">
  </picture>
</p>

在「设置 → AI 功能」里可以分别配置转写和句子解释。解释服务可选 OpenAI、Anthropic、Gemini、DeepSeek、OpenRouter、Ollama、LM Studio 或兼容服务，也可以用 ChatGPT 账号登录。

## 复习

- 按 `B` 收进**句子本**的句子，第二天会出现在复习列表里。再听一次原声，录下自己的读法做对比。选「过了」，下次复习间隔依次延长到 7 天和 30 天。选「还卡着」，明天再练。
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
