# 落地页

`site/` 是 Shadowing 的落地页：一个静态页面，不需要构建。支持五种语言：简体中文（`index.html`）、繁体中文（`zh-tw.html`，线上 `/zh-tw` / `/zh-hant`）、英文（`en.html`，线上 `/en`）、日文（`ja.html`，线上 `/ja`）、韩文（`ko.html`，线上 `/ko`），并在导航栏与页脚提供语言切换菜单，初次访问根据浏览器偏好自动推荐。

- `index.html`：简体中文主页（样式和脚本都内联）。「试一句」的示例播放器用 `gongitsune.mp3`，它是 `src-tauri/samples/ja/ごんぎつね.mp3` 的副本（公有领域，出处见 `src-tauri/samples/README.md`）。示例里的「跟读」按钮在浏览器里录一句、和原句并排画两条波形，录音只留在访客的浏览器里，不上传。
- `zh-tw.html` / `en.html` / `ja.html` / `ko.html`：繁体中文、英文、日文与韩文落地页，采用地道自然的本地化文案和符合目标语言习惯的字型与排版。五个首页共用同一份正式版信息。
- `shots/`：页面上的应用截图，浅色和深色各一套（`*-light.webp` / `*-dark.webp`，无损 WebP，2× 像素），`*-crop-*` 是手机宽度用的裁切版。这些是真实界面，取自宣传视频工程（本地 `video/`）的舞台画面：去掉字幕层、相机复位、2× 渲染后导出。界面改版后要重新导出一套，文件名不变就不用改页面。
- `og.png`：分享到社交平台时的预览图（1200×630），用浅色首屏截图拼的。
- 官网版本以 GitHub 上可下载的最新正式版为准。打包时 `scripts/bump-version.sh` 只改应用版本。正式发布后，原有的 `scripts/site-after-release.sh` 从 GitHub 读取最新正式版，核对发布标签，调用 `scripts/site-sync.mjs release` 更新 `site/release.json` 和五个首页。通过 Actions 发布草稿时，仍需在正式发布后按原流程运行 `scripts/site-after-release.sh vX.Y.Z`。
- 五个首页的首屏标签、下载版本、安装包大小、更新列表首项和版本统计随正式版一起更新。中英文更新说明取自对应的 CHANGELOG。其他语言尚未翻译时会先链接到该版发布说明，后续可直接改该条的正文。首屏标签优先取本版简短的粗体标题，缺省时显示「查看更新内容」。旧条目的手写文案不会被替换。
- 用 `node scripts/site-sync.mjs check` 离线检查五个首页是否与 `site/release.json` 一致，`scripts/check-version.sh` 也会运行这项检查。用 `node scripts/site-sync.mjs changelog` 按已记录的正式版重新生成页面，不会把准备中的版本提前展示出来。
- 下载按钮指向 `releases/latest/download/Shadowing-macos-arm64.dmg` 和 `…/Shadowing-windows-x64-setup.exe`，发布流程每次都会上传这两个固定名字的安装包，
  所以发版后不用改页面（Windows 的要仓库变量 `WINDOWS_RELEASE` 开着）。在 Windows 电脑上打开时，页面末尾的脚本把 Windows 版的按钮放到前面、
  导航的“下载”换成安装包。
- `plugins.html`（线上是 `/plugins`，`vercel.json` 的 `cleanUrls`）：插件目录。列表来自同一文件夹的 `plugins.json`，页面用脚本读出来画成卡片
  （全部按文字插入，只跟随 https 链接）；下面是安装步骤、怎么写插件、怎么提交。插件有 `darwin-arm64` 和 `windows-x86_64` 两个包时，卡片上是
  “Mac 版”“Windows 版”两个下载按钮（在 Windows 电脑上 Windows 版在前）；只有 Mac 的包时还是一个“下载”。样式里的颜色变量、按钮、导航、页脚是从 `index.html` 复制的，改了那边记得同步。
- `plugins.json`：上架的插件，每条固定 zip 的地址、大小和 SHA-256（格式见 [docs/plugin-dev.md](../docs/plugin-dev.md) 末尾）。
  **上架一个插件**：读源代码、核对 zip、在应用里装一次，然后在这里加一条（`shasum -a 256` 算哈希，GitHub Release 的附件也能用
  `gh release view <tag> --json assets` 看 `digest`）。`node scripts/check-plugin-list.mjs` 检查格式（`npm test` 也会查）。
  随应用发布的插件（`scripts/release-plugins.sh`）不用手动改：发布以后 `scripts/site-after-release.sh` 把新版本的 zip、大小和 SHA-256 写进来
  （新插件按它的 manifest 加一条），连同首页的下载大小一起提交到 `main`。第三方插件照旧手动加。提交入口是 GitHub 的 issue 表单 `.github/ISSUE_TEMPLATE/plugin.yml`。
- 首页的「插件」一节（`#plugins`）里那个导入确认框和下载中的两行是照应用的 `ImportLink.tsx` 用 HTML 画的，不是截图；应用里的样子变了要跟着改。
- `install.sh`：一键安装脚本，用户在终端运行 `curl -fsSL https://shadowing.nihongo.day/install.sh | bash`。它用 curl 下载最新的 .dmg（curl 下载的文件没有隔离标记，打开时不会说“已损坏”），挂载后把 Shadowing.app 复制进“应用程序”（替换旧版、先关掉正在运行的），校验签名（只认 Shadowing 自己的证书，哈希写在脚本里）再打开。安装一节的命令框和 README、Release 说明里都用这一行。`vercel.json` 让它以 `text/plain` 返回，浏览器里能直接看内容。
- `api/feedback.mjs`（线上是 `POST /api/feedback`）：接收应用里写的意见反馈，在私有仓库 `mxggle/shadowing-feedback` 里开成一条 issue
  （标签是来源 `feedback` / `card-3days` 和 `app:macos` / `app:windows`）。应用从 Rust 发送（`src-tauri/src/feedback.rs`），不经过网页界面。
  它是 Vercel 的 Node.js 函数：`api/` 里文件名不以 `_` 开头的文件都会成为一个地址，所以这里只放这一个。
  要在 Vercel 项目的 Environment Variables 里设 `FEEDBACK_GITHUB_TOKEN`：fine-grained token，只给这个仓库，权限只开 Issues 的读写；改了要重新部署才生效。
  `FEEDBACK_REPO` 可选，换成别的仓库（`owner/name`）。返回：200 `{ ok: true }`；不是 POST 是 405；内容不合格 400 `invalid`；超过 16 KB 413 `too-large`；
  同一个 IP 10 分钟内超过 5 条 429 `rate`（带 `Retry-After`）；没设 token 503 `unconfigured`；GitHub 出错或 10 秒没回应 502 `upstream`。
  限速只记在函数实例的内存里（尽力而为，换了实例就重新算），不存 IP；日志只写结果和 GitHub 的状态码，不写反馈的内容、联系方式和诊断信息。
  本地 `npx serve site` 不运行函数：要试就用 `npx vercel dev`，或者跑测试 `npx vitest run scripts/feedback-api.test.mjs`。
- SEO / GEO：每页有标题、描述、canonical、四种语言互相的 hreflang、`SoftwareApplication` 和 `FAQPage` 结构化数据；四个语言页末尾的「常见问题」（`#faq`）和 `FAQPage` 必须逐字一致。`llms.txt` 是给 AI 助手读的英文简介（事实要和应用一致：插件没有沙箱，不写路线图上还没做的功能）。`sitemap.xml`、`robots.txt` 也在这里。`scripts/site-seo.test.mjs`（`npm test` 会跑）检查这些对得上，加新页面时记得加进 sitemap。每周有一个定时任务跑这个检查、看线上页面和 AI 搜索里能不能找到 Shadowing，有问题就开 PR。
- `blog/`（线上 `/blog`）：文章栏目，简体中文。`blog/index.html` 是列表，每篇一个 `blog/<slug>.html`（复制已有的一篇改：标题、描述、canonical、`BlogPosting` 结构化数据、日期），样式在 `blog/blog.css`（颜色和首页一样）。新文章要加进列表和 `sitemap.xml`（带 `lastmod`），测试会查。文章只写一手内容（开发记录、真实测量、用户反馈改出来的功能），不编造 harry 的个人经历；稿件在项目文件的 `seo/drafts/`，note / Zenn（日文）和知乎的版本也放在那里，由 harry 用自己的账号发，文末链回官网。目前没有自动写文章的定时任务。
- 部署：Vercel 导入本仓库，Root Directory 填 `site`，Framework Preset 选 Other，不需要 Build Command。合并到 `main` 就自动上线。
- 访问统计：Vercel Web Analytics（项目的 Analytics 页里已开启）。`index.html` 的 `<head>` 末尾加载 `/_vercel/insights/script.js`，这个地址只在 Vercel 部署上有，本地预览时 404 是正常的。

本地预览：`npx serve site`（和 Vercel 一样，`/plugins` 能打开 `plugins.html`）。跟读按钮要用麦克风，只能在 `localhost` 或 https 下用，直接双击打开 `index.html` 不行。
