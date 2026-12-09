'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('adguardApi', {
  getState: () => ipcRenderer.invoke('adguard:get-state'),
  updateSettings: (patch) => ipcRenderer.invoke('adguard:update-settings', patch),
  toggleFilter: (filterId, enabled) => ipcRenderer.invoke('adguard:toggle-filter', { filterId, enabled }),
  updateFilters: () => ipcRenderer.invoke('adguard:update-filters'),
  addAllowlist: (domain) => ipcRenderer.invoke('adguard:allowlist-add', domain),
  removeAllowlist: (domain) => ipcRenderer.invoke('adguard:allowlist-remove', domain),
  getLog: () => ipcRenderer.invoke('adguard:get-log'),
  clearLog: () => ipcRenderer.invoke('adguard:clear-log'),
  resetStats: () => ipcRenderer.invoke('adguard:reset-stats'),
  closeWindow: () => ipcRenderer.send('adguard:close-settings'),
  onStateChanged: (cb) => {
    ipcRenderer.on('adguard:state-changed', (_ev, next) => cb(next));
  }
});
