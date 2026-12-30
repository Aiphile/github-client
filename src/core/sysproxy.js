'use strict';
// 系统代理（HKCU 用户级，免管理员）+ Git 代理 + 状态备份还原
// 性能设计：状态在内存缓存，避免每次轮询都启动子进程（PowerShell 冷启动开销极大）
const { execFile } = require('child_process');
const { promisify } = require('util');
const fs = require('fs');
const os = require('os');
const path = require('path');
const CFG = require('./config');

const execFileAsync = promisify(execFile);

const STATE_FILE = path.join(CFG.ROOT, 'runtime', 'state.json');
const REG = 'C:\\Windows\\System32\\reg.exe';
const KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings';
const KEY_PS = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings';
const POWERSHELL = (() => {
  const p = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';
  try { if (fs.existsSync(p)) return p; } catch { /* 忽略 */ }
  return 'powershell.exe';
})();

// 有些启动方式（快捷方式、计划任务、精简环境）拿不到完整 PATH，
// 直接 spawn('git') 会 ENOENT。优先使用 Git for Windows 的默认安装路径。
function findGitExe() {
  const candidates = [
    process.env.GIT_EXE,
    'C:\\Program Files\\Git\\cmd\\git.exe',
    'C:\\Program Files (x86)\\Git\\cmd\\git.exe',
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Programs', 'Git', 'cmd', 'git.exe') : '',
  ].filter(Boolean);
  for (const p of candidates) {
    try { if (fs.existsSync(p)) return p; } catch { /* 忽略 */ }
  }
  return 'git';
}
const GIT = findGitExe();

function ensureRuntime() {
  const dir = path.dirname(STATE_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function loadState() {
  try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return {}; }
}

function saveState(s) {
  ensureRuntime();
  fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2), 'utf8');
}

// ---------------- 底层：reg.exe 优先，PowerShell 兜底 ----------------
// 注意：实测 -EncodedCommand 在本机被安全软件重点扫描，耗时可达 30-60s；
// 改用 -Command 直接传参仅需数百毫秒，差异达 40 倍。
async function ps(script, timeout = 30000) {
  const { stdout } = await execFileAsync(
    POWERSHELL,
    ['-NoProfile', '-NonInteractive', '-Command', script],
    { timeout, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }
  );
  return (stdout || '').trim();
}

async function regQuery(name) {
  try {
    const { stdout } = await execFileAsync(REG, ['query', KEY, '/v', name], { timeout: 6000, windowsHide: true });
    const re = new RegExp(name + '[ \\t]+REG_\\w+[ \\t]*(.*)$', 'i');
    const m = stdout.match(re);
    return m ? m[1].trim() : null;
  } catch {
    return null; // 值不存在时 reg.exe 返回非零
  }
}

async function regAdd(name, type, value) {
  await execFileAsync(REG, ['add', KEY, '/v', name, '/t', type, '/d', value, '/f'], { timeout: 6000, windowsHide: true });
}

// ---------------- 状态缓存 ----------------
const cache = {
  system: { enable: false, server: '', override: '' },
  git: { http: '', https: '' },
  systemReady: false,
  gitReady: false,
  lastSystemRead: 0,
  lastGitRead: 0,
  backend: 'unknown', // reg | powershell
};

// 写操作序号：启动时 init() 会异步读取一次真实代理设置，
// 如果这次慢读在 enableSystemProxy 写入之后才返回，会把「已开启」覆盖成「未开启」，
// 面板就会错误显示「加速未开启」。读之前记下序号，回来时序号变了就丢弃结果。
let writeSeq = 0;
let gitWriteSeq = 0;

async function regQueryAll() {
  try {
    const { stdout } = await execFileAsync(REG, ['query', KEY], { timeout: 6000, windowsHide: true });
    const val = (name) => {
      // 关键：只用空格/制表符匹配，不能用 \s+ —— 当某个值正好为空时，\s+ 会跨过换行把下一行的子键路径当成值
      const m = (stdout || '').match(new RegExp('^[ \\t]*' + name + '[ \\t]+REG_\\w+[ \\t]*(.*)$', 'mi'));
      return m ? m[1].trim() : null;
    };
    return { en: val('ProxyEnable'), sv: val('ProxyServer'), ov: val('ProxyOverride') };
  } catch { return null; }
}

async function readSystemProxyReal() {
  // 一次 reg query 读出全部值再在本地解析（逐项查询要启 3 次 reg.exe，安全软件扫描下可能多花 2 秒）
  const all = await regQueryAll();
  if (all && all.en !== null) {
    cache.backend = 'reg';
    return {
      enable: String(all.en).replace(/^0x/i, '') !== '0' && parseInt(all.en, 16) !== 0,
      server: all.sv || '',
      override: all.ov || '',
    };
  }

  // PowerShell 兜底；失败时抛错，避免调用方把默认值当成真实配置备份下来
  const out = await ps(`
$p = Get-ItemProperty -Path '${KEY_PS}' -ErrorAction Stop
Write-Output (([int]$p.ProxyEnable).ToString() + '|' + [string]$p.ProxyServer + '|' + [string]$p.ProxyOverride)
`);
  const [en, sv, ov] = out.split('|');
  if (en === undefined) throw new Error('READ_EMPTY');
  cache.backend = 'powershell';
  return { enable: en.trim() === '1', server: sv || '', override: ov || '' };
}

async function readGitProxyReal() {
  // 纯文本快速读取 ~/.gitconfig：不启动 git.exe（安全软件环境下单次 git 冷启动可达 10~20 秒）。
  // 若配置里有 include/includeIf 或文件无法解析，再回退到 git --get-regexp 保证准确。
  const fast = readGitProxyFast();
  if (fast) return fast;
  // 一次 git 调用同时读 http/https 两个键（两次调用在安全软件环境下可能多花 1~3 秒）
  let out = '';
  try {
    const r = await execFileAsync(GIT, ['config', '--global', '--get-regexp', '^(http|https)\\.proxy$'], { timeout: 12000, windowsHide: true });
    out = r.stdout || '';
  } catch (e) {
    out = (e && e.stdout) || ''; // 没有任何匹配时 git 返回退出码 1，stdout 为空
  }
  const map = {};
  for (const line of String(out).split(/\r?\n/)) {
    const m = line.match(/^(http\.proxy|https\.proxy)\s+(.+)$/i);
    if (m) map[m[1].toLowerCase()] = m[2].trim();
  }
  return { http: map['http.proxy'] || '', https: map['https.proxy'] || '' };
}

// 对外：同步返回缓存，不阻塞
function getSystemProxy() { return { ...cache.system }; }
function getGitProxy() { return { ...cache.git }; }

// ---------------- Git 全局配置文件直读/直写（快路径） ----------------
function gitConfigFile() {
  if (process.env.GIT_CONFIG_GLOBAL) return process.env.GIT_CONFIG_GLOBAL;
  const home = process.env.HOME || process.env.USERPROFILE || os.homedir();
  return path.join(home, '.gitconfig');
}

function readGitProxyFast() {
  try {
    const file = gitConfigFile();
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (e && e.code === 'ENOENT') return { http: '', https: '' }; return null; }
    let sec = '';
    const map = {};
    for (const line of text.split(/\r?\n/)) {
      if (/^\s*\[/.test(line)) {
        const m = line.match(/^\s*\[\s*([^\s\]"]+)(\s+"[^"]*")?\s*\]/);
        if (!m) return null;
        const name = m[1].toLowerCase();
        if (name === 'include' || name === 'includeif') return null; // 可能有被包含的代理配置，交给 git 读
        sec = m[2] ? '__subsection__' : name; // 子节里的 proxy 不是全局 http.proxy/https.proxy
        continue;
      }
      const kv = line.match(/^\s*([A-Za-z][A-Za-z0-9-]*)\s*=\s*(.*?)\s*$/);
      if (!kv) continue;
      if ((sec === 'http' || sec === 'https') && kv[1].toLowerCase() === 'proxy') {
        let v = kv[2];
        if (v.length >= 2 && v[0] === '"' && v[v.length - 1] === '"') v = v.slice(1, -1);
        map[sec + '.proxy'] = v;
      }
    }
    return { http: map['http.proxy'] || '', https: map['https.proxy'] || '' };
  } catch { return null; }
}

function isOurProxyLine(line, addr) {
  const m = line.match(/^\s*proxy\s*=\s*(.*?)\s*$/i);
  if (!m) return false;
  let v = m[1];
  if (v.length >= 2 && v[0] === '"' && v[v.length - 1] === '"') v = v.slice(1, -1);
  return v === addr;
}

function gitWriteDirect(addr) {
  const file = gitConfigFile();
  let text = '';
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (!e || e.code !== 'ENOENT') throw e; }
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  if (text.length && !text.endsWith('\n')) text += nl;
  // 追加在文件末尾：若之前残留同地址配置，后出现的同名键生效；还原时按地址整行清理
  text += `[http]${nl}\tproxy = ${addr}${nl}[https]${nl}\tproxy = ${addr}${nl}`;
  fs.writeFileSync(file, text, 'utf8');
}

function gitClearDirect(addr) {
  const file = gitConfigFile();
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (e && e.code === 'ENOENT') return; throw e; }
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  let kept = lines.filter((l) => !isOurProxyLine(l, addr));
  // 顺手清掉已经空了的 [http] / [https] 节（我们追加/还原后留下的空壳），避免文件越用越长
  const out = [];
  for (let i = 0; i < kept.length; i++) {
    if (/^\s*\[(http|https)\]\s*$/i.test(kept[i])) {
      let j = i + 1;
      let hasContent = false;
      while (j < kept.length && !/^\s*\[/.test(kept[j])) {
        if (kept[j].trim()) { hasContent = true; break; }
        j++;
      }
      if (!hasContent) { i = j - 1; continue; }
    }
    out.push(kept[i]);
  }
  kept = out;
  if (kept.length === lines.length) return;
  fs.writeFileSync(file, kept.join(nl), 'utf8');
}

// 并发合并：同一时刻只跑一次真实读取，避免启动时 init 和 server.start 重复读取（reg.exe 冷启动很慢）
let sysInflight = null;
let gitInflight = null;
function refreshSystemProxy() {
  if (sysInflight) return sysInflight;
  const seq = writeSeq;
  const run = (async () => {
    try {
      const fresh = await readSystemProxyReal();
      if (seq !== writeSeq) return cache.system; // 期间发生写入，丢弃这次过期读结果
      cache.system = fresh;
      cache.systemOk = true;
    } catch {
      if (seq === writeSeq) cache.systemOk = false;
    }
    cache.lastSystemRead = Date.now();
    cache.systemReady = true;
    return cache.system;
  })().finally(() => { sysInflight = null; });
  sysInflight = run;
  return run;
}

function refreshGitProxy() {
  if (gitInflight) return gitInflight;
  const seq = gitWriteSeq;
  const run = (async () => {
    const fresh = await readGitProxyReal();
    if (seq !== gitWriteSeq) return cache.git; // 期间发生写入，丢弃过期读结果
    cache.git = fresh;
    cache.lastGitRead = Date.now();
    cache.gitReady = true;
    return cache.git;
  })().finally(() => { gitInflight = null; });
  gitInflight = run;
  return run;
}

// 启动预热：并行读取，后台进行
function init() {
  refreshSystemProxy().catch(() => {});
  refreshGitProxy().catch(() => {});
}

// ---------------- 写入 ----------------
// 通知 WinINet 代理设置已变化（INTERNET_OPTION_SETTINGS_CHANGED=39 / REFRESH=37）。
// 只改注册表不会广播；已经开着的 Edge / Chrome 可能一直拿着旧代理配置，
// 表现就是「面板显示已加速、资源导航点开还是打不开」。开启与还原时都通知一次。
let notifyScript = null;
async function notifyProxyChanged() {
  try {
    if (!notifyScript) {
      notifyScript = [
        "Add-Type -Namespace WinInet -Name NativeMethods -MemberDefinition '[DllImport(\"wininet.dll\", SetLastError=true)] public static extern bool InternetSetOption(IntPtr hInternet, int dwOption, IntPtr lpBuffer, int dwBufferLength);'",
        '[WinInet.NativeMethods]::InternetSetOption([IntPtr]::Zero, 39, [IntPtr]::Zero, 0) | Out-Null',
        '[WinInet.NativeMethods]::InternetSetOption([IntPtr]::Zero, 37, [IntPtr]::Zero, 0) | Out-Null',
      ].join('\n');
    }
    await ps(notifyScript, 8000);
  } catch { /* 非致命：通知失败不影响代理注册表写入 */ }
}

async function writeProxy(enable, server, override) {
  writeSeq++; // 先占序号：让此前发起的慢读全部作废
  try {
    // 用一次 reg import 写入全部值（逐项 reg add 要启 3 个 reg.exe，安全软件扫描下可能拖到十几秒）
    const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    // 注意：REGEDIT4 格式不认 HKCU 简写（reg import 会报成功但不生效），必须写完整的 HKEY_CURRENT_USER
    const keyReg = KEY.replace(/^HKCU\\/i, 'HKEY_CURRENT_USER\\');
    const lines = ['REGEDIT4', '', `[${keyReg}]`, `"ProxyEnable"=dword:${enable ? '00000001' : '00000000'}`];
    if (server !== undefined) lines.push(`"ProxyServer"="${esc(server)}"`);
    if (override !== undefined) lines.push(`"ProxyOverride"="${esc(override)}"`);
    const tmp = path.join(os.tmpdir(), `ghacc_proxy_${process.pid}_${Date.now()}.reg`);
    fs.writeFileSync(tmp, lines.join('\r\n') + '\r\n', 'ascii');
    try {
      await execFileAsync(REG, ['import', tmp], { timeout: 9000, windowsHide: true });
    } finally {
      try { fs.unlinkSync(tmp); } catch { /* 忽略 */ }
    }
    cache.backend = 'reg';
    notifyProxyChanged().catch(() => {});
    return true;
  } catch (e) {
    // PowerShell 兜底（冷启动可能较慢，给予充足超时）
    // 仅写入明确传入的字段，避免误覆盖用户原有配置
    try { console.log('[sys] reg import 失败，回退 PowerShell:', e && e.message ? e.message : String(e)); } catch { /* 忽略 */ }
    const esc = (s) => String(s).replace(/'/g, "''");
    const lines = [`$ErrorActionPreference = 'Stop'`, `Set-ItemProperty -Path '${KEY_PS}' -Name ProxyEnable -Value ${enable ? 1 : 0} -Type DWord -ErrorAction Stop`];
    if (server !== undefined) lines.push(`Set-ItemProperty -Path '${KEY_PS}' -Name ProxyServer -Value '${esc(server)}' -Type String -ErrorAction Stop`);
    if (override !== undefined) lines.push(`Set-ItemProperty -Path '${KEY_PS}' -Name ProxyOverride -Value '${esc(override)}' -Type String -ErrorAction Stop`);
    await ps(lines.join('\n'), 90000);
    cache.backend = 'powershell';
    notifyProxyChanged().catch(() => {});
    return true;
  }
}

async function enableSystemProxy(host, port) {
  const st = loadState();
  const selfAddr = `${host}:${port}`;
  // 首次开启时备份用户原有代理设置；仅在成功读到真实值时才备份
  if (st.sysProxyBackup === undefined) {
    if (!cache.systemOk) await refreshSystemProxy();
    if (cache.systemOk) {
      // 自识别：若当前设置已经指向本程序，说明是上次异常退出（强杀 / 断电）的残留。
      // 绝不能把它当成「用户原始配置」备份，否则还原时会把这个失效地址重新写回去。
      const isSelf = cache.system.enable && cache.system.server === selfAddr;
      st.sysProxyBackup = isSelf
        ? { enable: false, server: '', override: '127.0.0.1;<local>' }
        : { ...cache.system };
      saveState(st);
    }
  }
  await writeProxy(true, selfAddr, '<local>;127.*;10.*;172.16.*;192.168.*');
  cache.system = { enable: true, server: selfAddr, override: '<local>;127.*;10.*;172.16.*;192.168.*' };
  cache.systemOk = true;
  cache.lastSystemRead = Date.now();
  cache.systemReady = true;
  return getSystemProxy();
}

// 启动自动加速用：并行读取真实配置 → 一次保存两份备份 → 并行写入系统代理与 Git 代理。
// 状态文件只读写一次，避免 enableSystemProxy / enableGitProxy 并发时互相覆盖备份。
// opts.isAborted / opts.abortPromise 用于退出时及时放弃尚未开始的写入。
async function enableBoth(host, port, opts = {}) {
  const aborted = () => !!(opts.isAborted && opts.isAborted());
  const t0 = Date.now();
  const waits = [];
  if (!cache.systemOk) waits.push(refreshSystemProxy().catch(() => {}));
  if (!cache.gitReady) waits.push(refreshGitProxy().catch(() => {}));
  if (waits.length) {
    if (opts.abortPromise) await Promise.race([Promise.all(waits), opts.abortPromise]);
    else await Promise.all(waits);
  }
  if (aborted()) return { aborted: true, system: getSystemProxy(), git: getGitProxy() };
  console.log(`[sys] 读取原代理耗时 ${Date.now() - t0}ms`);
  const st = loadState();
  const selfAddr = `${host}:${port}`;
  if (st.sysProxyBackup === undefined && cache.systemOk) {
    const isSelf = cache.system.enable && cache.system.server === selfAddr;
    st.sysProxyBackup = isSelf
      ? { enable: false, server: '', override: '127.0.0.1;<local>' }
      : { ...cache.system };
  }
  if (st.gitProxyBackup === undefined && cache.gitReady) {
    const self = `:${port}`;
    const isSelf = (cache.git.http || '').includes(self) || (cache.git.https || '').includes(self);
    st.gitProxyBackup = isSelf ? { http: '', https: '' } : { ...cache.git };
  }
  saveState(st);
  if (aborted()) return { aborted: true, system: getSystemProxy(), git: getGitProxy() };
  const override = '<local>;127.*;10.*;172.16.*;192.168.*';
  const addr = `http://${host}:${port}`;
  let gitError = null;
  const gitTask = (async () => {
    const addr = `http://${host}:${port}`;
    const bk = st.gitProxyBackup || {};
    if (!bk.http && !bk.https) {
      // 原本没有 Git 代理：直接改 ~/.gitconfig，免去两次 git.exe 启动
      try { gitWriteDirect(addr); cache.git = { http: addr, https: addr }; cache.gitReady = true; return; } catch { /* 回退 git 命令 */ }
    }
    await gitSet('http.proxy', addr);
    await gitSet('https.proxy', addr);
    cache.git = { http: addr, https: addr };
    cache.gitReady = true;
  })().catch((e) => { gitError = e; });
  await writeProxy(true, selfAddr, override);
  console.log(`[sys] 写系统代理完成 ${Date.now() - t0}ms`);
  cache.system = { enable: true, server: selfAddr, override };
  cache.systemOk = true;
  cache.lastSystemRead = Date.now();
  cache.systemReady = true;
  await gitTask;
  console.log(`[sys] Git 代理写入完成 ${Date.now() - t0}ms`);
  return { system: getSystemProxy(), git: getGitProxy(), gitError: gitError ? (gitError.message || String(gitError)) : null };
}

async function disableSystemProxy() {
  const st = loadState();
  let bk = st.sysProxyBackup;
  // 防御：备份值若正好是本程序地址，说明它已被污染，按「原本没有代理」处理
  if (bk && bk.server === `${CFG.PROXY_HOST}:${CFG.PROXY_PORT}`) {
    bk = { enable: false, server: '', override: '127.0.0.1;<local>' };
  }
  if (bk) {
    await writeProxy(!!bk.enable, bk.server || '', bk.override || '');
    cache.system = { enable: !!bk.enable, server: bk.server || '', override: bk.override || '' };
    delete st.sysProxyBackup;
    saveState(st);
  } else {
    // 无备份（原设置未知）：只关闭开关，不动用户原有的服务器/例外配置
    await writeProxy(false, undefined, undefined);
    cache.system = { ...cache.system, enable: false };
  }
  cache.lastSystemRead = Date.now();
  cache.systemReady = true;
  return getSystemProxy();
}

// 强制清除：用于异常退出后的自愈。不依赖任何备份，直接关掉代理开关并清空地址
async function forceClearSystemProxy() {
  await writeProxy(false, '', '127.0.0.1;<local>');
  cache.system = { enable: false, server: '', override: '127.0.0.1;<local>' };
  cache.systemOk = true;
  cache.lastSystemRead = Date.now();
  cache.systemReady = true;
  return getSystemProxy();
}

// ---------------- Git ----------------
async function gitSet(key, val) {
  gitWriteSeq++; // 先占序号：让此前发起的慢读全部作废
  if (val) await execFileAsync(GIT, ['config', '--global', key, val], { timeout: 8000, windowsHide: true });
  else {
    try { await execFileAsync(GIT, ['config', '--global', '--unset', key], { timeout: 8000, windowsHide: true }); }
    catch { /* 键不存在时非零退出，忽略 */ }
  }
}

async function enableGitProxy(host, port) {
  const st = loadState();
  if (st.gitProxyBackup === undefined) {
    if (!cache.gitReady) await refreshGitProxy();
    // 自识别：当前值已指向本程序 → 是上次异常退出的残留，不能当作原始配置
    const self = `:${port}`;
    const isSelf = (cache.git.http || '').includes(self) || (cache.git.https || '').includes(self);
    st.gitProxyBackup = isSelf ? { http: '', https: '' } : { ...cache.git };
    saveState(st);
  }
  const addr = `http://${host}:${port}`;
  const bk = st.gitProxyBackup || {};
  if (!bk.http && !bk.https) {
    try { gitWriteDirect(addr); cache.git = { http: addr, https: addr }; cache.gitReady = true; return getGitProxy(); } catch { /* 回退 git 命令 */ }
  }
  // 串行写：git 同一时刻只能有一个进程锁 ~/.gitconfig，并行写可能有一个失败
  await gitSet('http.proxy', addr);
  await gitSet('https.proxy', addr);
  cache.git = { http: addr, https: addr };
  cache.gitReady = true;
  return getGitProxy();
}

async function disableGitProxy() {
  const st = loadState();
  let bk = st.gitProxyBackup || {};
  // 防御：备份值指向本程序端口 → 已被污染，按「原本没有代理」处理
  const self = `:${CFG.PROXY_PORT}`;
  if ((bk.http || '').includes(self) || (bk.https || '').includes(self)) {
    bk = { http: '', https: '' };
  }
  const addr = `http://${CFG.PROXY_HOST}:${CFG.PROXY_PORT}`;
  if (!bk.http && !bk.https) {
    try { gitClearDirect(addr); cache.git = { http: '', https: '' }; delete st.gitProxyBackup; saveState(st); cache.gitReady = true; return getGitProxy(); } catch { /* 回退 git 命令 */ }
  }
  await gitSet('http.proxy', bk.http || '');
  await gitSet('https.proxy', bk.https || '');
  cache.git = { http: bk.http || '', https: bk.https || '' };
  delete st.gitProxyBackup;
  saveState(st);
  cache.gitReady = true;
  return getGitProxy();
}

// ---------------- 连通性 ----------------
function checkProxyAlive(host, port, timeout = 1200) {
  const net = require('net');
  return new Promise((resolve) => {
    const s = net.connect({ host, port });
    const done = (v) => { try { s.destroy(); } catch {} resolve(v); };
    s.setTimeout(timeout, () => done(false));
    s.on('connect', () => done(true));
    s.on('error', () => done(false));
  });
}

module.exports = {
  init, getSystemProxy, refreshSystemProxy, enableSystemProxy, disableSystemProxy,
  enableBoth,
  forceClearSystemProxy,
  getGitProxy, refreshGitProxy, enableGitProxy, disableGitProxy,
  checkProxyAlive, loadState, saveState, cache,
};
