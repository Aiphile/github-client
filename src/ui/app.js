'use strict';
/* GitHub 客户端 · Windows 界面逻辑（无框架，纯 DOM，页面脚本） */
(() => {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const client = window.ghClient;

  // ---------------- 词典 ----------------
  const I18N = {
    zh: {
      appName: 'GitHub 客户端', brandSub: '内置加速器 · 页面中文化 · 下载管理',
      backTitle: '后退 (Alt+←)', forwardTitle: '前进 (Alt+→)', reloadTitle: '刷新 (Ctrl+R / F5)', stopTitle: '停止加载',
      homeTitle: 'GitHub 首页', addressPlaceholder: '输入 GitHub 地址、owner/repo 或搜索关键词', goTitle: '访问',
      translateTitle: '网页中文化（Ctrl+T）', translateOn: '中文化 开', translateOff: '中文化 关',
      accelChipTitle: '查看加速状态', downloadsTitle: '下载管理 (Ctrl+D)', langSwitchTitle: '切换界面语言', sidebarTitle: '显示/隐藏侧栏',
      findPlaceholder: '在页面中查找', findPrevTitle: '上一个', findNextTitle: '下一个', findCloseTitle: '关闭',
      startingTitle: '正在启动 GitHub 客户端', startupStep1: '1 / 3　启动加速核心…', startupStep2: '2 / 3　优选线路并接管 GitHub 会话…', startupStep3: '3 / 3　正在打开 GitHub…',
      startupNoAccel: '正在以直连模式打开 GitHub…', slowTitle: '连接 GitHub 有点慢', slowGoingDirect: '正在还原网络并切换为直连…',
      slowDetail: '当前线路可能在重试。你可以继续等待、重新加载，或还原网络改用直连浏览。', slowWait: '继续等待', slowRetry: '重新加载', slowDirect: '还原网络并直连浏览',
      errorTitle: '暂时无法打开 GitHub', errorDetail: '{desc}（错误码 {code}）\n{url}', retry: '重试', viewAccel: '查看加速状态', openSystem: '用系统浏览器打开', errorDirect: '还原网络并直连', errHttp: '线路暂时不可用', errNoRoute: '当前线路暂未连上 GitHub', recovering: '正在自动重新连接（第 {n} 次）…',
      accelTitle: '网络加速', badgeOn: '加速中', badgeOff: '已还原', badgeBusy: '处理中…', badgeErr: '不可用', badgeNoAccel: '测试模式',
      titleOn: '加速中', titleOff: '已还原 · 直连', titleBusy: '正在切换网络…', titleStarting: '正在启动加速核心…', subStarting: '正在准备优选线路与本地代理，请稍候', titleAttaching: '正在接管系统代理…', subAttaching: '本地代理已运行，正在写入系统代理与 Git 代理，马上完成', titleErr: '加速核心未启动', titleProxyDown: '本地代理未运行', titleNoAccel: '未启用加速（测试模式）',
      subOn: '系统代理与网页会话已接管，GitHub 走本地优选线路', subOff: '网络已还原为直连；可随时再次开启加速', subBusy: '请稍候，正在更新系统代理与网页会话',
      subErr: '浏览仍可使用直连；可重启客户端或检查端口占用', subPortInUse: '端口 17890 可能被另一个加速器实例占用，请先退出它再重试；当前仍可直连浏览',
      subProxyDown: '系统代理仍指向本程序但本地代理未运行，请点「还原网络」恢复直连', subNoAccel: '以 --no-accel 启动，当前直连',
      chipOn: '加速中', chipOff: '直连', chipBusy: '处理中', chipErr: '不可用', chipDirect: '直连',
      stLocalProxy: '本地代理', stSystemProxy: '系统代理', stGitProxy: 'Git 代理', stNodes: '优选线路',
      valRunning: '运行中', valStopped: '未运行', valActive: '已接管', valOff: '未接管', valSet: '已设置', valUnset: '未设置', valNodes: '{n} 个域名', valEmpty: '尚未优选',
      testIdle: '尚未检测', testRunning: '正在检测 GitHub 连通性…', testOk: 'GitHub {ms} ms · 学术 {ams} ms', testPartial: 'GitHub {ms} ms · 学术不可用', testFail: '检测失败（{stage}）',
      trafTotal: '加速请求', trafActive: '活跃连接', trafBytes: '代理流量', accelHint: '打开客户端时自动开启加速；点「还原网络」会把系统代理与 Git 代理恢复为直连，随时可再次开启。',
      btnRestore: '还原网络', btnEnable: '开启加速', recheck: '重新检测',
      openFolder: '打开文件夹', clearDone: '清除已完成', dlEmptyTitle: '还没有下载任务', dlEmptySub: '在 GitHub 下载文件或 Release 附件时，会自动出现在这里，可暂停、继续、取消或打开。',
      prefsTitle: '偏好设置', languageLabel: '界面语言', languageSub: '切换菜单、工具栏与提示文字',
      translateLabel: '网页中文化', translateSub: '翻译 GitHub 界面文字，关闭后还原英文原文',
      autostartLabel: '开机自动启动', autostartSub: '开机后静默到托盘并自动开启加速',
      uninstallLabel: '完全卸载', uninstallSub: '关闭客户端并还原网络、清理自启与缓存，删除整个程序文件夹', uninstallBtn: '完全卸载',
      toastUninstallStarting: '正在启动卸载程序…', toastUninstallUnavailable: '完全卸载仅在安装版 / 便携版中可用', toastUninstallFail: '卸载失败：{msg}',
      clearCache: '清除缓存', openLogs: '日志', copyApi: '复制地址',
      apiReady: '插件接口：已就绪 · 127.0.0.1:{port}', apiChecking: '插件接口：检测中…', apiUnavailable: '插件接口：端口被占用或不可用',
      versionLabel: 'GitHub 客户端 v{version}',
      stateProgressing: '下载中', statePaused: '已暂停', stateInterrupted: '已中断', stateCompleted: '已完成', stateCancelled: '已取消',
      actPause: '暂停', actResume: '继续', actCancel: '取消', actRetry: '重试', actOpen: '打开', actReveal: '定位', actRemove: '移除', dlRetryHint: '可重试',
      toastAccelOn: '已开启加速：系统代理与网页会话已切换到优选线路', toastAccelOff: '已还原网络：系统代理与 Git 代理已恢复直连',
      toastToggleFail: '操作失败：{msg}', toastRestoreFail: '还原网络失败：{msg}',
      toastCacheCleared: '已清除浏览器缓存', toastLangZh: '界面语言已切换为中文', toastLangEn: 'Interface language switched to English',
      toastAutostartOn: '已开启开机自动启动', toastAutostartOff: '已关闭开机自动启动',
      toastDlStarted: '开始下载：{name}', toastDlCompleted: '下载完成：{name}', toastDlInterrupted: '下载中断：{name}', toastDlCancelled: '已取消下载：{name}',
      toastApiCopied: '已复制插件接口地址：{url}', toastSelftestOk: '连通性检测通过：{text}', toastSelftestPartial: 'GitHub 可连，学术站点暂不可用：{text}', toastSelftestFail: '连通性检测未通过：{text}',
      toastCoreWarn: '加速核心未启动（端口可能被占用），当前以直连方式浏览', toastActionFail: '操作失败：{msg}', toastNothingDone: '没有可清除的已完成记录', toastDone: '已完成',
    },
    en: {
      appName: 'GitHub Client', brandSub: 'Built-in accelerator · Page translator · Downloads',
      backTitle: 'Back (Alt+←)', forwardTitle: 'Forward (Alt+→)', reloadTitle: 'Reload (Ctrl+R / F5)', stopTitle: 'Stop loading',
      homeTitle: 'GitHub home', addressPlaceholder: 'Enter a GitHub URL, owner/repo, or search keywords', goTitle: 'Go',
      translateTitle: 'Translate GitHub UI to Chinese (Ctrl+T)', translateOn: 'Translated', translateOff: 'Original',
      accelChipTitle: 'View acceleration status', downloadsTitle: 'Downloads (Ctrl+D)', langSwitchTitle: 'Switch interface language', sidebarTitle: 'Toggle sidebar',
      findPlaceholder: 'Find in page', findPrevTitle: 'Previous match', findNextTitle: 'Next match', findCloseTitle: 'Close',
      startingTitle: 'Starting GitHub Client', startupStep1: '1 / 3  Starting accelerator core…', startupStep2: '2 / 3  Selecting fastest routes and attaching GitHub session…', startupStep3: '3 / 3  Opening GitHub…',
      startupNoAccel: 'Opening GitHub in direct mode…', slowTitle: 'GitHub is taking longer than usual', slowGoingDirect: 'Restoring network and switching to direct…',
      slowDetail: 'The current route may be retrying. You can keep waiting, reload, or restore the network and browse directly.', slowWait: 'Keep waiting', slowRetry: 'Reload', slowDirect: 'Restore network & browse direct',
      errorTitle: 'Unable to open GitHub', errorDetail: '{desc} (error {code})\n{url}', retry: 'Retry', viewAccel: 'View acceleration', openSystem: 'Open in system browser', errorDirect: 'Restore & go direct', errHttp: 'Route temporarily unavailable', errNoRoute: 'Could not reach GitHub on the current route', recovering: 'Reconnecting automatically (attempt {n})…',
      accelTitle: 'Network acceleration', badgeOn: 'Accelerating', badgeOff: 'Restored', badgeBusy: 'Working…', badgeErr: 'Unavailable', badgeNoAccel: 'Test mode',
      titleOn: 'Accelerating', titleOff: 'Restored · Direct', titleBusy: 'Switching network…', titleStarting: 'Starting accelerator core…', subStarting: 'Preparing fast routes and the local proxy, one moment', titleAttaching: 'Attaching system proxy…', subAttaching: 'Local proxy is up; applying system and Git proxy settings', titleErr: 'Accelerator core unavailable', titleProxyDown: 'Local proxy is not running', titleNoAccel: 'Acceleration disabled (test mode)',
      subOn: 'System proxy and browser session are routed through the selected fast path', subOff: 'Network is restored to direct connection; you can re-enable acceleration anytime', subBusy: 'Updating system proxy and browser session',
      subErr: 'Browsing falls back to direct connection; restart the client or check port usage', subPortInUse: 'Port 17890 may be occupied by another accelerator instance. Quit it and retry; direct browsing still works',
      subProxyDown: 'System proxy still points to this app but the local proxy is down. Click "Restore network".', subNoAccel: 'Started with --no-accel; using direct connection',
      chipOn: 'Accelerating', chipOff: 'Direct', chipBusy: 'Working', chipErr: 'Unavailable', chipDirect: 'Direct',
      stLocalProxy: 'Local proxy', stSystemProxy: 'System proxy', stGitProxy: 'Git proxy', stNodes: 'Fast routes',
      valRunning: 'Running', valStopped: 'Stopped', valActive: 'Active', valOff: 'Off', valSet: 'Set', valUnset: 'Not set', valNodes: '{n} domains', valEmpty: 'Not selected',
      testIdle: 'Not tested yet', testRunning: 'Testing GitHub connectivity…', testOk: 'GitHub {ms} ms · Academic {ams} ms', testPartial: 'GitHub {ms} ms · Academic unavailable', testFail: 'Test failed ({stage})',
      trafTotal: 'Accelerated', trafActive: 'Active', trafBytes: 'Proxied traffic', accelHint: 'Acceleration starts automatically with the app. "Restore network" returns system and Git proxies to direct connection; you can re-enable anytime.',
      btnRestore: 'Restore network', btnEnable: 'Enable acceleration', recheck: 'Recheck',
      openFolder: 'Open folder', clearDone: 'Clear finished', dlEmptyTitle: 'No downloads yet', dlEmptySub: 'Files downloaded from GitHub or Release assets appear here. Pause, resume, cancel, or open them anytime.',
      prefsTitle: 'Preferences', languageLabel: 'Interface language', languageSub: 'Switch menus, toolbar, and messages',
      translateLabel: 'Translate GitHub pages', translateSub: 'Translates GitHub UI labels; turn off to restore original English',
      autostartLabel: 'Start at login', autostartSub: 'Starts silently in tray with acceleration on',
      uninstallLabel: 'Uninstall completely', uninstallSub: 'Close the app, restore network settings, clear autostart and caches, and delete the program folder', uninstallBtn: 'Uninstall',
      toastUninstallStarting: 'Starting the uninstaller…', toastUninstallUnavailable: 'Complete uninstall is available in the installed or portable build', toastUninstallFail: 'Uninstall failed: {msg}',
      clearCache: 'Clear cache', openLogs: 'Logs', copyApi: 'Copy URL',
      apiReady: 'Plugin API: ready · 127.0.0.1:{port}', apiChecking: 'Plugin API: checking…', apiUnavailable: 'Plugin API: port in use or unavailable',
      versionLabel: 'GitHub Client v{version}',
      stateProgressing: 'Downloading', statePaused: 'Paused', stateInterrupted: 'Interrupted', stateCompleted: 'Completed', stateCancelled: 'Cancelled',
      actPause: 'Pause', actResume: 'Resume', actCancel: 'Cancel', actRetry: 'Retry', actOpen: 'Open', actReveal: 'Show in folder', actRemove: 'Remove', dlRetryHint: 'Retry available',
      toastAccelOn: 'Acceleration enabled: system proxy and browser session now use the fast path', toastAccelOff: 'Network restored: system and Git proxies are back to direct',
      toastToggleFail: 'Action failed: {msg}', toastRestoreFail: 'Restore failed: {msg}',
      toastCacheCleared: 'Browser cache cleared', toastLangZh: '界面语言已切换为中文', toastLangEn: 'Interface language switched to English',
      toastAutostartOn: 'Start at login enabled', toastAutostartOff: 'Start at login disabled',
      toastDlStarted: 'Download started: {name}', toastDlCompleted: 'Download complete: {name}', toastDlInterrupted: 'Download interrupted: {name}', toastDlCancelled: 'Download cancelled: {name}',
      toastApiCopied: 'Plugin API URL copied: {url}', toastSelftestOk: 'Connectivity OK: {text}', toastSelftestPartial: 'GitHub reachable, academic site unavailable: {text}', toastSelftestFail: 'Connectivity test failed: {text}',
      toastCoreWarn: 'Accelerator core unavailable (port may be in use); browsing in direct mode', toastActionFail: 'Action failed: {msg}', toastNothingDone: 'Nothing finished to clear', toastDone: 'Done',
    },
  };

  const S = {
    lang: 'zh', translateEnabled: true, boot: null, coreInfo: null, coreReady: false, control: null, accel: null, accelBusy: false,
    downloads: [], dlById: new Map(), dlInitialized: false, webview: null, webviewReady: false, webviewCreated: false,
    currentUrl: 'https://github.com/', pageTitle: '', pendingUrl: null, translatorSource: '', startupStep: 1, startupTimer: null,
    autostart: false, zoom: 1, findQuery: '', toastSeq: 0, pollTimer: null, coreWarnShown: false,
    hasContent: false, slowTimer: null, slowShown: false, mainHttpError: 0, recoverTimer: null, recoverAttempts: 0, lastSilentTest: 0,
  };

  function t(key, vars) {
    const table = I18N[S.lang] || I18N.zh;
    let s = table[key] != null ? table[key] : (I18N.zh[key] != null ? I18N.zh[key] : key);
    if (vars) for (const k of Object.keys(vars)) s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
    return s;
  }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------------- DOM 引用 ----------------
  const dom = {};
  function cacheDom() {
    const ids = ['app', 'brandTitle', 'btnBack', 'btnForward', 'btnReload', 'reloadIcon', 'btnHome', 'addressForm', 'addressInput', 'btnGo',
      'btnTranslate', 'translatePillText', 'accelChip', 'accelChipText', 'btnDownloads', 'dlBadge', 'btnLang', 'btnSidebar',
      'browserPane', 'loadBar', 'findBar', 'findInput', 'findCount', 'findPrev', 'findNext', 'findClose', 'webviewHost',
      'startupOverlay', 'startupDetail', 'startupSlow', 'btnSlowWait', 'btnSlowRetry', 'btnSlowDirect', 'errorOverlay', 'errorDetail', 'btnRetry', 'btnErrorOpenAccel', 'btnOpenSystem', 'btnErrorDirect', 'sidebar',
      'accelBadge', 'accelOrb', 'accelStatusTitle', 'accelStatusSub', 'stLocal', 'stSystem', 'stGit', 'stNodes', 'testDot', 'testText',
      'btnSelftest', 'trafTotal', 'trafActive', 'trafBytes', 'btnAccelToggle', 'downloadsSection', 'dlCount', 'btnOpenDlDir', 'btnClearDone',
      'downloadsList', 'dlEmpty', 'langSeg', 'toggleTranslate', 'toggleAutostart', 'btnUninstall', 'versionText', 'btnClearCache', 'btnOpenLogs',
      'apiRow', 'apiDot', 'apiText', 'btnCopyApi', 'toastHost'];
    for (const id of ids) dom[id] = document.getElementById(id);
  }

  // ---------------- Toast ----------------
  function toast(message, type = 'info', duration = 3200) {
    if (!dom.toastHost || !message) return;
    const el = document.createElement('div');
    el.className = `toast ${type || ''}`.trim();
    el.textContent = message;
    dom.toastHost.appendChild(el);
    while (dom.toastHost.children.length > 4) dom.toastHost.removeChild(dom.toastHost.firstChild);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, duration);
  }

  // ---------------- 格式化 ----------------
  function formatBytes(n) {
    n = Number(n) || 0;
    if (n <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let i = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
    const v = n / Math.pow(1024, i);
    return `${i === 0 ? Math.round(v) : (v >= 100 ? Math.round(v) : v.toFixed(1))} ${units[i]}`;
  }
  function formatSpeed(bps) {
    bps = Number(bps) || 0;
    if (bps <= 0) return '0 B/s';
    if (bps < 1024) return `${Math.round(bps)} B/s`;
    if (bps < 1024 * 1024) return `${(bps / 1024).toFixed(1)} KB/s`;
    return `${(bps / (1024 * 1024)).toFixed(2)} MB/s`;
  }
  function formatCount(n) {
    n = Number(n) || 0;
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 10000) return (n / 1000).toFixed(1) + 'k';
    return String(n);
  }
  function formatTime(ts) {
    try {
      return new Date(ts).toLocaleString(S.lang === 'zh' ? 'zh-CN' : 'en-US', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
    } catch (_) { return ''; }
  }

  // ---------------- 语言 / 静态文本 ----------------
  function applyLanguage(lang) {
    if (!I18N[lang]) lang = 'zh';
    S.lang = lang;
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = S.pageTitle ? `${S.pageTitle} — ${t('appName')}` : t('appName');
    $$('[data-i18n]').forEach((el) => { const v = t(el.dataset.i18n); if (v != null) el.textContent = v; });
    $$('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    $$('[data-i18n-title]').forEach((el) => {
      const v = t(el.dataset.i18nTitle); el.title = v;
      if (el.hasAttribute('aria-label')) el.setAttribute('aria-label', v);
    });
    dom.btnLang.textContent = lang === 'zh' ? 'EN' : '中文';
    dom.btnLang.title = t('langSwitchTitle');
    $$('#langSeg button').forEach((b) => b.classList.toggle('active', b.dataset.lang === lang));
    updateStartupDetail();
    updateTranslateUI();
    updateVersionText();
    updateApiUI(S.control);
    updateAutostartUI(S.autostart);
    renderAccel();
    renderDownloads();
  }
  function updateVersionText() {
    const v = (S.boot && S.boot.version) || '3.0.0';
    dom.versionText.textContent = t('versionLabel', { version: v });
  }
  function updateDocTitle() {
    document.title = S.pageTitle ? `${S.pageTitle} — ${t('appName')}` : t('appName');
  }

  function updateTranslateUI() {
    const on = !!S.translateEnabled;
    dom.btnTranslate.classList.toggle('on', on);
    dom.translatePillText.textContent = t(on ? 'translateOn' : 'translateOff');
    dom.btnTranslate.title = t('translateTitle');
    dom.toggleTranslate.setAttribute('aria-checked', on ? 'true' : 'false');
  }
  function updateAutostartUI(on) {
    S.autostart = !!on;
    dom.toggleAutostart.setAttribute('aria-checked', S.autostart ? 'true' : 'false');
  }
  function updateApiUI(control) {
    if (control) S.control = control;
    const c = S.control || { ok: false, port: 17892, error: null };
    dom.apiDot.className = 'api-dot ' + (c.ok ? 'ok' : 'err');
    dom.apiText.textContent = c.ok ? t('apiReady', { port: c.port }) : (c.error === 'PORT_IN_USE' ? t('apiUnavailable') : t('apiUnavailable'));
    dom.apiRow.title = c.ok ? `http://127.0.0.1:${c.port}` : (c.error || '');
    dom.btnCopyApi.disabled = !c.ok;
  }

  // ---------------- 启动动画 / 核心就绪 ----------------
  function updateStartupDetail() {
    if (!dom.startupDetail) return;
    if (S.slowShown) return;
    if (S.coreInfo && S.coreInfo.noAccel) {
      dom.startupDetail.textContent = t('startupNoAccel');
      $$('.startup-steps .step').forEach((s, i) => { s.classList.toggle('active', i === 0); s.classList.toggle('done', i === 0); });
      return;
    }
    const step = ((S.startupStep - 1) % 3) + 1;
    const key = ['startupStep1', 'startupStep2', 'startupStep3'][step - 1];
    dom.startupDetail.textContent = t(key);
    $$('.startup-steps .step').forEach((s, i) => {
      const n = i + 1;
      s.classList.toggle('active', n === step);
      s.classList.toggle('done', n < step);
    });
  }
  function startStartupAnimation() {
    if (S.startupTimer) clearInterval(S.startupTimer);
    S.startupStep = 1; updateStartupDetail();
    S.startupTimer = setInterval(() => {
      if (S.coreReady) { clearInterval(S.startupTimer); S.startupTimer = null; return; }
      S.startupStep = (S.startupStep % 3) + 1;
      updateStartupDetail();
    }, 850);
  }
  function clearSlowTimer() {
    if (S.slowTimer) { clearTimeout(S.slowTimer); S.slowTimer = null; }
  }
  function armSlowTimer(ms = 10000) {
    clearSlowTimer();
    if (S.hasContent) return;
    S.slowTimer = setTimeout(() => {
      S.slowTimer = null;
      if (S.hasContent || !S.webview || !S.webviewCreated) return;
      // 只有仍在加载且没有内容时才提示“连接较慢”
      let loading = true;
      try { loading = S.webview.isLoading(); } catch (_) {}
      if (!loading) return;
      showSlowNotice();
    }, ms);
  }
  function showSlowNotice() {
    S.slowShown = true;
    dom.startupOverlay.classList.add('slow');
    dom.startupOverlay.hidden = false;
    dom.startupDetail.textContent = t('slowTitle');
    const steps = dom.startupOverlay.querySelector('.startup-steps');
    if (steps) steps.hidden = true;
    if (dom.startupSlow) dom.startupSlow.hidden = false;
  }
  function hideSlowNotice(keepOverlay = true) {
    S.slowShown = false;
    dom.startupOverlay.classList.remove('slow');
    if (dom.startupSlow) dom.startupSlow.hidden = true;
    const steps = dom.startupOverlay.querySelector('.startup-steps');
    if (steps) steps.hidden = false;
    if (!keepOverlay) dom.startupOverlay.hidden = true;
    updateStartupDetail();
  }
  function forceReloadInitial() {
    S.slowShown = false;
    S.mainHttpError = 0;
    clearRecovery();
    hideError();
    dom.loadBar.classList.remove('active');
    dom.startupOverlay.hidden = false;
    dom.startupOverlay.classList.remove('slow');
    if (dom.startupSlow) dom.startupSlow.hidden = true;
    const steps = dom.startupOverlay.querySelector('.startup-steps');
    if (steps) steps.hidden = false;
    startStartupAnimation();
    if (S.webview) {
      try { S.webview.stop(); } catch (_) {}
      try {
        const p = S.webview.loadURL(S.currentUrl);
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (_) { try { S.webview.src = S.currentUrl; } catch (_) {} }
    }
    dom.loadBar.classList.add('active');
    armSlowTimer(10000);
  }
  async function slowGoDirect() {
    if (S.accelBusy) return;
    S.accelBusy = true;
    if (dom.btnSlowDirect) dom.btnSlowDirect.disabled = true;
    dom.startupDetail.textContent = t('slowGoingDirect');
    try {
      const st = await client.accelOff();
      if (st) updateAccel(st);
      S.accelBusy = false;
      toast(t('toastAccelOff'), 'ok');
      forceReloadInitial();
    } catch (e) {
      S.accelBusy = false;
      toast(t('toastActionFail', { msg: e.message }), 'err');
      hideSlowNotice(true);
    } finally {
      if (dom.btnSlowDirect) dom.btnSlowDirect.disabled = false;
      S.accelBusy = false; renderAccel();
    }
  }
  function hideStartup() {
    dom.startupOverlay.hidden = true;
    dom.startupOverlay.classList.remove('slow');
    if (dom.startupSlow) dom.startupSlow.hidden = true;
    const steps = dom.startupOverlay.querySelector('.startup-steps');
    if (steps) steps.hidden = false;
    S.slowShown = false;
    clearSlowTimer();
    if (S.startupTimer) { clearInterval(S.startupTimer); S.startupTimer = null; }
  }
  function clearRecovery() {
    if (S.recoverTimer) { clearTimeout(S.recoverTimer); S.recoverTimer = null; }
    S.recoverAttempts = 0;
  }
  // 线路临时不可用（HTTP 502 / 连接失败）时，后台每隔几秒静默自检一次；一旦 GitHub 恢复就自动刷新页面
  function scheduleRecovery() {
    if (S.recoverTimer) return;
    if (S.recoverAttempts >= 5) return;
    S.recoverAttempts++;
    const attempt = S.recoverAttempts;
    if (dom.errorDetail && S.mainHttpError) {
      dom.errorDetail.textContent = t('errorDetail', { desc: t('errHttp'), code: S.mainHttpError, url: S.currentUrl || '' }) + '\n' + t('recovering', { n: attempt });
    }
    S.recoverTimer = setTimeout(async () => {
      S.recoverTimer = null;
      if (!dom.errorOverlay || dom.errorOverlay.hidden) return;
      try {
        const r = await client.selftest();
        if (r && r.accel) updateAccel(r.accel);
        const ok = r && r.ok !== false && r.result && r.result.ok;
        if (ok && dom.errorOverlay && !dom.errorOverlay.hidden) {
          clearRecovery();
          S.mainHttpError = 0;
          hideError();
          safeLoad(S.currentUrl || 'https://github.com/');
          return;
        }
      } catch (_) {}
      if (dom.errorOverlay && !dom.errorOverlay.hidden) scheduleRecovery();
    }, 6000);
  }
  function showError(desc, code, url) {
    dom.errorDetail.textContent = t('errorDetail', { desc: desc || 'LOAD_FAILED', code: code != null ? code : '', url: url || S.currentUrl || '' });
    dom.errorOverlay.hidden = false;
    dom.loadBar.classList.remove('active');
  }
  function hideError() { dom.errorOverlay.hidden = true; }

  function onCoreReady(payload) {
    if (!payload) return;
    S.coreInfo = { coreStarted: !!payload.coreStarted, coreError: payload.coreError || null, noAccel: !!payload.noAccel };
    if (payload.accel) updateAccel(payload.accel);
    if (payload.control) updateApiUI(payload.control);
    if (typeof payload.translateEnabled === 'boolean' && payload.translateEnabled !== S.translateEnabled) {
      S.translateEnabled = payload.translateEnabled; updateTranslateUI();
    }
    if (typeof payload.language === 'string' && payload.language !== S.lang) applyLanguage(payload.language);
    if (payload.version) { if (!S.boot) S.boot = {}; S.boot.version = payload.version; updateVersionText(); }
    if (!S.coreReady) {
      S.coreReady = true;
      renderAccel();
      hideStartup();
      if (!S.webviewCreated) {
        S.webviewCreated = true;
        createWebview(S.pendingUrl || S.currentUrl || 'https://github.com/');
      }
      if (!payload.coreStarted && !payload.noAccel && !S.coreWarnShown) {
        S.coreWarnShown = true;
        toast(t('toastCoreWarn'), 'warn', 5000);
      }
    }
  }

  // ---------------- Webview ----------------
  function createWebview(url) {
    const wv = document.createElement('webview');
    wv.className = 'gh-webview';
    wv.setAttribute('partition', 'persist:github');
    wv.setAttribute('allowpopups', '');
    wv.src = url;
    bindWebview(wv);
    dom.webviewHost.appendChild(wv);
    S.webview = wv;
    S.webviewReady = false;
    S.hasContent = false;
    S.currentUrl = url;
    S.mainHttpError = 0;
    if (document.activeElement !== dom.addressInput) dom.addressInput.value = url;
    dom.loadBar.classList.add('active');
    armSlowTimer(10000);
  }
  function realUrlOf(wv) {
    try {
      const u = wv.getURL();
      // 失败时 Chromium 会跳到 chrome-error://chromewebdata/，不能被当成“内容已加载”
      if (!u || u === 'about:blank' || !/^https?:\/\//i.test(u)) return '';
      return u;
    } catch (_) { return ''; }
  }
  function markContentLoaded(url) {
    if (S.mainHttpError) return; // 主文档返回了 HTTP 错误码 / 网关错误，不能当成功页面
    if (!url || url === 'about:blank' || !/^https?:\/\//i.test(url)) return;
    S.hasContent = true;
    S.currentUrl = url;
    clearRecovery();
    hideStartup();
    hideError();
    updateNav();
    maybeRefreshSelftest();
  }
  // 页面成功加载后，如果侧栏“连通性检测”还停留在之前的失败结果，静默重测一次把红字刷新为实际状态
  function maybeRefreshSelftest() {
    const r = S.accel && S.accel.test && S.accel.test.result;
    if (!r || r.ok || (S.accel.test && S.accel.test.running)) return;
    const now = Date.now();
    if (now - S.lastSilentTest < 12000) return;
    S.lastSilentTest = now;
    setTimeout(async () => {
      try {
        const res = await client.selftest();
        if (res && res.accel) updateAccel(res.accel);
      } catch (_) {}
    }, 1200);
  }
  function bindWebview(wv) {
    wv.addEventListener('did-start-loading', () => {
      dom.loadBar.classList.add('active');
      updateNav();
      updateReloadTitle(true);
      if (!S.hasContent) armSlowTimer(S.slowShown ? 15000 : 10000);
    });
    wv.addEventListener('did-stop-loading', () => {
      dom.loadBar.classList.remove('active');
      updateNav();
      updateReloadTitle(false);
      if (!S.hasContent) clearSlowTimer();
    });
    wv.addEventListener('dom-ready', () => {
      S.webviewReady = true;
      dom.loadBar.classList.remove('active');
      updateNav();
      if (S.mainHttpError) return; // 502 等错误页：保留错误浮层，不注入翻译
      const url = realUrlOf(wv);
      if (url) {
        markContentLoaded(url);
        if (document.activeElement !== dom.addressInput) dom.addressInput.value = url;
        injectTranslator();
      }
    });
    wv.addEventListener('did-finish-load', () => {
      if (S.mainHttpError) return;
      const url = realUrlOf(wv);
      if (url) markContentLoaded(url);
    });
    wv.addEventListener('did-navigate', (e) => {
      if (!e.url || e.url === 'about:blank') return;
      // 本地代理在上游未连上时会返回 HTTP 502（此时不会触发 did-fail-load），必须当作失败处理
      const code = Number(e.httpResponseCode || 0);
      if (code >= 500) {
        S.mainHttpError = code;
        clearSlowTimer();
        dom.loadBar.classList.remove('active');
        hideStartup();
        showError(t('errHttp'), code, e.url);
        scheduleRecovery();
        return;
      }
      S.mainHttpError = 0;
      markContentLoaded(e.url);
      if (document.activeElement !== dom.addressInput) dom.addressInput.value = e.url;
    });
    wv.addEventListener('did-navigate-in-page', (e) => {
      if (e.isMainFrame === false) return;
      if (e.url) {
        S.currentUrl = e.url;
        if (document.activeElement !== dom.addressInput) dom.addressInput.value = e.url;
      }
      updateNav();
    });
    wv.addEventListener('page-title-updated', (e) => {
      if (e && e.title) { S.pageTitle = e.title; updateDocTitle(); }
    });
    wv.addEventListener('page-favicon-updated', () => {});
    wv.addEventListener('did-fail-load', (e) => {
      if (e.isMainFrame === false) return;
      if (e.errorCode === -3 || e.errorDescription === 'ERR_ABORTED') return;
      const url = e.validatedURL || S.currentUrl;
      if (!url || url === 'about:blank') return;
      S.mainHttpError = e.errorCode || -1;
      clearSlowTimer();
      dom.loadBar.classList.remove('active');
      hideStartup();
      showError(e.errorDescription || t('errNoRoute'), e.errorCode, url);
      scheduleRecovery();
    });
    wv.addEventListener('did-finish-load', () => { clearSlowTimer(); });
    wv.addEventListener('found-in-page', (e) => {
      const r = e.result || {};
      if (r.matches != null) dom.findCount.textContent = `${r.activeMatchOrdinal || 0}/${r.matches}`;
    });
    wv.addEventListener('render-process-gone', () => {
      showError('RENDERER_GONE', '', S.currentUrl);
    });
  }
  function updateReloadTitle(loading) {
    const title = t(loading ? 'stopTitle' : 'reloadTitle');
    dom.btnReload.title = title; dom.btnReload.setAttribute('aria-label', title);
  }
  function updateNav() {
    const wv = S.webview;
    let back = false, fwd = false, loading = false;
    if (wv && S.webviewReady) {
      try { back = wv.canGoBack(); fwd = wv.canGoForward(); loading = wv.isLoading(); } catch (_) {}
    }
    dom.btnBack.disabled = !back;
    dom.btnForward.disabled = !fwd;
    updateReloadTitle(loading);
  }
  function safeLoad(url) {
    if (!S.webview) { S.pendingUrl = url; return; }
    S.mainHttpError = 0;
    clearRecovery();
    hideError();
    if (S.webviewReady) {
      try {
        const p = S.webview.loadURL(url);
        if (p && typeof p.catch === 'function') p.catch((e) => { if (!/-3|ERR_ABORTED/i.test(String(e))) console.warn('loadURL', e); });
      } catch (_) { try { S.webview.src = url; } catch (_) {} }
    } else {
      S.pendingUrl = url;
      try { S.webview.src = url; } catch (_) {}
    }
    if (!S.hasContent) armSlowTimer(10000);
    dom.loadBar.classList.add('active');
  }
  function navigateClientUrl(url) {
    S.currentUrl = url;
    if (document.activeElement !== dom.addressInput) dom.addressInput.value = url;
    safeLoad(url);
  }
  function goBack() { if (S.webview && S.webviewReady) { try { if (S.webview.canGoBack()) S.webview.goBack(); } catch (_) {} } }
  function goForward() { if (S.webview && S.webviewReady) { try { if (S.webview.canGoForward()) S.webview.goForward(); } catch (_) {} } }
  function reloadOrStop() {
    if (!S.webview) return;
    if (!S.webviewReady) { if (S.webview.src) { try { S.webview.src = S.currentUrl; } catch (_) {} } return; }
    try {
      if (S.webview.isLoading()) S.webview.stop();
      else { hideError(); S.webview.reload(); }
    } catch (_) {}
  }
  async function navigateFromInput(raw) {
    try {
      const url = await client.normalizeUrl(raw);
      dom.addressInput.blur();
      navigateClientUrl(url);
    } catch (e) { toast(t('toastActionFail', { msg: e.message }), 'err'); }
  }

  // ---------------- 翻译注入 ----------------
  async function injectTranslator() {
    if (!S.webview || !S.webviewReady) return;
    if (!S.translatorSource) {
      try { S.translatorSource = client.getTranslatorSource(); } catch (_) { S.translatorSource = ''; }
    }
    if (!S.translatorSource) return;
    const want = !!S.translateEnabled;
    const code = S.translatorSource + `\n;(function(){ try { var t = window.__ghTranslate; if (!t) return { error: 'NO_TRANSLATOR' }; return ${want ? 't.enable()' : 't.disable()'}; } catch (e) { return { error: String(e) }; } })()`;
    try {
      const res = await S.webview.executeJavaScript(code, true);
      client.reportTranslateState({ enabled: want, stats: res }).catch(() => {});
    } catch (e) { console.warn('翻译注入失败', e); }
  }
  async function applyPageTranslate(want) {
    if (!S.webview || !S.webviewReady) return;
    const code = `(function(){ try { var t = window.__ghTranslate; if (!t) return null; return ${want ? 't.enable()' : 't.disable()'}; } catch (e) { return { error: String(e) }; } })()`;
    try {
      const res = await S.webview.executeJavaScript(code, true);
      if (res === null) { await injectTranslator(); return; }
      client.reportTranslateState({ enabled: want, stats: res }).catch(() => {});
    } catch (e) { console.warn('切换翻译失败', e); }
  }
  async function toggleTranslate(want) {
    const next = typeof want === 'boolean' ? want : !S.translateEnabled;
    S.translateEnabled = next;
    updateTranslateUI();
    try {
      const res = await client.setTranslate(next);
      if (res && typeof res.translateEnabled === 'boolean') S.translateEnabled = res.translateEnabled;
    } catch (_) {}
    updateTranslateUI();
    await applyPageTranslate(S.translateEnabled);
  }

  // ---------------- 加速状态 ----------------
  function updateAccel(acc) {
    if (!acc) return;
    S.accel = acc;
    // 报错浮层期间连通性检测恢复通过：自动重新加载当前页面
    const r = acc.test && acc.test.result;
    if (S.mainHttpError && r && r.ok && !(acc.test && acc.test.running) && dom.errorOverlay && !dom.errorOverlay.hidden) {
      clearRecovery();
      S.mainHttpError = 0;
      hideError();
      safeLoad(S.currentUrl || 'https://github.com/');
    }
    renderAccel();
  }
  function accelSystemOn(a) {
    return !!(a && a.system && a.system.enable && String(a.system.server || '').toLowerCase().includes('127.0.0.1:17890'));
  }
  function accelGitOn(a) {
    const g = a && a.git;
    if (!g) return false;
    return String(g.https || g.http || '').includes('17890');
  }
  function deriveAccelView(a) {
    const coreOk = !!(a && a.coreStarted && a.ok !== false);
    const proxyRunning = !!(a && a.proxy && a.proxy.running);
    if (a && a.noAccel && !coreOk) return { tone: 'off', badge: t('badgeNoAccel'), title: t('titleNoAccel'), sub: t('subNoAccel'), chip: t('chipDirect') };
    // 核心还在启动中（尚未收到 core-ready）：显示“启动中”，不要误报“不可用”
    if (!S.coreReady && !a.noAccel) {
      const portErr = a.coreError === 'CORE_PORT_IN_USE';
      if (portErr) return { tone: 'err', badge: t('badgeErr'), title: t('titleErr'), sub: t('subPortInUse'), chip: t('chipErr') };
      return { tone: 'busy', badge: t('badgeBusy'), title: t('titleStarting'), sub: t('subStarting'), chip: t('chipBusy') };
    }
    if (!coreOk) {
      const sub = a && a.coreError === 'CORE_PORT_IN_USE' ? t('subPortInUse') : t('subErr');
      return { tone: 'err', badge: t('badgeErr'), title: t('titleErr'), sub, chip: t('chipErr') };
    }
    if (S.accelBusy) return { tone: 'busy', badge: t('badgeBusy'), title: t('titleBusy'), sub: t('subBusy'), chip: t('chipBusy') };
    if (a.pending && coreOk) return { tone: 'busy', badge: t('badgeBusy'), title: t('titleAttaching'), sub: t('subAttaching'), chip: t('chipBusy') };
    if (a.accelerating && proxyRunning) return { tone: 'on', badge: t('badgeOn'), title: t('titleOn'), sub: t('subOn'), chip: t('chipOn') };
    if (accelSystemOn(a) && !proxyRunning) return { tone: 'err', badge: t('badgeErr'), title: t('titleProxyDown'), sub: t('subProxyDown'), chip: t('chipErr') };
    return { tone: 'off', badge: t('badgeOff'), title: t('titleOff'), sub: t('subOff'), chip: t('chipOff') };
  }
  function renderAccel() {
    if (!dom.accelBadge) return;
    const a = S.accel;
    if (!a) {
      dom.accelChip.className = 'status-chip busy';
      dom.accelChipText.textContent = t('chipBusy');
      dom.accelStatusTitle.textContent = t('titleBusy');
      dom.accelStatusSub.textContent = t('subBusy');
      dom.btnAccelToggle.disabled = true;
      return;
    }
    const view = deriveAccelView(a);
    dom.accelBadge.textContent = view.badge;
    dom.accelBadge.className = `mini-badge state-${view.tone}`;
    dom.accelOrb.className = `accel-orb ${view.tone}`;
    dom.accelStatusTitle.textContent = view.title;
    dom.accelStatusSub.textContent = view.sub;
    dom.accelChip.className = `status-chip ${view.tone}`;
    dom.accelChipText.textContent = view.chip;
    dom.accelChip.title = `${t('accelChipTitle')}：${view.title}`;

    const proxyRunning = !!(a.proxy && a.proxy.running);
    const sysOn = accelSystemOn(a);
    const gitOn = accelGitOn(a);
    const coreOk = !!(a.coreStarted && a.ok !== false);
    dom.stLocal.textContent = proxyRunning ? t('valRunning') : t('valStopped');
    dom.stLocal.className = 'status-val ' + (proxyRunning ? 'ok' : (coreOk ? 'off' : 'off'));
    dom.stLocal.title = `${(a.proxy && a.proxy.host) || '127.0.0.1'}:${(a.proxy && a.proxy.port) || 17890}`;
    dom.stSystem.textContent = sysOn ? t('valActive') : t('valOff');
    dom.stSystem.className = 'status-val ' + (sysOn ? 'ok' : 'off');
    dom.stSystem.title = sysOn ? String(a.system.server) : '';
    dom.stGit.textContent = gitOn ? t('valSet') : t('valUnset');
    dom.stGit.className = 'status-val ' + (gitOn ? 'ok' : 'off');
    dom.stGit.title = gitOn ? String((a.git && (a.git.https || a.git.http)) || '') : '';
    const nodes = Array.isArray(a.nodes) ? a.nodes : [];
    dom.stNodes.textContent = nodes.length ? t('valNodes', { n: nodes.length }) : t('valEmpty');
    dom.stNodes.className = 'status-val ' + (nodes.length ? 'ok' : 'off');
    dom.stNodes.title = nodes.map((n) => `${n.host} → ${n.ip || '?'} · ${n.ms || '?'}ms${n.ok === false ? ' ✗' : ''}`).join('\n');

    // 连通性检测
    const test = a.test || {};
    const r = test.result;
    dom.testDot.className = 'test-dot';
    dom.testText.title = '';
    if (test.running) {
      dom.testDot.className = 'test-dot spin';
      dom.testText.textContent = t('testRunning');
    } else if (!r) {
      dom.testText.textContent = t('testIdle');
    } else if (r.ok) {
      const acOk = r.academic && r.academic.ok;
      dom.testDot.className = 'test-dot ' + (acOk ? 'ok' : 'warn');
      dom.testText.textContent = acOk ? t('testOk', { ms: Math.round(r.ms || 0), ams: Math.round(r.academic.ms || 0) }) : t('testPartial', { ms: Math.round(r.ms || 0) });
    } else {
      dom.testDot.className = 'test-dot err';
      dom.testText.textContent = t('testFail', { stage: r.stage || 'FAIL' });
      dom.testText.title = r.error || '';
    }
    dom.btnSelftest.disabled = S.accelBusy || !coreOk || !!test.running;

    // 流量
    const st = a.stats || {};
    dom.trafTotal.textContent = formatCount(st.total);
    dom.trafActive.textContent = formatCount(st.active);
    dom.trafBytes.textContent = formatBytes((st.bytesDown || 0) + (st.bytesUp || 0));
    dom.trafBytes.title = `${formatBytes(st.bytesDown || 0)} ↓ / ${formatBytes(st.bytesUp || 0)} ↑`;

    // 主按钮
    const needRestore = sysOn || (coreOk && !!a.accelerating);
    const canToggle = coreOk || sysOn;
    dom.btnAccelToggle.disabled = S.accelBusy || !canToggle || !!a.pending;
    dom.btnAccelToggle.textContent = S.accelBusy ? t('badgeBusy') : (needRestore ? t('btnRestore') : t('btnEnable'));
    dom.btnAccelToggle.className = 'btn btn-block ' + (needRestore ? 'btn-warn' : 'btn-primary');
  }
  async function handleAccelToggle() {
    if (S.accelBusy) return;
    const a = S.accel || {};
    if (a.pending) { pollAccelOnce(); return; }
    const coreOk = !!(a.coreStarted && a.ok !== false);
    const needRestore = accelSystemOn(a) || (coreOk && !!a.accelerating);
    S.accelBusy = true; renderAccel();
    try {
      const st = needRestore ? await client.accelOff() : await client.accelOn();
      if (st) updateAccel(st);
      if (st && st.ok !== false) {
        if (needRestore) toast(t('toastAccelOff'), 'ok');
        else if (st.accelerating) toast(t('toastAccelOn'), 'ok');
        else toast(t('toastToggleFail', { msg: st.error || 'UNKNOWN' }), 'err');
      } else {
        toast(t(needRestore ? 'toastRestoreFail' : 'toastToggleFail', { msg: (st && st.error) || 'UNKNOWN' }), 'err');
      }
    } catch (e) {
      toast(t('toastToggleFail', { msg: e.message }), 'err');
      try { const r = await client.getAccelStatus(); if (r && r.accel) updateAccel(r.accel); } catch (_) {}
    } finally {
      S.accelBusy = false; renderAccel();
      // 稍后拉一次真实状态（系统代理刷新有毫秒级延迟）
      setTimeout(pollAccelOnce, 500);
    }
  }
  async function handleSelftest() {
    if (!S.accel || S.accelBusy) return;
    if (S.accel.test) S.accel.test.running = true;
    renderAccel();
    try {
      const res = await client.selftest();
      if (res && res.accel) updateAccel(res.accel);
      if (!res || res.ok === false) { toast(t('toastSelftestFail', { text: (res && res.error) || 'CORE_NOT_STARTED' }), 'err'); return; }
      const r = res.result || {};
      if (r.ok) {
        const acOk = r.academic && r.academic.ok;
        const text = acOk ? t('testOk', { ms: Math.round(r.ms || 0), ams: Math.round(r.academic.ms || 0) }) : t('testPartial', { ms: Math.round(r.ms || 0) });
        toast(t(acOk ? 'toastSelftestOk' : 'toastSelftestPartial', { text }), acOk ? 'ok' : 'warn', 4200);
      } else {
        const text = t('testFail', { stage: r.stage || 'FAIL' });
        toast(t('toastSelftestFail', { text }), 'err', 4500);
      }
    } catch (e) {
      toast(t('toastSelftestFail', { text: e.message }), 'err');
      try { const r = await client.getAccelStatus(); if (r && r.accel) updateAccel(r.accel); } catch (_) {}
    }
  }
  async function pollAccelOnce() {
    if (!S.coreReady) return;
    try {
      const res = await client.getAccelStatus();
      if (res && res.accel) updateAccel(res.accel);
    } catch (_) {}
  }
  function schedulePoll() {
    if (S.pollTimer) clearTimeout(S.pollTimer);
    const running = !!(S.accel && S.accel.test && S.accel.test.running);
    const delay = running ? 700 : 2200;
    S.pollTimer = setTimeout(async () => {
      if (document.visibilityState === 'visible' && !S.accelBusy) await pollAccelOnce();
      schedulePoll();
    }, delay);
  }

  // ---------------- 下载 ----------------
  function updateDownloads(list, initial = false) {
    if (!Array.isArray(list)) list = [];
    const prev = S.dlById || new Map();
    const next = new Map();
    for (const d of list) {
      next.set(d.id, d);
      const p = prev.get(d.id);
      if (!initial && S.dlInitialized) {
        if (!p) toast(t('toastDlStarted', { name: d.filename }), 'info', 2600);
        else if (p.state !== d.state) {
          if (d.state === 'completed') toast(t('toastDlCompleted', { name: d.filename }), 'ok', 3600);
          else if (d.state === 'interrupted') toast(t('toastDlInterrupted', { name: d.filename }), 'warn', 4200);
          else if (d.state === 'cancelled') toast(t('toastDlCancelled', { name: d.filename }), 'info', 2600);
        }
      }
    }
    S.downloads = list.slice().sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
    S.dlById = next;
    S.dlInitialized = true;
    renderDownloads();
  }
  function dlMetaParts(d) {
    const done = formatBytes(d.receivedBytes || 0);
    const total = Number(d.totalBytes) > 0 ? formatBytes(d.totalBytes) : '';
    const sizeText = total ? `${done} / ${total}` : done;
    switch (d.state) {
      case 'progressing': return { left: sizeText, right: d.totalBytes > 0 ? `${Math.min(100, Math.round((d.receivedBytes / d.totalBytes) * 100))}% · ${formatSpeed(d.speed)}` : formatSpeed(d.speed) };
      case 'paused': return { left: sizeText, right: t('statePaused') };
      case 'interrupted': return { left: sizeText, right: t('dlRetryHint') };
      case 'completed': return { left: total || done, right: formatTime(d.startedAt) };
      case 'cancelled': return { left: sizeText, right: t('stateCancelled') };
      default: return { left: sizeText, right: '' };
    }
  }
  function dlActionsFor(d) {
    switch (d.state) {
      case 'progressing': return [['pause', t('actPause'), ''], ['cancel', t('actCancel'), 'danger']];
      case 'paused': return [['resume', t('actResume'), 'primary'], ['cancel', t('actCancel'), 'danger']];
      case 'interrupted': return [['retry', t('actRetry'), 'primary'], ['remove', t('actRemove'), 'danger']];
      case 'completed': return [['open', t('actOpen'), 'primary'], ['reveal', t('actReveal'), ''], ['remove', t('actRemove'), 'danger']];
      case 'cancelled': return [['retry', t('actRetry'), 'primary'], ['remove', t('actRemove'), 'danger']];
      default: return [['remove', t('actRemove'), 'danger']];
    }
  }
  function renderDownloads() {
    if (!dom.downloadsList) return;
    const list = S.downloads || [];
    const active = list.filter((d) => ['progressing', 'paused', 'interrupted'].includes(d.state));
    const running = list.filter((d) => d.state === 'progressing').length;
    if (active.length > 0) {
      dom.dlBadge.hidden = false;
      dom.dlBadge.textContent = String(active.length);
      dom.dlBadge.classList.toggle('active', running > 0);
    } else {
      dom.dlBadge.hidden = true;
    }
    dom.dlCount.hidden = active.length === 0;
    dom.dlCount.textContent = String(active.length);
    const finished = list.some((d) => ['completed', 'cancelled', 'interrupted'].includes(d.state));
    dom.btnClearDone.disabled = !finished;

    if (!list.length) {
      dom.downloadsList.innerHTML = '';
      dom.dlEmpty.hidden = false;
      return;
    }
    dom.dlEmpty.hidden = true;
    const scrollTop = dom.downloadsList.scrollTop;
    const html = list.map((d) => {
      const pct = d.totalBytes > 0 ? Math.max(0, Math.min(100, (d.receivedBytes / d.totalBytes) * 100)) : 0;
      const indeterminate = d.totalBytes <= 0 && d.state === 'progressing';
      const stateLabel = t({ progressing: 'stateProgressing', paused: 'statePaused', interrupted: 'stateInterrupted', completed: 'stateCompleted', cancelled: 'stateCancelled' }[d.state] || 'stateProgressing');
      const meta = dlMetaParts(d);
      const acts = dlActionsFor(d).map(([act, label, cls]) => `<button class="dl-act ${cls}" data-dl-action="${act}" data-dl-id="${esc(d.id)}">${esc(label)}</button>`).join('');
      return `<div class="dl-item ${esc(d.state)}">
        <div class="dl-head"><div class="dl-name" title="${esc(d.savePath || '')}">${esc(d.filename)}</div><span class="dl-state ${esc(d.state)}">${esc(stateLabel)}</span></div>
        <div class="dl-progress"><div class="dl-bar ${indeterminate ? 'indeterminate' : ''}" style="width:${pct.toFixed(1)}%"></div></div>
        <div class="dl-meta"><span>${esc(meta.left)}</span><span>${esc(meta.right)}</span></div>
        <div class="dl-actions">${acts}</div>
      </div>`;
    }).join('');
    dom.downloadsList.innerHTML = html;
    dom.downloadsList.scrollTop = scrollTop;
  }
  async function doDownloadAction(id, action) {
    try {
      const res = await client.downloadAction(id, action);
      if (res && res.downloads) updateDownloads(res.downloads, true);
      if (!res || !res.ok) {
        const err = (res && res.error) || 'UNKNOWN';
        if (err === 'NOT_FOUND') { const l = await client.listDownloads(); updateDownloads(l, true); }
        else toast(t('toastActionFail', { msg: err }), 'err');
      } else if (action === 'clearFinished' && S.downloads.length === 0 && false) { /* noop */ }
      else if (action === 'clearFinished') { /* silent or small toast */ }
      if (action === 'open' && res && !res.ok) toast(t('toastActionFail', { msg: res.error || 'OPEN_FAILED' }), 'err');
    } catch (e) { toast(t('toastActionFail', { msg: e.message }), 'err'); }
  }

  // ---------------- 语言 / 设置交互 ----------------
  async function switchLanguage(lang) {
    if (lang === S.lang) return;
    try {
      const res = await client.setLanguage(lang, false);
      if (res && res.language) {
        S.lang = res.language;
        if (typeof res.translateEnabled === 'boolean') {
          const changed = res.translateEnabled !== S.translateEnabled;
          S.translateEnabled = res.translateEnabled;
          applyLanguage(S.lang);
          if (changed) applyPageTranslate(S.translateEnabled);
        } else applyLanguage(S.lang);
      }
      toast(lang === 'zh' ? t('toastLangZh') : t('toastLangEn'), 'ok', 2200);
    } catch (e) { toast(t('toastActionFail', { msg: e.message }), 'err'); }
  }
  async function handleLangSwitch() {
    await switchLanguage(S.lang === 'zh' ? 'en' : 'zh');
  }
  async function handleUninstall() {
    try {
      const res = await client.uninstall();
      if (!res || res.cancelled) return;
      if (res.ok) { toast(t('toastUninstallStarting'), 'info', 2800); return; }
      const msg = res.error === 'UNINSTALLER_NOT_FOUND' ? t('toastUninstallUnavailable') : t('toastUninstallFail', { msg: res.error || 'UNKNOWN' });
      toast(msg, 'err', 3400);
    } catch (e) { toast(t('toastUninstallFail', { msg: e.message }), 'err'); }
  }
  async function toggleAutostart() {
    const next = !S.autostart;
    try {
      const res = await client.setAutostart(next);
      updateAutostartUI(res && res.enabled);
      toast(t((res && res.enabled) ? 'toastAutostartOn' : 'toastAutostartOff'), 'ok', 2400);
    } catch (e) { toast(t('toastActionFail', { msg: e.message }), 'err'); }
  }

  // ---------------- 侧栏 ----------------
  function ensureSidebar() {
    dom.app.classList.remove('sidebar-collapsed');
    dom.btnSidebar.classList.add('active');
  }
  function toggleSidebar() {
    const collapsed = dom.app.classList.toggle('sidebar-collapsed');
    dom.btnSidebar.classList.toggle('active', !collapsed);
  }
  function showSidebarSection(sel) {
    ensureSidebar();
    const el = $(sel);
    if (el) setTimeout(() => { try { el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {} }, 30);
  }

  // ---------------- 查找栏 ----------------
  function openFindBar() {
    dom.findBar.hidden = false;
    dom.findInput.focus(); dom.findInput.select();
  }
  function closeFindBar() {
    dom.findBar.hidden = true;
    try { if (S.webview && S.webviewReady) S.webview.stopFindInPage('clearSelection'); } catch (_) {}
    dom.findCount.textContent = '0/0'; S.findQuery = '';
  }
  function runFind(forward = true, findNext = false) {
    const q = dom.findInput.value;
    S.findQuery = q;
    if (!q) { try { S.webview && S.webviewReady && S.webview.stopFindInPage('clearSelection'); } catch (_) {} dom.findCount.textContent = '0/0'; return; }
    try { if (S.webview && S.webviewReady) S.webview.findInPage(q, { forward, findNext }); } catch (_) {}
  }
  function setZoom(delta) {
    S.zoom = delta === 0 ? 1 : Math.max(0.5, Math.min(2, +(S.zoom + delta).toFixed(2)));
    try { if (S.webview && S.webviewReady) S.webview.setZoomFactor(S.zoom); } catch (_) {}
    if (delta !== 0) toast(`${Math.round(S.zoom * 100)}%`, 'info', 1200);
  }

  // ---------------- 快捷键 / 主进程事件 ----------------
  function handleShortcut(action) {
    switch (action) {
      case 'focus-address': dom.addressInput.focus(); dom.addressInput.select(); break;
      case 'reload': reloadOrStop(); break;
      case 'back': goBack(); break;
      case 'forward': goForward(); break;
      case 'toggle-downloads': showSidebarSection('#downloadsSection'); break;
      case 'toggle-translate': toggleTranslate(); break;
      case 'find': openFindBar(); break;
      case 'zoom-in': setZoom(0.1); break;
      case 'zoom-out': setZoom(-0.1); break;
      case 'zoom-reset': setZoom(0); break;
      default: break;
    }
  }
  function wireClientEvents() {
    client.on('client:core-ready', onCoreReady);
    client.on('client:accel-status', (payload) => { if (payload) updateAccel(payload); });
    client.on('client:downloads-changed', (list) => updateDownloads(list));
    client.on('client:language-changed', (lang) => { if (lang && lang !== S.lang) applyLanguage(lang); });
    client.on('client:set-translate', (on) => {
      const next = !!on;
      if (next === S.translateEnabled) { updateTranslateUI(); return; }
      S.translateEnabled = next; updateTranslateUI();
      applyPageTranslate(next);
    });
    client.on('client:navigate', (url) => { if (url) navigateClientUrl(url); });
    client.on('client:shortcut', (p) => { if (p && p.action) handleShortcut(p.action); });
  }

  function bindUi() {
    dom.btnBack.addEventListener('click', goBack);
    dom.btnForward.addEventListener('click', goForward);
    dom.btnReload.addEventListener('click', reloadOrStop);
    dom.btnHome.addEventListener('click', () => navigateClientUrl('https://github.com/'));
    dom.addressForm.addEventListener('submit', (e) => { e.preventDefault(); navigateFromInput(dom.addressInput.value); });
    dom.addressInput.addEventListener('focus', () => dom.addressInput.select());
    dom.addressInput.addEventListener('keydown', (e) => { if (e.key === 'Escape') { dom.addressInput.value = S.currentUrl; dom.addressInput.blur(); } });
    dom.btnTranslate.addEventListener('click', () => toggleTranslate());
    dom.btnLang.addEventListener('click', handleLangSwitch);
    dom.btnSidebar.addEventListener('click', toggleSidebar);
    dom.accelChip.addEventListener('click', () => showSidebarSection('.accel-card'));
    dom.btnDownloads.addEventListener('click', () => showSidebarSection('#downloadsSection'));
    dom.btnAccelToggle.addEventListener('click', handleAccelToggle);
    dom.btnSelftest.addEventListener('click', handleSelftest);
    dom.btnRetry.addEventListener('click', () => {
      hideError();
      S.mainHttpError = 0;
      clearRecovery();
      if (S.webview && S.webviewReady) { try { const p = S.webview.reload(); if (p && p.catch) p.catch(() => {}); } catch (_) {} }
      else if (S.webview) { try { S.webview.src = S.currentUrl; } catch (_) {} }
      else { S.pendingUrl = S.currentUrl; if (S.coreReady) { S.webviewCreated = true; createWebview(S.currentUrl); } }
      armSlowTimer(10000);
    });
    if (dom.btnErrorDirect) dom.btnErrorDirect.addEventListener('click', slowGoDirect);
    dom.btnSlowWait.addEventListener('click', () => {
      hideSlowNotice(true);
      dom.startupOverlay.hidden = false;
      armSlowTimer(15000);
    });
    dom.btnSlowRetry.addEventListener('click', () => {
      // 取消当前卡住的连接并重新加载初始页面
      try { if (S.webview && S.webviewReady) S.webview.stop(); } catch (_) {}
      hideError();
      forceReloadInitial();
    });
    dom.btnSlowDirect.addEventListener('click', slowGoDirect);
    dom.btnErrorOpenAccel.addEventListener('click', () => showSidebarSection('.accel-card'));
    dom.btnOpenSystem.addEventListener('click', () => { client.openExternal(S.currentUrl || 'https://github.com/').catch(() => {}); });
    dom.downloadsList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-dl-action]');
      if (!btn) return;
      doDownloadAction(btn.dataset.dlId, btn.dataset.dlAction);
    });
    dom.btnOpenDlDir.addEventListener('click', () => client.openPath('downloads').catch(() => {}));
    dom.btnClearDone.addEventListener('click', () => {
      const finished = S.downloads.some((d) => ['completed', 'cancelled', 'interrupted'].includes(d.state));
      if (!finished) { toast(t('toastNothingDone'), 'info', 1800); return; }
      doDownloadAction('', 'clearFinished');
    });
    $$('#langSeg button').forEach((b) => b.addEventListener('click', () => switchLanguage(b.dataset.lang)));
    dom.toggleTranslate.addEventListener('click', () => toggleTranslate());
    dom.toggleAutostart.addEventListener('click', toggleAutostart);
    if (dom.btnUninstall) dom.btnUninstall.addEventListener('click', handleUninstall);
    dom.btnClearCache.addEventListener('click', async () => {
      try { await client.clearCache(); toast(t('toastCacheCleared'), 'ok', 2200); } catch (e) { toast(t('toastActionFail', { msg: e.message }), 'err'); }
    });
    dom.btnOpenLogs.addEventListener('click', () => client.openPath('logs').catch(() => {}));
    dom.btnCopyApi.addEventListener('click', async () => {
      if (!S.control || !S.control.ok) return;
      const url = `http://127.0.0.1:${S.control.port}`;
      try { await client.copyText(url); toast(t('toastApiCopied', { url }), 'ok', 2800); } catch (_) {}
    });

    // 查找栏
    let findTimer = null;
    dom.findInput.addEventListener('input', () => {
      if (findTimer) clearTimeout(findTimer);
      findTimer = setTimeout(() => runFind(true, false), 160);
    });
    dom.findInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); runFind(!e.shiftKey, true); }
      else if (e.key === 'Escape') { e.preventDefault(); closeFindBar(); }
    });
    dom.findNext.addEventListener('click', () => runFind(true, true));
    dom.findPrev.addEventListener('click', () => runFind(false, true));
    dom.findClose.addEventListener('click', closeFindBar);
  }

  // ---------------- 启动 ----------------
  async function boot() {
    cacheDom();
    bindUi();
    applyLanguage('zh');
    startStartupAnimation();
    wireClientEvents();
    try {
      const b = await client.getBootstrap();
      if (b) {
        S.boot = b;
        S.lang = b.language || 'zh';
        S.translateEnabled = b.translateEnabled !== false;
        S.control = b.control || null;
        S.autostart = !!b.autostart;
        if (b.defaultUrl) S.currentUrl = b.defaultUrl;
        dom.addressInput.value = S.currentUrl;
        applyLanguage(S.lang);
        updateApiUI(S.control);
        updateVersionText();
        updateAutostartUI(S.autostart);
        const dls = await client.listDownloads();
        updateDownloads(dls || [], true);
        updateAccel(await getAccelInitial());
      }
    } catch (e) { console.error('bootstrap 失败', e); }
    schedulePoll();
  }
  async function getAccelInitial() {
    try {
      const res = await client.getAccelStatus();
      return res && res.accel;
    } catch (_) { return null; }
  }

  // 提前探测 bootstrap 以在 core-ready 之前拿到设置
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();