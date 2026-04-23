# Antigravity 浏览器模式

观察到的 Antigravity 命令会用独立 profile 和 CDP 端口启动系统 Google Chrome：

```text
"C:\Program Files\Google\Chrome\Application\chrome.exe"
  --remote-debugging-port=9222
  --user-data-dir=C:\Users\joest\.gemini\antigravity-browser-profile
  --disable-fre
  --no-default-browser-check
  --no-first-run
  --auto-accept-browser-signin-for-tests
  --ash-no-nudges
  --disable-features=OfferMigrationToDiceUsers,OptGuideOnDeviceModel
```

## 操作启发

- CDP attach 避开典型 WebDriver 启动流程，也不需要 `--enable-automation`。
- 独立 `--user-data-dir` 可以保留 cookies、local storage、IndexedDB、history 和 session state，同时不影响用户日常 Chrome profile。
- Chrome 136+ 的远程调试行为让非默认 user data directory 对可靠性和安全性都很重要。
- `9222` 是常见调试端口，便于排查；如果 `9222` 被占用，也可以选择其他空闲 localhost 端口。
- `http://127.0.0.1:<port>/json/version` 可验证 CDP 是否可用。
- `http://127.0.0.1:<port>/json/list` 可列出可调试 target。
- Playwright CLI 可通过 `playwright-cli attach --cdp=http://127.0.0.1:<port>` 连接该 Chrome。
- 如果已有 CDP endpoint 可用，优先接管已有实例，不要启动新实例；这样可以减少 profile 分叉、重复登录和标签页混乱。

## 任务执行风格

使用 Antigravity 类似任务结构：

```text
任务：<用户原始目标>

Plan
- [ ] 打开目标网站或用户给出的精确 URL。
- [ ] 执行请求中的搜索或导航。
- [ ] 选择最相关的实时结果。
- [ ] 检查详情页。
- [ ] 从页面证据核实最终答案。
- [ ] 汇报答案和限制。

Progress
- 已导航到 ...
- 已搜索 ...
- 已进入 ...
- 已核实 ...
```

保持 plan 项具体、可观察。浏览器暴露出登录门槛、机器人检查、跳转、禁用控件或页面结构变化等新限制时，更新 plan。

## 标签页纪律

- 优先使用当前相关 tab；必要时才新建 tab。
- 新建 tab 后维护 `tab-list`，避免任务过程中积累无关页面。
- 只关闭本任务创建且不再需要的 tab；不要关闭无法确认归属的用户标签页。
- 多页面对比完成后，保留最终证据页，关闭中间搜索页、跳转页或空白页。

## 用户干预处理

Antigravity 看起来会在浏览期间保持任务控制权。此 skill 中，除非用户明确要求，不要注入阻塞遮罩，也不要阻止用户输入。改为：

- 执行动作前把受控页面带到前台。
- 在破坏性或不可逆操作前，重新检查 URL、焦点元素、可见文本和截图。
- 如果用户活动或页面漂移改变了状态，暂停并观察新状态，然后更新 plan。
- 简单静态图形验证码可以先截图识别并有限尝试；复杂验证码、Cloudflare/CF 人机验证、MFA、支付、个人数据或账号风险操作必须请用户协助。
