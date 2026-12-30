'use strict';
/* GitHub 客户端 · Windows 桌面版主进程（Electron）
 * 组成：加速核心（复用同项目自有 MIT 核心模块）+ GitHub 浏览（webview）+ 页面中文化注入
 *      + 下载管理器 + 本地控制 API（供通用 harness 插件调用）+ 托盘 */
const { app, BrowserWindow, ipcMain, session, shell, Menu, Tray, nativeImage, clipboard, dialog, webContents, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const net = require('net');
const os = require('os');
const { spawn } = require('child_process');

const APP_ROOT = app.isPackaged ? path.dirname(process.execPath) : path.resolve(__dirname, '..');
process.env.ACCEL_ROOT = APP_ROOT;
const RUNTIME = path.join(APP_ROOT, 'runtime');
const LOG_DIR = path.join(RUNTIME, 'logs');
const PREFS_FILE = path.join(RUNTIME, 'prefs.json');
try { fs.mkdirSync(LOG_DIR, { recursive: true }); } catch (_) {}
try { fs.mkdirSync(path.join(RUNTIME, 'electron'), { recursive: true }); } catch (_) {}
app.setPath('userData', path.join(RUNTIME, 'electron'));
if (!app.isPackaged) app.setAppUserModelId('com.aiphile.githubclient');

const CFG = require('./core/config');
const sys = require('./core/sysproxy');
const server = require('./core/server');
const PKG = require('../package.json');
const CLIENT_VERSION = PKG.version || '3.0.0';
const CONTROL_PORT = 17892;
const NO_ACCEL = process.argv.includes('--no-accel');
const AUTO_EXIT_ARG = process.argv.find((a) => a.startsWith('--auto-exit='));
const AUTO_EXIT_MS = AUTO_EXIT_ARG ? Math.max(500, parseInt(AUTO_EXIT_ARG.split('=')[1], 10) || 0) : 0;
const DEFAULT_URL = 'https://github.com/';

function logLine(...args) {
  const line = `[${new Date().toISOString()}] ${args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')}`;
  try { fs.appendFileSync(path.join(LOG_DIR, 'client.log'), line + '\n'); } catch (_) {}
  console.log(line);
}

// ---------------- 偏好设置 ----------------
let prefs = { language: 'zh', translateEnabled: true, maxConcurrentDownloads: 3 };
try {
  if (fs.existsSync(PREFS_FILE)) Object.assign(prefs, JSON.parse(fs.readFileSync(PREFS_FILE, 'utf8')));
} catch (e) { logLine('读取偏好失败，使用默认值', e.message); }
if (!['zh', 'en'].includes(prefs.language)) prefs.language = 'zh';
function savePrefs() {
  try { fs.writeFileSync(PREFS_FILE, JSON.stringify(prefs, null, 2), 'utf8'); } catch (e) { logLine('保存偏好失败', e.message); }
}

// ---------------- 窗口 / 托盘 ----------------
let win = null;
let tray = null;
let rendererReady = false;
let rendererLang = prefs.language;
let translateEnabled = prefs.translateEnabled !== false;
let coreStarted = false;
let coreError = null;
let coreInitialized = false;
let isQuitting = false;
let controlServer = null;
let controlState = { ok: false, port: CONTROL_PORT, error: null };

const UI_DIR = path.join(__dirname, 'ui');
const PRELOAD = path.join(__dirname, 'preload.js');
const ICON_PATH = path.join(__dirname, 'web', 'icon.png');

const TRAY_TEXT = {
  zh: { show: '显示主窗口', status: '加速状态', on: '已加速', off: '未加速', restore: '还原网络（恢复直连）', quit: '退出 GitHub 客户端', tooltip: 'GitHub 客户端（内置加速器）' },
  en: { show: 'Show window', status: 'Acceleration status', on: 'Accelerating', off: 'Not accelerating', restore: 'Restore network (direct)', quit: 'Quit GitHub Client', tooltip: 'GitHub Client (built-in accelerator)' },
};

function tr(key) { return (TRAY_TEXT[prefs.language] || TRAY_TEXT.zh)[key]; }

function sendToRenderer(channel, payload) {
  if (win && !win.isDestroyed() && rendererReady) { try { win.webContents.send(channel, payload); } catch (_) {} }
}

function createWindow() {
  let w = 1400, h = 880;
  try {
    const wa = screen.getPrimaryDisplay().workAreaSize;
    w = Math.max(980, Math.min(1400, wa.width - 40));
    h = Math.max(640, Math.min(880, wa.height - 40));
  } catch (_) {}
  win = new BrowserWindow({
    width: w, height: h, minWidth: Math.min(980, w), minHeight: Math.min(640, h),
    center: true,
    title: 'GitHub 客户端',
    backgroundColor: '#0d1117',
    icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
    show: false,
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      sandbox: false,
      spellcheck: false,
      // 渲染层只负责界面和 webview，不暴露 Node
    },
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(UI_DIR, 'index.html'));
  win.webContents.on('console-message', (e, level, message, line, sourceId) => {
    const msg = e && e.message ? e.message : message;
    const lvl = e && e.level != null ? e.level : level;
    const src = e && e.sourceId ? e.sourceId : (sourceId || '');
    const ln = e && e.lineNumber != null ? e.lineNumber : (line || '');
    logLine('[renderer]', String(lvl), msg, src ? `${src}:${ln}` : '');
  });
  win.webContents.on('did-fail-load', (_e, code, desc, url, isMainFrame) => {
    if (isMainFrame !== false) logLine('主界面加载失败', code, desc, url);
  });
  win.webContents.on('render-process-gone', (_e, details) => logLine('界面进程异常退出', JSON.stringify(details || {})));
  // ready-to-show 有时要等首帧合成很久；界面 DOM 就绪（dom-ready）就可以先显示，背景色与界面一致不会闪白
  let revealed = false;
  const reveal = () => {
    if (revealed || !win || win.isDestroyed()) return;
    revealed = true;
    if (process.argv.includes('--hidden')) return; // 开机自启静默到托盘，不弹窗
    win.show();
    logLine('主窗口已显示');
  };
  win.once('ready-to-show', reveal);
  win.webContents.once('dom-ready', reveal);
  win.webContents.once('did-finish-load', async () => {
    rendererReady = true;
    sendToRenderer('client:language-changed', prefs.language);
    if (coreInitialized) {
      try { sendToRenderer('client:core-ready', await buildCoreReadyPayload()); } catch (e) { logLine('重发 core-ready 失败', e.message); }
    }
  });
  win.webContents.on('did-attach-webview', (_e, contents) => attachWebview(contents));
  win.webContents.on('before-input-event', (event, input) => handleShortcut(event, input, 'ui'));
  win.on('close', (e) => {
    if (!isQuitting) { e.preventDefault(); hideToTray(); }
  });
  win.on('closed', () => { win = null; rendererReady = false; });
}

function attachWebview(contents) {
  logLine('webview 已挂载，绑定导航策略与下载（分区 persist:github）');
  contents.setWindowOpenHandler(({ url }) => {
    if (isAllowedUrl(url)) {
      try { contents.loadURL(url); } catch (_) {}
    } else if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });
  contents.on('will-navigate', (e, url) => {
    if (!isAllowedUrl(url)) {
      e.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url).catch(() => {});
    }
  });
  contents.on('before-input-event', (event, input) => handleShortcut(event, input, 'webview'));
  contents.on('context-menu', (_e, params) => {
    if (!win || win.isDestroyed()) return;
    const items = [];
    const en = prefs.language === 'en';
    if (params.linkURL && isAllowedUrl(params.linkURL)) items.push({ label: en ? 'Open link' : '打开链接', click: () => contents.loadURL(params.linkURL) });
    if (params.linkURL) items.push({ label: en ? 'Copy link address' : '复制链接地址', click: () => clipboard.writeText(params.linkURL) });
    if (params.selectionText) items.push({ label: en ? 'Copy' : '复制', click: () => clipboard.writeText(params.selectionText) });
    if (params.isEditable) items.push({ label: en ? 'Paste' : '粘贴', click: () => contents.paste() });
    items.push({ type: 'separator' });
    items.push({ label: en ? 'Back' : '后退', enabled: contents.navigationHistory ? contents.navigationHistory.canGoBack() : contents.canGoBack(), click: () => goBackSafe(contents) });
    items.push({ label: en ? 'Forward' : '前进', enabled: contents.navigationHistory ? contents.navigationHistory.canGoForward() : contents.canGoForward(), click: () => goForwardSafe(contents) });
    items.push({ label: en ? 'Reload' : '刷新', click: () => contents.reload() });
    Menu.buildFromTemplate(items).popup({ window: win });
  });
}

function goBackSafe(c) { try { if (c.navigationHistory && c.navigationHistory.canGoBack()) c.navigationHistory.goBack(); else if (c.canGoBack && c.canGoBack()) c.goBack(); } catch (_) {} }
function goForwardSafe(c) { try { if (c.navigationHistory && c.navigationHistory.canGoForward()) c.navigationHistory.goForward(); else if (c.canGoForward && c.canGoForward()) c.goForward(); } catch (_) {} }

function handleShortcut(event, input, source) {
  if (input.type !== 'keyDown') return;
  const ctrl = input.control || input.meta;
  const key = (input.key || '').toLowerCase();
  let action = null;
  if (ctrl && key === 'l') action = 'focus-address';
  else if (ctrl && key === 'r') action = 'reload';
  else if (key === 'f5') action = 'reload';
  else if (input.alt && key === 'arrowleft') action = 'back';
  else if (input.alt && key === 'arrowright') action = 'forward';
  else if (ctrl && (key === '=' || key === '+')) action = 'zoom-in';
  else if (ctrl && key === '-') action = 'zoom-out';
  else if (ctrl && key === '0') action = 'zoom-reset';
  else if (ctrl && key === 'd') action = 'toggle-downloads';
  else if (ctrl && key === 't') action = 'toggle-translate';
  else if (ctrl && key === 'f') action = 'find';
  if (!action) return;
  event.preventDefault();
  sendToRenderer('client:shortcut', { action, source });
}

function hideToTray() {
  if (win && !win.isDestroyed()) win.hide();
}
function showWindow() { ensureWindow(); if (win) { win.show(); win.focus(); } }
function ensureWindow() {
  if (win && !win.isDestroyed()) return;
  rendererReady = false;
  createWindow();
}

function createTray() {
  try {
    if (tray) { tray.destroy(); tray = null; }
    let img = nativeImage.createFromPath(ICON_PATH);
    if (img.isEmpty()) img = nativeImage.createEmpty();
    else img = img.resize({ width: 16, height: 16 });
    tray = new Tray(img);
    tray.setToolTip(tr('tooltip'));
    tray.on('click', showWindow);
    tray.on('double-click', showWindow);
    refreshTrayMenu();
  } catch (e) { logLine('托盘创建失败（不致命）', e.message); }
}

let trayAccel = false;
function refreshTrayMenu() {
  if (!tray) return;
  const t = TRAY_TEXT[prefs.language] || TRAY_TEXT.zh;
  tray.setToolTip(t.tooltip);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: t.show, click: showWindow },
    { label: `${t.status}：${trayAccel ? t.on : t.off}`, enabled: false },
    { type: 'separator' },
    { label: t.restore, click: () => { accelOff().then(() => refreshTrayMenu()).catch(() => {}); } },
    { type: 'separator' },
    { label: t.quit, click: () => app.quit() },
  ]));
}

// ---------------- URL 策略 ----------------
function isAllowedUrl(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const h = u.hostname.toLowerCase();
    return h === 'github.com' || h.endsWith('.github.com') || h === 'githubusercontent.com' || h.endsWith('.githubusercontent.com')
      || h === 'githubassets.com' || h.endsWith('.githubassets.com') || h === 'github.githubassets.com';
  } catch (_) { return false; }
}
function isDownloadableUrl(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    return h === 'github.com' || h.endsWith('.github.com') || h.endsWith('.githubusercontent.com');
  } catch (_) { return false; }
}
function normalizeInput(input) {
  let s = String(input || '').trim();
  if (!s) return DEFAULT_URL;
  if (/^https?:\/\//i.test(s)) return isAllowedUrl(s) ? s : `https://github.com/search?q=${encodeURIComponent(s)}&type=repositories`;
  if (/^github\.com(\/|$)/i.test(s)) { const u = 'https://' + s; return isAllowedUrl(u) ? u : DEFAULT_URL; }
  if (/^[\w.-]+\.[a-z]{2,}([/:?#].*)?$/i.test(s) && !/\s/.test(s)) {
    const u = 'https://' + s;
    return isAllowedUrl(u) ? u : `https://github.com/search?q=${encodeURIComponent(s)}&type=repositories`;
  }
  if (/^[\w.-]+\/[\w.-]+(?:[/#?].*)?$/.test(s) && !/\s/.test(s)) {
    const tail = s.startsWith('/') ? s : '/' + s;
    return 'https://github.com' + tail;
  }
  return `https://github.com/search?q=${encodeURIComponent(s)}&type=repositories`;
}
let currentClientUrl = '';
function navigateClient(raw) {
  const u = normalizeInput(raw);
  ensureWindow();
  currentClientUrl = u;
  if (win) { win.show(); win.focus(); }
  sendToRenderer('client:navigate', u);
  return u;
}

// ---------------- 代理会话 / 下载管理 ----------------
const WEB_PARTITION = 'persist:github';
let webSession = null;
let downloadSeq = 0;
const downloads = new Map();
let dlNotifyTimer = null;

function initWebSession() {
  webSession = session.fromPartition(WEB_PARTITION);
  const allowPermission = (perm) => ['clipboard-sanitized-write', 'clipboard-write', 'fullscreen'].includes(perm);
  webSession.setPermissionRequestHandler((_wc, permission, cb) => cb(allowPermission(permission)));
  webSession.setPermissionCheckHandler((_wc, permission) => allowPermission(permission));
  webSession.on('will-download', (_event, item, _wc) => {
    let name = 'download';
    try { name = item.getFilename() || 'download'; } catch (_) {}
    name = name.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/^\.+/, '_').slice(0, 180) || 'github-download';
    const downloadsDir = app.getPath('downloads');
    let savePath;
    try { savePath = uniquePath(downloadsDir, name); } catch (_) { savePath = path.join(downloadsDir, `${Date.now()}-${name}`); }
    try { item.setSavePath(savePath); } catch (_) {}
    const id = 'dl' + (++downloadSeq);
    const rec = {
      id, filename: path.basename(savePath), url: '', savePath,
      totalBytes: 0, receivedBytes: 0, state: 'progressing', paused: false,
      startedAt: Date.now(), speed: 0, _item: item, _lastBytes: 0, _lastTick: Date.now(),
    };
    try { rec.url = item.getURL(); } catch (_) {}
    try { rec.totalBytes = item.getTotalBytes(); } catch (_) {}
    downloads.set(id, rec);
    logLine('开始下载', id, rec.filename, '->', savePath);
    notifyDownloads();
    item.on('updated', () => {
      try {
        rec.totalBytes = item.getTotalBytes();
        rec.receivedBytes = item.getReceivedBytes();
        const paused = item.isPaused();
        const interrupted = item.getState && item.getState() === 'interrupted';
        rec.paused = !!paused;
        if (interrupted) rec.state = 'interrupted';
        else if (paused) rec.state = 'paused';
        else rec.state = 'progressing';
        updateSpeed(rec);
      } catch (_) {}
      scheduleDlNotify();
    });
    item.once('done', (_e, state) => {
      try { rec.receivedBytes = item.getReceivedBytes(); rec.totalBytes = item.getTotalBytes(); } catch (_) {}
      rec.state = state === 'completed' ? 'completed' : (state === 'cancelled' ? 'cancelled' : 'interrupted');
      rec.speed = 0; rec.paused = false; rec._item = null;
      logLine('下载结束', id, state, rec.receivedBytes + '/' + rec.totalBytes);
      notifyDownloads();
    });
  });
}

function uniquePath(dir, name) {
  try { fs.mkdirSync(dir, { recursive: true }); } catch (_) {}
  const ext = path.extname(name);
  const base = path.basename(name, ext);
  let p = path.join(dir, name);
  let n = 1;
  while (fs.existsSync(p)) { p = path.join(dir, `${base} (${n})${ext}`); n++; }
  return p;
}
function updateSpeed(rec) {
  const now = Date.now();
  const dt = (now - rec._lastTick) / 1000;
  if (dt >= 0.45) {
    const raw = Math.max(0, (rec.receivedBytes - rec._lastBytes) / dt);
    rec.speed = rec.speed ? rec.speed * 0.55 + raw * 0.45 : raw;
    rec._lastBytes = rec.receivedBytes; rec._lastTick = now;
  }
}
function serializeDownload(rec) {
  return {
    id: rec.id, filename: rec.filename, url: rec.url, savePath: rec.savePath,
    totalBytes: rec.totalBytes, receivedBytes: rec.receivedBytes, state: rec.state, paused: rec.paused,
    startedAt: rec.startedAt, speed: Math.round(rec.speed || 0),
  };
}
function listDownloads() { return [...downloads.values()].map(serializeDownload).sort((a, b) => b.startedAt - a.startedAt); }
function notifyDownloads() {
  if (dlNotifyTimer) { clearTimeout(dlNotifyTimer); dlNotifyTimer = null; }
  sendToRenderer('client:downloads-changed', listDownloads());
  refreshTrayMenu();
}
function scheduleDlNotify() {
  if (dlNotifyTimer) return;
  dlNotifyTimer = setTimeout(() => { dlNotifyTimer = null; sendToRenderer('client:downloads-changed', listDownloads()); }, 250);
}
async function downloadAction(id, action, payload) {
  // 全局动作不需要具体下载 id
  if (action === 'clearFinished') {
    for (const [k, r] of [...downloads.entries()]) {
      if (r.state === 'completed' || r.state === 'cancelled' || r.state === 'interrupted') downloads.delete(k);
    }
    notifyDownloads();
    return { ok: true, downloads: listDownloads() };
  }
  if (action === 'open-dir') {
    await shell.openPath(app.getPath('downloads')).catch(() => {});
    return { ok: true, downloads: listDownloads() };
  }
  if (action === 'clear-all') {
    for (const [k, r] of [...downloads.entries()]) { if (r._item) { try { r._item.cancel(); } catch (_) {} } downloads.delete(k); }
    notifyDownloads();
    return { ok: true, downloads: listDownloads() };
  }
  const rec = downloads.get(id);
  if (!rec) return { ok: false, error: 'NOT_FOUND' };
  const item = rec._item;
  try {
    switch (action) {
      case 'pause':
        if (item && rec.state === 'progressing') { item.pause(); rec.paused = true; rec.state = 'paused'; }
        break;
      case 'resume':
        if (item && rec.paused) { item.resume(); rec.paused = false; rec.state = 'progressing'; }
        else if (rec.state === 'interrupted' || rec.state === 'cancelled' || rec.state === 'failed') {
          // 中断后 Electron 不一定会触发 done：先取消残留 item，再用原地址重新发起
          if (item) { try { item.cancel(); } catch (_) {} }
          const url = rec.url; downloads.delete(id);
          await triggerDownload(url);
          notifyDownloads();
        }
        break;
      case 'cancel':
        if (item) { item.cancel(); rec.state = 'cancelled'; }
        else if (rec.state !== 'completed') rec.state = 'cancelled';
        notifyDownloads();
        break;
      case 'retry':
        if (rec.state === 'completed' || rec.state === 'progressing' || rec.state === 'paused') return { ok: false, error: 'NOT_RETRYABLE' };
        if (!rec.url) return { ok: false, error: 'NO_URL' };
        if (item) { try { item.cancel(); } catch (_) {} }
        downloads.delete(id);
        await triggerDownload(rec.url);
        notifyDownloads();
        break;
      case 'open':
        if (rec.state !== 'completed') return { ok: false, error: 'NOT_COMPLETED' };
        { const err = await shell.openPath(rec.savePath); if (err) return { ok: false, error: err }; }
        break;
      case 'reveal':
        shell.showItemInFolder(rec.savePath);
        break;
      case 'remove':
        if (item) { try { item.cancel(); } catch (_) {} }
        downloads.delete(id);
        notifyDownloads();
        break;
      case 'clearFinished':
        for (const [k, r] of [...downloads.entries()]) {
          if (r.state === 'completed' || r.state === 'cancelled' || r.state === 'interrupted') downloads.delete(k);
        }
        notifyDownloads();
        break;
      case 'open-dir':
        await shell.openPath(app.getPath('downloads'));
        break;
      case 'clear-all':
        for (const [k, r] of [...downloads.entries()]) { if (r._item) { try { r._item.cancel(); } catch (_) {} } downloads.delete(k); }
        notifyDownloads();
        break;
      default: return { ok: false, error: 'UNKNOWN_ACTION' };
    }
  } catch (e) { return { ok: false, error: e.message }; }
  if (action !== 'pause' && action !== 'resume') notifyDownloads();
  else sendToRenderer('client:downloads-changed', listDownloads());
  return { ok: true, downloads: listDownloads() };
}
async function triggerDownload(url) {
  if (!isDownloadableUrl(url)) throw new Error('URL_NOT_ALLOWED');
  if (!webSession) throw new Error('NO_SESSION');
  webSession.downloadURL(url);
  return true;
}

async function applyWebviewProxy(on) {
  if (!webSession) return;
  try {
    if (on) await webSession.setProxy({ proxyRules: `http://${CFG.PROXY_HOST}:${CFG.PROXY_PORT}`, proxyBypassRules: 'localhost,127.0.0.1,::1' });
    else await webSession.setProxy({ mode: 'direct' });
  } catch (e) { logLine('设置 webview 代理失败', e.message); }
}

// ---------------- 加速核心封装 ----------------
async function getAccelStatus() {
  try {
    const s = await server.buildStatus();
    const self = `${CFG.PROXY_HOST}:${CFG.PROXY_PORT}`;
    const t = s.test || {};
    const r = t.result || null;
    const acc = r && r.academic ? { ok: !!r.academic.ok, ms: r.academic.ms || 0, stage: r.academic.stage || '' } : null;
    return {
      ok: true,
      pending: !!s.pending,
      accelerating: !!(s.system && s.system.enable && String(s.system.server || '').toLowerCase().includes(self) && s.proxy && s.proxy.running),
      proxy: s.proxy || { running: false, host: CFG.PROXY_HOST, port: CFG.PROXY_PORT, uptime: 0 },
      system: s.system || { enable: false, server: '' },
      git: s.git || { host: '', port: '' },
      stats: s.stats || { total: 0, active: 0, accelerated: 0, passthrough: 0, failed: 0, bytesUp: 0, bytesDown: 0 },
      test: { running: !!t.running, at: t.at || null, result: r ? { ok: !!r.ok, ms: r.ms || 0, stage: r.stage || '', error: r.error || null, academic: acc } : null },
      nodes: s.resolver && s.resolver.servers
        ? Object.entries(s.resolver.servers).map(([host, v]) => ({ host, ...(v || {}) }))
        : [],
      resolver: s.resolver ? { queries: s.resolver.queries || 0, hits: s.resolver.hits || 0, misses: s.resolver.misses || 0 } : null,
      coreStarted: coreStarted,
      coreError: coreError,
      noAccel: NO_ACCEL,
    };
  } catch (e) {
    return { ok: false, accelerating: false, error: e.message, coreStarted, coreError };
  }
}

async function accelOn() {
  if (!coreStarted) return { ok: false, error: coreError || 'CORE_NOT_STARTED' };
  try {
    // 一次并行完成：读取原代理 → 保存备份 → 写系统代理与 Git 代理（比逐个 refresh 再逐个开启快很多）
    const r = await sys.enableBoth(CFG.PROXY_HOST, CFG.PROXY_PORT);
    if (r && r.aborted) throw new Error('ABORTED');
    if (r && r.gitError) logLine('Git 代理设置失败', r.gitError);
    await applyWebviewProxy(true);
    server.runSelfTest('manual').catch(() => {});
    const st = await getAccelStatus();
    trayAccel = !!st.accelerating; refreshTrayMenu();
    return st;
  } catch (e) { logLine('开启加速失败', e.message); return { ok: false, error: e.message, ...(await getAccelStatus()) }; }
}
async function accelOff() {
  try {
    try { await server.restoreNetworkNow({ fast: true }); } catch (e) { logLine('restoreNetworkNow 异常', e.message); }
    await applyWebviewProxy(false);
    const st = await getAccelStatus();
    trayAccel = !!st.accelerating; refreshTrayMenu();
    return st;
  } catch (e) { logLine('还原网络失败', e.message); return { ok: false, error: e.message, ...(await getAccelStatus()) }; }
}
async function accelToggle() {
  const st = await getAccelStatus();
  return st.accelerating ? accelOff() : accelOn();
}
async function buildCoreReadyPayload() {
  return {
    ok: true, coreStarted, coreError, accel: await getAccelStatus(),
    language: prefs.language, translateEnabled, control: controlState,
    version: CLIENT_VERSION, noAccel: NO_ACCEL,
  };
}

// ---------------- 本地控制 API（harness 插件桥） ----------------
function startControlApi() {
  controlServer = http.createServer(async (req, res) => {
    const json = (status, body) => {
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, X-GitHub-Client',
        'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      });
      res.end(JSON.stringify(body));
    };
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, X-GitHub-Client', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' }); res.end(); return; }
    // 防浏览器跨站请求：带 Origin 的请求必须来自 127.0.0.1 本地控制台
    const origin = req.headers.origin;
    if (origin && !/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(origin)) return json(403, { ok: false, error: 'FORBIDDEN_ORIGIN' });
    let bodyBuf = '';
    req.on('data', (c) => { bodyBuf += c; if (bodyBuf.length > 1024 * 1024) req.destroy(); });
    req.on('end', async () => {
      let body = {};
      if (bodyBuf) { try { body = JSON.parse(bodyBuf); } catch (_) { return json(400, { ok: false, error: 'BAD_JSON' }); } }
      try {
        const u = new URL(req.url, `http://127.0.0.1:${CONTROL_PORT}`);
        const p = u.pathname;
        const m = req.method;
        if (m === 'GET' && p === '/api/health') return json(200, { ok: true, name: 'github-client', version: CLIENT_VERSION, pid: process.pid });
        if (m === 'GET' && p === '/api/info') {
          return json(200, {
            ok: true, name: 'github-client', version: CLIENT_VERSION, language: prefs.language, translateEnabled,
            features: ['browse', 'translate', 'downloads', 'accelerator'],
            proxy: { host: CFG.PROXY_HOST, port: CFG.PROXY_PORT }, controlPort: CONTROL_PORT,
          });
        }
        if (m === 'GET' && p === '/api/status') {
          const accel = await getAccelStatus();
          return json(200, {
            ok: true, accelerating: !!accel.accelerating, accel,
            language: prefs.language, translateEnabled, url: currentClientUrl,
            downloads: listDownloads(),
            downloadsActive: listDownloads().filter((d) => ['progressing', 'paused', 'interrupted'].includes(d.state)).length,
            paths: { downloads: app.getPath('downloads'), runtime: RUNTIME },
          });
        }
        if (m === 'POST' && (p === '/api/accelerate' || p === '/api/accelerate/on')) {
          const st = body.enabled === false ? await accelOff() : await accelOn();
          return json(200, { ok: st.ok !== false, accelerating: !!st.accelerating, accel: st });
        }
        if (m === 'POST' && p === '/api/accelerate/off') { const st = await accelOff(); return json(200, { ok: st.ok !== false, accelerating: !!st.accelerating, accel: st }); }
        if (m === 'POST' && p === '/api/restore') { const st = await accelOff(); return json(200, { ok: st.ok !== false, accelerating: !!st.accelerating, accel: st }); }
        if (m === 'POST' && p === '/api/toggle') { const st = await accelToggle(); return json(200, { ok: st.ok !== false, accelerating: !!st.accelerating, accel: st }); }
        if (m === 'POST' && p === '/api/navigate') {
          if (!body.url) return json(400, { ok: false, error: 'MISSING_URL' });
          const target = normalizeInput(body.url);
          navigateClient(target);
          return json(200, { ok: true, url: target });
        }
        if (m === 'POST' && p === '/api/open') {
          const target = body.url ? normalizeInput(body.url) : DEFAULT_URL;
          navigateClient(target);
          return json(200, { ok: true, url: target });
        }
        if (m === 'GET' && p === '/api/downloads') return json(200, { ok: true, downloads: listDownloads() });
        if (m === 'POST' && p === '/api/downloads/action') {
          if (!body.action) return json(400, { ok: false, error: 'MISSING_ACTION' });
          const result = await downloadAction(body.id || '', body.action, body);
          return json(result.ok ? 200 : 400, result);
        }
        if (m === 'POST' && p === '/api/download') {
          if (!body.url) return json(400, { ok: false, error: 'MISSING_URL' });
          try { await triggerDownload(body.url); return json(200, { ok: true, started: true }); }
          catch (e) { return json(400, { ok: false, error: e.message }); }
        }
        if (m === 'POST' && p === '/api/prefs') {
          if (body.language && ['zh', 'en'].includes(body.language)) setLanguage(body.language, body.keepTranslate !== true);
          if (typeof body.translateEnabled === 'boolean') setTranslateEnabled(body.translateEnabled, false);
          return json(200, { ok: true, language: prefs.language, translateEnabled });
        }
        if (m === 'POST' && p === '/api/translate') {
          if (typeof body.enabled !== 'boolean') return json(400, { ok: false, error: 'MISSING_ENABLED' });
          setTranslateEnabled(body.enabled, false);
          return json(200, { ok: true, translateEnabled });
        }
        if (m === 'POST' && p === '/api/secure-clear' && body.action === 'cache') {
          if (webSession) await webSession.clearCache();
          return json(200, { ok: true });
        }
        if (m === 'POST' && p === '/api/quit') {
          setTimeout(() => { try { app.quit(); } catch (_) {} }, 120);
          return json(200, { ok: true, quitting: true });
        }
        return json(404, { ok: false, error: 'NOT_FOUND' });
      } catch (e) {
        logLine('控制 API 出错', e.message);
        return json(500, { ok: false, error: e.message });
      }
    });
  });
  controlServer.on('error', (e) => {
    controlState = { ok: false, port: CONTROL_PORT, error: e.code === 'EADDRINUSE' ? 'PORT_IN_USE' : e.message };
    logLine('控制 API 监听失败', e.message);
  });
  controlServer.listen(CONTROL_PORT, '127.0.0.1', () => {
    controlState = { ok: true, port: CONTROL_PORT, error: null };
    logLine('控制 API 已就绪 http://127.0.0.1:' + CONTROL_PORT);
  });
}

// ---------------- 语言 / 翻译 ----------------
function setLanguage(lang, resetTranslate = true) {
  if (!['zh', 'en'].includes(lang)) return;
  prefs.language = lang;
  if (resetTranslate) {
    prefs.translateEnabled = lang === 'zh';
    translateEnabled = prefs.translateEnabled;
    sendToRenderer('client:set-translate', translateEnabled);
  }
  savePrefs();
  sendToRenderer('client:language-changed', lang);
  refreshTrayMenu();
  if (win && !win.isDestroyed()) win.setTitle(lang === 'en' ? 'GitHub Client' : 'GitHub 客户端');
}
function setTranslateEnabled(on, save = true) {
  translateEnabled = !!on;
  prefs.translateEnabled = translateEnabled;
  if (save) savePrefs();
  sendToRenderer('client:set-translate', translateEnabled);
}

// ---------------- IPC ----------------
function setupIpc() {
  ipcMain.handle('client:get-bootstrap', async () => ({
    ok: true, version: CLIENT_VERSION, packaged: app.isPackaged, platform: process.platform, arch: process.arch,
    language: prefs.language, translateEnabled,
    defaultUrl: DEFAULT_URL,
    proxy: { host: CFG.PROXY_HOST, port: CFG.PROXY_PORT },
    control: controlState,
    paths: { downloads: app.getPath('downloads'), runtime: RUNTIME, logs: LOG_DIR },
    core: { started: coreStarted, error: coreError, noAccel: NO_ACCEL },
    autostart: getAutostart(),
  }));
  ipcMain.handle('client:accel-status', async () => ({ ok: true, accel: await getAccelStatus() }));
  ipcMain.handle('client:accel-on', async () => await accelOn());
  ipcMain.handle('client:accel-off', async () => await accelOff());
  ipcMain.handle('client:accel-toggle', async () => await accelToggle());
  ipcMain.handle('client:accel-selftest', async () => {
    if (!coreStarted) return { ok: false, error: 'CORE_NOT_STARTED' };
    const r = await server.runSelfTest('manual');
    setTimeout(async () => { sendToRenderer('client:accel-status', await getAccelStatus()); }, 200);
    return { ok: true, result: r, accel: await getAccelStatus() };
  });
  ipcMain.handle('client:downloads-list', async () => listDownloads());
  ipcMain.handle('client:downloads-action', async (_e, payload) => await downloadAction(payload.id, payload.action, payload));
  ipcMain.handle('client:download-url', async (_e, url) => {
    try { await triggerDownload(url); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; }
  });
  ipcMain.handle('client:normalize-url', async (_e, input) => normalizeInput(input));
  ipcMain.handle('client:open-external', async (_e, url) => {
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) { await shell.openExternal(url); return { ok: true }; }
    return { ok: false, error: 'BAD_URL' };
  });
  ipcMain.handle('client:copy-text', async (_e, text) => { clipboard.writeText(String(text || '')); return { ok: true }; });
  ipcMain.handle('client:set-language', async (_e, payload) => {
    const lang = typeof payload === 'string' ? payload : payload && payload.language;
    const reset = !(payload && payload.keepTranslate === true);
    setLanguage(lang, reset);
    return { ok: true, language: prefs.language, translateEnabled };
  });
  ipcMain.handle('client:set-translate', async (_e, on) => { setTranslateEnabled(!!on); return { ok: true, translateEnabled }; });
  ipcMain.handle('client:translate-state', async (_e, state) => ({ ok: true, state }));
  ipcMain.handle('client:cache-clear', async () => {
    if (webSession) { await webSession.clearCache(); await webSession.clearStorageData({ storages: ['cachestorage'] }).catch(() => {}); }
    return { ok: true };
  });
  ipcMain.handle('client:open-path', async (_e, which) => {
    const target = which === 'downloads' ? app.getPath('downloads') : which === 'runtime' ? RUNTIME : which === 'logs' ? LOG_DIR : null;
    if (!target) return { ok: false, error: 'UNKNOWN_TARGET' };
    try { fs.mkdirSync(target, { recursive: true }); } catch (_) {}
    const err = await shell.openPath(target);
    return err ? { ok: false, error: err } : { ok: true, path: target };
  });
  ipcMain.handle('client:get-autostart', async () => ({ ok: true, enabled: getAutostart() }));
  ipcMain.handle('client:set-autostart', async (_e, on) => { setAutostart(!!on); return { ok: true, enabled: getAutostart() }; });
  ipcMain.handle('client:quit', async () => { app.quit(); return { ok: true }; });
  ipcMain.handle('client:uninstall', async () => {
    const uninstaller = path.join(APP_ROOT, '卸载程序.exe');
    if (!app.isPackaged || !fs.existsSync(uninstaller)) return { ok: false, error: 'UNINSTALLER_NOT_FOUND' };
    const opts = {
      type: 'warning', buttons: ['取消', '完全卸载'], defaultId: 0, cancelId: 0, noLink: true,
      title: '完全卸载 GitHub 客户端', message: '确定要完全卸载 GitHub 客户端吗？',
      detail: '将关闭客户端、还原系统代理与 Git 配置、清理开机自启与缓存，并删除整个程序文件夹。\n你的浏览器、Git 仓库与已下载文件不会受影响。',
    };
    const r = win && !win.isDestroyed() ? await dialog.showMessageBox(win, opts) : await dialog.showMessageBox(opts);
    if (r.response !== 1) return { ok: false, cancelled: true };
    try {
      const child = spawn(uninstaller, ['/quiet'], { detached: true, stdio: 'ignore', cwd: APP_ROOT });
      child.unref();
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
    setTimeout(() => { try { app.quit(); } catch (_) {} }, 350);
    return { ok: true, started: true };
  });
  ipcMain.handle('client:minimize', async () => { if (win) win.minimize(); return { ok: true }; });
  ipcMain.handle('client:maximize', async () => { if (win) { win.isMaximized() ? win.unmaximize() : win.maximize(); } return { ok: true, maximized: win ? win.isMaximized() : false }; });
  ipcMain.handle('client:devtools', async () => { if (win) win.webContents.toggleDevTools(); return { ok: true }; });
  ipcMain.handle('client:version', async () => ({ name: PKG.productName || 'GitHub Client', version: CLIENT_VERSION, electron: process.versions.electron, node: process.versions.node, chrome: process.versions.chrome, core: CFG.APP_VERSION, os: os.release() }));
}

function getAutostart() {
  try { return !!app.getLoginItemSettings().openAtLogin; } catch (_) { return false; }
}
function setAutostart(on) {
  try {
    app.setLoginItemSettings({
      openAtLogin: !!on,
      path: process.execPath,
      args: app.isPackaged ? ['--hidden'] : [path.resolve(__dirname, '..'), '--hidden'],
    });
  } catch (e) { logLine('设置开机自启失败', e.message); }
}

// ---------------- 生命周期 ----------------
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => { showWindow(); });
  const hooks = {
    log: (...args) => { try { logLine(...args); } catch (_) {} },
    isWindowAlive: () => !!(win && !win.isDestroyed()),
    isTrayReady: () => !!tray,
    hideToTray,
    showWindow,
    openResource: (url) => shell.openExternal(url).catch(() => {}),
    getAutostart,
    setAutostart,
    onBeforeExit: async () => {
      try { if (controlServer) { controlServer.close(); controlServer = null; } } catch (_) {}
      try { if (tray) { tray.destroy(); tray = null; } } catch (_) {}
      try { if (win && !win.isDestroyed()) { win.hide(); } } catch (_) {}
    },
    onExit: () => { try { process.exit(0); } catch (_) { try { app.exit(0); } catch (_) {} } },
  };
  server.setHooks(hooks);

  app.whenReady().then(async () => {
    logLine(`=== GitHub 客户端 v${CLIENT_VERSION} 启动 === noAccel=${NO_ACCEL} packaged=${app.isPackaged} root=${APP_ROOT}`);
    initWebSession();
    setupIpc();
    startControlApi();
    createWindow();

    // 未带 --hidden 时确保窗口显示；--hidden 用于开机自启静默到托盘
    if (process.argv.includes('--hidden')) {
      const hideOnShow = () => { try { if (win && !win.isDestroyed()) win.hide(); } catch (_) {} };
      win.once('ready-to-show', hideOnShow);
    }

    // 默认让 webview 直连，直到加速核心就绪后再切到本地代理
    await applyWebviewProxy(false).catch(() => {});
    if (!NO_ACCEL) {
      try {
        const tCore0 = Date.now();
        logLine('开始启动加速核心（server.start）');
        const started = await server.start();
        coreStarted = started !== false;
        logLine('加速核心启动结束', Date.now() - tCore0 + 'ms', 'started=' + started);
        if (!coreStarted) { coreError = 'CORE_PORT_IN_USE'; logLine('加速核心未能启动（端口可能被其他实例占用）'); }
      } catch (e) { coreStarted = false; coreError = e.message; logLine('加速核心启动异常', e.message); }
      if (coreStarted) {
        const tPx0 = Date.now();
        await applyWebviewProxy(true);
        logLine('webview 会话切到本地代理', Date.now() - tPx0 + 'ms');
        trayAccel = true; refreshTrayMenu();
      }
    } else {
      coreStarted = false; coreError = 'NO_ACCEL_FLAG';
      await applyWebviewProxy(false);
    }
    createTray();
    coreInitialized = true;
    sendToRenderer('client:core-ready', await buildCoreReadyPayload());

    // 兜底：如果 webview 初始化或代理就绪时有异步延迟，给渲染层补发一次（不重复创建 webview）
    setTimeout(async () => {
      try { sendToRenderer('client:core-ready', await buildCoreReadyPayload()); } catch (_) {}
    }, 1200);

    if (AUTO_EXIT_MS) {
      setTimeout(() => { logLine(`--auto-exit=${AUTO_EXIT_MS} 到点退出`); app.quit(); }, AUTO_EXIT_MS);
    }
    if (process.argv.includes('--debug-translate')) {
      setTimeout(async () => {
        const wvs = webContents.getAllWebContents().filter((w) => w.getType() === 'webview');
        logLine('[debug-translate] webviews=' + wvs.length);
        for (const w of wvs) {
          try {
            const r = await w.executeJavaScript(`(() => {
              const rel = Array.from(document.querySelectorAll('relative-time')).slice(0, 3);
              const findText = (t) => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (n.nodeValue.includes(t)) { const p = n.parentElement; return { text: n.nodeValue, parent: p ? p.tagName : null, cls: p ? String(p.className) : null, outer: p ? p.outerHTML.slice(0, 180) : '' }; } } return null; };
              return { relCount: document.querySelectorAll('relative-time').length,
                rel: rel.map((x) => ({ html: x.outerHTML.slice(0, 140), shadow: !!x.shadowRoot, shadowHtml: x.shadowRoot ? x.shadowRoot.innerHTML.slice(0, 180) : null })),
                stats: window.__ghTranslate ? window.__ghTranslate.stats() : null,
                about: findText('About'), stars: findText('stars'), days: findText('days ago'), yesterday: findText('yesterday'), sec: findText('Security and quality') };
            })()`, true);
            logLine('[debug-translate]', JSON.stringify(r));
          } catch (e) { logLine('[debug-translate] err', e.message); }
        }
      }, 6000).unref();
    }
  });

  app.on('activate', () => { showWindow(); });
  app.on('window-all-closed', () => {
    // 有托盘时关闭窗口只隐藏，不退出，保持加速与下载继续工作
    if (!tray) app.quit();
  });
  app.on('before-quit', (e) => {
    if (isQuitting) return;
    e.preventDefault();
    isQuitting = true;
    logLine('开始退出：还原网络并关闭加速核心');
    // 退出流程：先断开 webview 代理（400ms 上限），再交给加速核心一次性还原
    // 系统代理 + Git 代理并关闭本地端口；全程 7 秒硬兜底，避免任何一步（如安全软件扫描 reg/git）拖死退出。
    const tQuit0 = Date.now();
    // 注意：只要还原还没完成就强制退出，系统代理会残留指向已关闭的端口，导致断网。
    // 因此硬兜底给足 20 秒（正常 2~4 秒完成），宁可多等也不半途而废。
    setTimeout(() => { logLine('退出兜底强制结束', (Date.now() - tQuit0) + 'ms'); app.exit(0); }, 20000).unref();
    const withTimeout = (p, ms) => Promise.race([
      Promise.resolve(p).catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, ms)),
    ]);
    (async () => {
      try { await withTimeout(applyWebviewProxy(false), 400); } catch (_) {}
      if (coreStarted) {
        try {
          const r = await withTimeout(server.shutdown('APP_QUIT'), 18500);
          logLine('退出清理完成', (Date.now() - tQuit0) + 'ms', r === undefined ? 'timeout' : 'ok');
        } catch (e) { logLine('退出清理异常', e && e.message || e); }
      } else {
        try { if (controlServer) controlServer.close(); } catch (_) {}
      }
      logLine('退出：网络与代理已还原', (Date.now() - tQuit0) + 'ms');
      // 主动结束渲染/GPU/工具子进程：有些安全软件会让 Chromium 子进程退出很慢，主进程会跟着拖十几秒才释放单实例锁
      try {
        const kids = app.getAppMetrics().map((m) => m.pid).filter((p) => p && p !== process.pid);
        for (const p of kids) { try { process.kill(p, 'SIGKILL'); } catch (_) {} }
        if (kids.length) logLine('已结束后台子进程', kids.length + ' 个');
      } catch (_) {}
      // 还原与清理已全部完成，直接结束主进程。
      process.exit(0);
    })();
  });
}

process.on('uncaughtException', (e) => { logLine('uncaughtException', e && e.stack || String(e)); });
process.on('unhandledRejection', (e) => { logLine('unhandledRejection', e && e.stack || String(e)); });