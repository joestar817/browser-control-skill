---
name: browser-control
description: 使用 Node.js 版 Playwright CLI 控制本机已安装的真实 Google Chrome 浏览器，完成接近人类操作方式的网页任务。当 Codex 需要通过可见浏览器检查、验证、导航、搜索、比较或操作实时网站时使用；当用户提供 URL 并要求获取最新页面内容时使用；当登录态、动态页面、视觉状态或浏览器交互很重要时使用；当任务需要先拆分为 Antigravity 风格 plan 再执行浏览器操作时使用。
---

# BrowserControl

## 概览

通过系统已安装的 Google Chrome 操作网站，不使用 Playwright 自带的 Chromium 作为主浏览器。用独立 profile 和 Chrome DevTools Protocol (CDP) 端口启动 Chrome，再用 Node.js 版 Playwright CLI 连接和操作，让动作发生在用户可见的真实浏览器会话里。

## 安装

只使用 Node.js 版 Playwright CLI。只要满足平台前置要求，以下命令适用于 Windows、macOS 和受支持的 Linux 发行版。

全局安装：

```bash
npm install -g @playwright/cli@latest
playwright-cli --help
```

本地临时使用：

```bash
npx playwright-cli --help
```

显式安装 Playwright CLI 使用的浏览器：

```bash
playwright-cli install-browser
playwright-cli install-browser --with-deps
```

`--with-deps` 主要用于 Linux 系统依赖安装。Playwright CLI 当前官方要求 Node.js 20 或更高版本。详细信息和更新以 `references/playwright-installation.md` 为准。

此 skill 要求系统中已经安装 Google Chrome。不要自动安装 Chrome。如果检测不到已安装的 Chrome，必须停下来并告诉用户手动安装 Google Chrome。

## 执行流程

1. 将用户原始需求复述为一个浏览器任务。
2. 在打开或修改页面前，先拆分一个简短 plan。使用 3-7 个具体步骤，例如打开站点、搜索、选择结果、查看详情页、核实答案、汇报。
3. 每完成一步就标记进度。页面被拦截、跳转、要求登录、出现验证码或表现与预期不同时，及时告诉用户。
4. 优先发现并接管已有 CDP Chrome 实例；只有确认没有可用 CDP 实例时，才启动新的专用 Chrome。
5. 每个重要动作前，都从视觉和语义两方面观察页面。使用截图、accessibility snapshot、locator、页面文本和 URL 状态。
6. 优先通过可见浏览器交互执行动作：点击、输入、按键、滚动、选择、等待导航、检查渲染后的文本。直接 HTTP/API 调用只能作为交叉验证或明确 fallback，并说明用了 fallback。
7. 从实时页面状态核实最终事实。对于动态页面或登录敏感网站，不要只凭一次不完整快照下确定结论。
8. 默认只关闭 Playwright 连接。除非用户要求，不要删除 profile。

## Chrome 启动模式

优先使用 `scripts/browser_control.mjs` 查找 Chrome、发现已有 CDP 实例并启动浏览器：

```bash
node browser-control/scripts/browser_control.mjs doctor
node browser-control/scripts/browser_control.mjs discover
node browser-control/scripts/browser_control.mjs launch --port 9222
```

`launch` 默认会先探测常见本机 CDP 端口；如果发现已有可用实例，会直接返回 `attach_command`，不要再启动新的 Chrome。

启动命令使用 Antigravity 风格的 Chrome 参数：

```text
--remote-debugging-port=<port>
--remote-debugging-address=127.0.0.1
--user-data-dir=<dedicated profile>
--disable-fre
--no-default-browser-check
--no-first-run
--auto-accept-browser-signin-for-tests
--ash-no-nudges
--disable-features=OfferMigrationToDiceUsers,OptGuideOnDeviceModel
```

不要添加 `--enable-automation`。不要使用用户日常 Chrome profile。不要把调试端口暴露到 `0.0.0.0`。

## Playwright CLI 连接模式

启动 Chrome 后，优先让 Playwright CLI 通过 CDP 连接该实例：

```bash
playwright-cli attach --cdp=http://127.0.0.1:9222
playwright-cli snapshot
playwright-cli click e15
playwright-cli type "hello world"
playwright-cli screenshot
```

如果全局命令不可用，但当前项目安装了本地版本，使用：

```bash
npx playwright-cli attach --cdp=http://127.0.0.1:9222
```

Playwright CLI 支持 `open`、`goto`、`snapshot`、`click`、`type`、`fill`、`press`、`mousemove`、`mousewheel`、`screenshot`、`tab-list`、`tab-new`、`network`、`console`、`run-code` 等命令。执行交互前先用 `snapshot` 获取元素 ref，再用 ref 操作页面。

CDP attach 只支持 Chromium 系浏览器，并且保真度低于 Playwright 原生协议。如果高级能力失败，先尝试可见浏览器动作、页面刷新、新 tab 或新 profile，再改变整体方案。

## 实例与标签页管理

- 已有开启 CDP 的 Chrome 实例时，优先接管该实例。先运行 `discover` 或 `launch`，使用返回的 `attach_command` 连接；不要为了同一任务重复启动新实例。
- 如果指定端口不是 CDP endpoint，但端口被占用，不要强行复用；换端口启动新的专用实例或让用户处理端口冲突。
- 优先在当前相关标签页继续操作。只有需要保留原页面、隔离登录流程、对比多个页面或避免破坏当前状态时，才打开新标签页。
- 不要无休止打开标签页。每次新开 tab 后，都用 `playwright-cli tab-list` 维护页面清单；任务完成或页面不再需要时，用 `playwright-cli tab-close <index>` 关闭由本任务创建的无关标签页。
- 不要随意关闭用户原本打开的标签页。只有能确认标签页由本任务创建、已完成取证或用户明确同意时，才关闭。

## 类人操作规则

- 一次只做一个可见动作，然后观察并验证状态。
- 优先使用 `playwright-cli snapshot` 生成的元素 ref；ref 不稳定时，再使用 role selector、CSS selector 或 `run-code`。
- 当布局、验证码、视觉内容、canvas、地图或页面状态重要时，必须使用截图。
- 遇到简单图形验证码时，先截图并判断类型。若它只是普通静态图片文字、简单算式或页面内轻量确认，可尝试基于截图识别并填写；限制尝试次数，失败后停止。
- 遇到复杂验证码、滑块/拼图验证码、reCAPTCHA、hCaptcha、Cloudflare Turnstile/CF 人机验证、MFA、多因素验证、支付页面、敏感账号操作或任何明显反自动化风控时，停止自动操作并请求用户协助。
- 如果任务包含用户提供的 URL，必须先直接打开该精确 URL，再考虑搜索结果、缓存内容或先验知识。
- 如果页面内容与用户截图或粘贴证据冲突，除非实时页面能明确解释差异，否则把用户证据视为更高置信度。
- 不要悄悄和用户输入抢控制权。如果执行期间页面意外变化，重新观察、更新 plan，并只在下一步明确时继续。

## 参考资源

- 决定启动参数、CDP attach 行为或 plan/progress 样式时，阅读 `references/antigravity-pattern.md`。
- 安装 Playwright CLI 或检查当前平台要求时，阅读 `references/playwright-installation.md`。
- Chrome 发现、环境检查和 CDP 启动脚手架，使用 `scripts/browser_control.mjs`。
