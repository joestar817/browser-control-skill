#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const ANTIGRAVITY_ARGS = [
  "--disable-fre",
  "--no-default-browser-check",
  "--no-first-run",
  "--auto-accept-browser-signin-for-tests",
  "--ash-no-nudges",
  "--disable-features=OfferMigrationToDiceUsers,OptGuideOnDeviceModel",
];

const DEFAULT_CDP_PORTS = [9222, 9223, 9224, 9225, 9333];

function isFile(filePath) {
  try {
    return Boolean(filePath) && fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function commandExists(command) {
  const probe = process.platform === "win32" ? "where" : "command";
  const args = process.platform === "win32" ? [command] : ["-v", command];
  const result = spawnSync(probe, args, { stdio: "ignore", shell: process.platform !== "win32" });
  return result.status === 0;
}

function candidateChromePaths() {
  const candidates = [];
  if (process.env.CHROME_PATH) candidates.push(process.env.CHROME_PATH);

  if (process.platform === "win32") {
    for (const base of [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LocalAppData]) {
      if (base) candidates.push(path.join(base, "Google", "Chrome", "Application", "chrome.exe"));
    }
  } else if (process.platform === "darwin") {
    candidates.push(
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      path.join(os.homedir(), "Applications", "Google Chrome.app", "Contents", "MacOS", "Google Chrome"),
    );
  } else {
    for (const name of ["google-chrome", "google-chrome-stable", "google-chrome-beta", "google-chrome-unstable"]) {
      const result = spawnSync("which", [name], { encoding: "utf8" });
      if (result.status === 0 && result.stdout.trim()) candidates.push(result.stdout.trim());
    }
  }

  return [...new Set(candidates.map((candidate) => path.resolve(candidate)))];
}

function findChrome() {
  return candidateChromePaths().find(isFile) || null;
}

function defaultProfileDir() {
  const root = process.env.CODEX_HOME ? path.resolve(process.env.CODEX_HOME) : path.join(os.homedir(), ".codex");
  return path.join(root, "browser-control-profile");
}

function findFreePort(host = "127.0.0.1") {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, host, () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => resolve(port));
    });
    server.on("error", reject);
  });
}

function portIsOpen(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    socket.setTimeout(300);
    socket.on("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.on("timeout", () => {
      socket.destroy();
      resolve(false);
    });
    socket.on("error", () => resolve(false));
  });
}

function cdpVersion(port, timeoutMs = 1000) {
  return new Promise((resolve) => {
    const request = http.get({ host: "127.0.0.1", port, path: "/json/version", timeout: timeoutMs }, (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => {
        body += chunk;
      });
      response.on("end", () => {
        try {
          resolve(JSON.parse(body));
        } catch {
          resolve(null);
        }
      });
    });
    request.on("timeout", () => {
      request.destroy();
      resolve(null);
    });
    request.on("error", () => resolve(null));
  });
}

async function waitForCdp(port, timeoutSeconds) {
  const deadline = Date.now() + timeoutSeconds * 1000;
  while (Date.now() < deadline) {
    const version = await cdpVersion(port, 500);
    if (version) return version;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Chrome 未在 ${timeoutSeconds.toFixed(1)}s 内暴露 CDP：127.0.0.1:${port}`);
}

function printJson(value) {
  console.log(JSON.stringify(value, null, 2));
}

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const options = { command, port: 9222, timeout: 15, pretty: false, preferExisting: true };
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (arg === "--pretty") options.pretty = true;
    else if (arg === "--port") options.port = Number(rest[++i]);
    else if (arg === "--profile") options.profile = rest[++i];
    else if (arg === "--url") options.url = rest[++i];
    else if (arg === "--timeout") options.timeout = Number(rest[++i]);
    else if (arg === "--no-prefer-existing") options.preferExisting = false;
    else if (arg === "-h" || arg === "--help") options.help = true;
    else throw new Error(`未知参数：${arg}`);
  }
  return options;
}

function showHelp() {
  console.log(`用法：
  node browser_control.mjs doctor [--pretty]
  node browser_control.mjs discover [--port 9222]
  node browser_control.mjs launch [--port 9222] [--profile <dir>] [--url <url>] [--timeout 15] [--no-prefer-existing]

说明：
  doctor   检查 Chrome、Node.js 和 Playwright CLI 是否可用。
  discover 发现本机已有 Chrome CDP endpoint。
  launch   优先复用已有 CDP endpoint；没有可用实例时启动系统 Chrome。
`);
}

async function discover(options) {
  const ports = [...new Set([options.port, ...DEFAULT_CDP_PORTS].filter((port) => Number.isInteger(port) && port > 0))];
  const endpoints = [];
  for (const port of ports) {
    const version = await cdpVersion(port, 500);
    if (version) {
      endpoints.push({
        endpoint: `http://127.0.0.1:${port}`,
        port,
        cdp: version,
        attach_command: `playwright-cli attach --cdp=http://127.0.0.1:${port}`,
      });
    }
  }
  printJson({
    status: endpoints.length ? "found" : "not_found",
    endpoints,
  });
  return endpoints.length ? 0 : 4;
}

async function doctor() {
  const chromePath = findChrome();
  printJson({
    platform: `${process.platform} ${os.release()}`,
    node_version: process.version,
    chrome_path: chromePath,
    chrome_found: Boolean(chromePath),
    playwright_cli_available: commandExists("playwright-cli"),
    default_profile_dir: defaultProfileDir(),
  });
  if (!chromePath) {
    console.error("未找到 Google Chrome。请手动安装 Google Chrome，然后重新运行此命令。");
    return 2;
  }
  return 0;
}

async function launch(options) {
  const chromePath = findChrome();
  if (!chromePath) {
    console.error("未找到 Google Chrome。使用此 skill 前请先手动安装 Google Chrome。");
    return 2;
  }

  if (options.preferExisting) {
    const ports = options.port === 0 ? DEFAULT_CDP_PORTS : [...new Set([options.port, ...DEFAULT_CDP_PORTS])];
    for (const existingPort of ports) {
      const existing = await cdpVersion(existingPort, 500);
      if (existing) {
        printJson({
          status: "existing",
          endpoint: `http://127.0.0.1:${existingPort}`,
          port: existingPort,
          cdp: existing,
          attach_command: `playwright-cli attach --cdp=http://127.0.0.1:${existingPort}`,
          goto_command: options.url ? `playwright-cli goto ${JSON.stringify(options.url)}` : null,
        });
        return 0;
      }
    }
  }

  const port = options.port === 0 ? await findFreePort() : options.port;

  if (await portIsOpen(port)) {
    console.error(`端口 ${port} 已被占用，且不是 Chrome CDP endpoint。`);
    return 3;
  }

  const profile = path.resolve(options.profile || defaultProfileDir());
  fs.mkdirSync(profile, { recursive: true });

  const chromeArgs = [
    `--remote-debugging-port=${port}`,
    "--remote-debugging-address=127.0.0.1",
    `--user-data-dir=${profile}`,
    ...ANTIGRAVITY_ARGS,
  ];
  if (options.url) chromeArgs.push(options.url);

  const child = spawn(chromePath, chromeArgs, {
    detached: true,
    stdio: "ignore",
  });
  child.unref();

  const version = await waitForCdp(port, options.timeout);
  printJson({
    status: "launched",
    pid: child.pid,
    chrome_path: chromePath,
    profile,
    endpoint: `http://127.0.0.1:${port}`,
    port,
    cdp: version,
    attach_command: `playwright-cli attach --cdp=http://127.0.0.1:${port}`,
  });
  return 0;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.command === "-h" || options.command === "--help") {
    showHelp();
    return 0;
  }
  if (!options.command || options.help) {
    showHelp();
    return options.command ? 0 : 1;
  }
  if (options.command === "doctor") return doctor(options);
  if (options.command === "discover") return discover(options);
  if (options.command === "launch") return launch(options);
  throw new Error(`未知命令：${options.command}`);
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
