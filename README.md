# BrowserControl Skill

BrowserControl 是一个面向 Codex 的浏览器控制 skill。它的目标是改进直接使用 Playwright CLI Skill 时偏粗暴的浏览器操作方式：先规划任务，再像人类一样在真实、可见的 Google Chrome 中逐步点击、输入、滚动、截图和验证页面状态，尽量让动态页面或登录敏感网站的结论来自当前浏览器里的实时内容。

这个项目的设计灵感来自 Antigravity 的浏览器操作体验：先拆解任务计划，再逐步操作浏览器，并在执行过程中持续观察和更新进度。

## 适用场景

- Codex 需要打开用户给出的精确 URL，并获取当前页面内容。
- 页面依赖登录态、JavaScript 渲染、跳转、弹窗、标签页或视觉状态。
- 需要比较搜索结果、文档页面、GitHub 页面、控制台页面或其他动态网站。
- 需要用截图和 accessibility snapshot 交叉验证，而不是只依赖静态 HTML 或搜索摘要。

## 工作方式

BrowserControl 使用本机已安装的 Google Chrome，不使用 Playwright 自带 Chromium 作为主浏览器。它会用独立 profile 和 Chrome DevTools Protocol 端口启动或接管 Chrome，再通过 Node.js 版 Playwright CLI 连接到这个真实浏览器实例。

核心流程：

1. 将用户请求拆成一个简短、可观察的浏览器任务计划。
2. 优先发现并复用已有 Chrome CDP 实例。
3. 如果没有可用实例，则用独立 profile 启动系统 Chrome。
4. 使用 `playwright-cli attach --cdp=...` 连接浏览器。
5. 通过截图、snapshot、locator、URL 和页面文本逐步操作并验证结果。
6. 汇报最终结论，同时说明登录、验证码、页面不完整或实时验证失败等限制。

## 使用

将 `browser-control` 目录安装到 Codex skills 目录后，在任务中指定使用 `$browser-control`：

```text
使用 $browser-control 打开 https://example.com，检查页面当前显示的主要内容。
```

### 常用检查命令：

```bash
node browser-control/scripts/browser_control.mjs doctor
node browser-control/scripts/browser_control.mjs discover
node browser-control/scripts/browser_control.mjs launch --port 9222
```

### 连接 Chrome：

```bash
playwright-cli attach --cdp=http://127.0.0.1:9222
playwright-cli snapshot
playwright-cli screenshot
```

### 前置要求：

- Node.js 20 或更高版本。
- Node.js 版 Playwright CLI：`npm install -g @playwright/cli@latest`。
- 本机已安装 Google Chrome。

## 效果对比

声明：以下内容只是为了验证效果，若对相关占有有所冒犯，请联系我删除相关内容

### Antigravity效果

Antigravity 的启发点是“先计划，再像人一样控制浏览器”。下面的前两张图展示了 Antigravity 的聊天计划和浏览器执行状态。

![Antigravity chat plan](docs/antigravity-chat.png)

![Antigravity browser run](docs/antigravity-browser-run.png)

### codex直接使用Playwright CLI Skill

![Codex with Playwright CLI Skill](docs/codex-chat.png)

直接操作后的浏览器结果如下，很容易被识别为机器人，卡在人机验证，而且手动操作也过不了验证：

![Playwright CLI Skill browser result](docs/codex-browser-result.png)

### BrowserControl Skill操作效果

BrowserControl 在此基础上加入 Antigravity 风格的任务拆解、进度反馈、并且不会触发人机验证

![BrowserControl result](docs/browser-control-result.png)

BrowserControl 访问有CF防御站点，自动等验证，并且自动识别简单验证码

![mulan](docs/mulan.png)

## 目录结构

```text
browser-control/
  SKILL.md
  agents/openai.yaml
  references/
  scripts/browser_control.mjs
docs/
  antigravity-chat.png
  antigravity-browser-run.png
  codex-chat.png
  codex-browser-result.png
  browser-control-result.png
```

## 许可证
[MIT](./LICENSE)
