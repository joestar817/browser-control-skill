# Playwright CLI 安装参考

以 Playwright 官方文档为准：

- Playwright CLI 安装：https://playwright.dev/agent-cli/installation
- Playwright CLI / coding agents：https://playwright.dev/docs/next/getting-started-cli
- Playwright CLI 仓库说明：https://github.com/microsoft/playwright-cli

## 官方安装命令

全局安装：

```bash
npm install -g @playwright/cli@latest
playwright-cli --help
```

本地临时使用：

```bash
npx playwright-cli --help
```

显式安装浏览器：

```bash
playwright-cli install-browser
playwright-cli install-browser --with-deps
```

`playwright-cli` 首次使用时也会自动下载默认浏览器。`install-browser --with-deps` 可在 Linux 上安装系统依赖。

## 常用命令

```bash
playwright-cli open https://example.com --headed
playwright-cli attach --cdp=http://127.0.0.1:9222
playwright-cli snapshot
playwright-cli click e15
playwright-cli type "hello world"
playwright-cli press Enter
playwright-cli screenshot
playwright-cli tab-list
playwright-cli network
playwright-cli console
```

## 当前平台要求

以下内容来自 2026-04-24 检查到的官方文档：

- Node.js：Playwright CLI 要求 Node.js 20 或更高版本。
- Coding agent：需要 Codex、Claude Code、GitHub Copilot 或类似 coding agent。

## 系统 Chrome 要求

此 skill 使用已经安装在系统里的 Google Chrome 浏览器。Playwright 可以安装或使用浏览器，但此 skill 不能自动安装 Chrome。如果缺少 Google Chrome，停下来让用户手动安装。

可以用 `playwright-cli open --browser=chrome --headed` 让 CLI 自己打开系统 Chrome。但对于 Antigravity 类似模式，应优先在外部用 CDP 参数启动 Chrome，再用 `playwright-cli attach --cdp=<url>` 连接。

## CDP Attach 说明

`playwright-cli attach --cdp=http://127.0.0.1:9222` 会通过 Chrome DevTools Protocol 把 Playwright CLI 连接到已有的 Chromium 系浏览器。

此模式只支持 Chromium 系浏览器，并且保真度低于 Playwright 原生协议。它仍然是此 skill 的首选模式，因为它操作的是可见的真实 Chrome 实例，并使用独立持久化 profile。
