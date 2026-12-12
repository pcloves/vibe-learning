#!/usr/bin/env node
// 装好以后做的事。装完可以直接用，也可以单独运行：node setup.mjs
//   1. 确认能找到并登录了 DeepSeek Harness（dsh）
//   2. 确认模型凭证拿得到（DSH 桌面版存在 ~/.dsh/.credentials.yaml）
//   3. 在桌面放一个「Vibe Learning」的快捷方式（Windows）或 .command（Mac），点它等于 node serve.mjs
//   4. 打开首页
//   5. 打印几句用法
// 测试用的环境变量：VIBE_LEARNING_DESKTOP（快捷方式放哪）、VIBE_LEARNING_NO_OPEN（不打开）
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NAME = 'Vibe Learning';
const DATA = process.env.VIBE_LEARNING_HOME || process.env.VISUAL_LEARNING_HOME || path.join(os.homedir(), '.vibe-learning');
const PORT = Number(process.env.VIBE_LEARNING_PORT || process.env.VISUAL_LEARNING_PORT) || 4178;
const DESKTOP = process.env.VIBE_LEARNING_DESKTOP || path.join(os.homedir(), 'Desktop');
const WIN = process.platform === 'win32';
const notes = [];

// ---------- 1. 找 dsh ----------
function findDsh() {
  if (process.env.VIBE_LEARNING_DSH) return process.env.VIBE_LEARNING_DSH;
  const exe = WIN ? 'dsh.cmd' : 'dsh';
  const usable = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
  for (const d of (process.env.PATH ?? '').split(path.delimiter)) {
    const p = path.join(d, exe);
    if (usable(p)) return p;
  }
  if (process.env.DSH_INSTALL_DIR) {
    const root = process.env.DSH_INSTALL_DIR.split(/app[.]asar|node_modules/)[0];
    const guess = path.join(root, 'runtime', 'cli', 'bin', exe);
    if (usable(guess)) return guess;
  }
  return '';
}
const dsh = findDsh();
if (!dsh) {
  console.error('找不到 DeepSeek Harness（dsh 命令）。先装好 DSH 并登录，再运行一次。');
  process.exit(1);
}
console.log('  找到 DSH：' + dsh);

// ---------- 2. 模型凭证 ----------
const dshHome = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
const credFile = path.join(dshHome, '.credentials.yaml');
if (!fs.existsSync(credFile)) {
  notes.push('没找到 DSH 的凭证文件（' + credFile + '）。先在 DSH 里登录一次，再运行一次 setup。');
} else {
  let n = 0;
  try {
    const text = fs.readFileSync(credFile, 'utf8');
    const m = /refs:\s*\n((?:[ \t]+[^\n]*\n?)+)/.exec(text);
    if (m) n = (m[1].match(/^[ \t]+[A-Za-z0-9_.-]+\s*:/gm) ?? []).length;
  } catch { /* 读不了就交给下面 */ }
  if (!n) notes.push('凭证文件里没读到可用的 key。先在 DSH 的模型设置里配一次模型，再运行一次 setup。');
  else console.log('  读到 ' + n + ' 条模型凭证');
}

// ---------- 3. 桌面快捷方式 ----------
fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(DESKTOP, { recursive: true });
try {
  if (WIN) {
    // Windows：一个 .cmd，双击就启动服务并打开浏览器
    const cmd = path.join(DESKTOP, NAME + '.cmd');
    const body = [
      '@echo off',
      'chcp 65001 >nul',
      'title ' + NAME,
      '"' + process.execPath + '" "' + path.join(HERE, 'serve.mjs') + '" %*',
      'if errorlevel 1 pause',
      '',
    ].join('\r\n');
    fs.writeFileSync(cmd, body, 'utf8');
    console.log('  桌面上放了快捷方式：' + cmd);
  } else {
    // Mac / Linux：一个双击可运行的 .command
    const sh = path.join(DESKTOP, NAME + '.command');
    const body = '#!/bin/bash\n"' + process.execPath + '" "' + path.join(HERE, 'serve.mjs') + '" "$@"\n';
    fs.writeFileSync(sh, body);
    fs.chmodSync(sh, 0o755);
    console.log('  桌面上放了快捷方式：' + sh);
  }
} catch (e) {
  notes.push('桌面快捷方式没放上（' + e.message + '）。可以直接运行：node "' + path.join(HERE, 'serve.mjs') + '"');
}

// ---------- 4. 打开首页 ----------
let up = false;
if (!process.env.VIBE_LEARNING_NO_OPEN) {
  try {
    execFileSync(process.execPath, [path.join(HERE, 'serve.mjs')], { stdio: 'ignore', timeout: 60000 });
    for (let i = 0; i < 60 && !up; i++) {
      await new Promise((r) => setTimeout(r, 250));
      try { up = (await (await fetch('http://127.0.0.1:' + PORT + '/__vl', { signal: AbortSignal.timeout(500) })).json()).app === 'vibe-learning'; } catch { /* 还没起来 */ }
    }
  } catch { /* 下面说 */ }
  if (!up) notes.push('首页没能自动打开。点一下桌面上的「' + NAME + '」试试；还不行，看日志 ' + path.join(DATA, 'server.log'));
}

// ---------- 5. 用法 ----------
console.log(`
✓ Vibe Learning 装好了。${up ? '浏览器里已经打开了首页。' : ''}

以后怎么打开
  · 双击桌面上的「${NAME}」

怎么用
  1. 在首页写一句想学的东西，按回车。AI 一边讲一边画图；有先后的事，图会分几页，点「下一步」往下翻。
  2. 哪一段没看懂，用鼠标选中它，点「问 AI」，问答会挂在旁边。
  3. 想看看自己懂没懂：鼠标移到回答上，点右上角的复述图标，用自己的话讲一遍。

要知道的
  · 用的是你自己 DSH 的模型和额度，每个回答比平时聊天花得多。
  · 学习记录只存在这台电脑上（${DATA.replace(os.homedir(), '~')}）。
  · AI 默认只读得到每个学习项目自己的文件夹。想让它读你电脑上别的文件，在数据目录的 settings.json 里写 {"readAnywhere": true}
  · 换模型：在这个 settings.json 里写 {"provider": "…", "model": "…"}，不写就用你在 DSH 里选的那个。
${notes.length ? '\n还要注意\n' + notes.map((n) => '  · ' + n).join('\n') + '\n' : ''}`);
