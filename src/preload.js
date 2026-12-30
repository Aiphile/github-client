'use strict';
/* 预加载脚本：只通过 contextBridge 暴露白名单 API，页面与 webview 均拿不到 Node */
const { contextBridge, ipcRenderer } = require('electron');
const fs = require('fs');
const path = require('path');

const ALLOWED_EVENTS = new Set([
  'client:core-ready', 'client:accel-status', 'client:downloads-changed',
  'client:language-changed', 'client:set-translate', 'client:navigate',
  'client:shortcut',
]);

const api = {
  getBootstrap: () => ipcRenderer.invoke('client:get-bootstrap'),
  getAccelStatus: () => ipcRenderer.invoke('client:accel-status'),
  accelOn: () => ipcRenderer.invoke('client:accel-on'),
  accelOff: () => ipcRenderer.invoke('client:accel-off'),
  accelToggle: () => ipcRenderer.invoke('client:accel-toggle'),
  selftest: () => ipcRenderer.invoke('client:accel-selftest'),
  listDownloads: () => ipcRenderer.invoke('client:downloads-list'),
  downloadAction: (id, action, extra) => ipcRenderer.invoke('client:downloads-action', { id, action, ...(extra || {}) }),
  downloadUrl: (url) => ipcRenderer.invoke('client:download-url', url),
  normalizeUrl: (input) => ipcRenderer.invoke('client:normalize-url', input),
  openExternal: (url) => ipcRenderer.invoke('client:open-external', url),
  copyText: (text) => ipcRenderer.invoke('client:copy-text', text),
  setLanguage: (language, keepTranslate) => ipcRenderer.invoke('client:set-language', { language, keepTranslate: !!keepTranslate }),
  setTranslate: (enabled) => ipcRenderer.invoke('client:set-translate', !!enabled),
  reportTranslateState: (state) => ipcRenderer.invoke('client:translate-state', state),
  clearCache: () => ipcRenderer.invoke('client:cache-clear'),
  openPath: (which) => ipcRenderer.invoke('client:open-path', which),
  getAutostart: () => ipcRenderer.invoke('client:get-autostart'),
  setAutostart: (on) => ipcRenderer.invoke('client:set-autostart', !!on),
  quit: () => ipcRenderer.invoke('client:quit'),
  uninstall: () => ipcRenderer.invoke('client:uninstall'),
  minimize: () => ipcRenderer.invoke('client:minimize'),
  maximize: () => ipcRenderer.invoke('client:maximize'),
  toggleDevtools: () => ipcRenderer.invoke('client:devtools'),
  version: () => ipcRenderer.invoke('client:version'),
  getTranslatorSource: () => {
    try { return fs.readFileSync(path.join(__dirname, 'shared', 'translator.js'), 'utf8'); } catch (_) { return ''; }
  },
  on(channel, listener) {
    if (!ALLOWED_EVENTS.has(channel) || typeof listener !== 'function') return () => {};
    const wrapped = (_event, payload) => { try { listener(payload); } catch (e) { console.error(e); } };
    ipcRenderer.on(channel, wrapped);
    return () => ipcRenderer.removeListener(channel, wrapped);
  },
};

contextBridge.exposeInMainWorld('ghClient', Object.freeze(api));