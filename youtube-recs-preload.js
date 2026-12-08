'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ytRecsApi', {
  getInitial: () => ipcRenderer.invoke('yt-recs:get-initial'),
  close: () => ipcRenderer.send('yt-recs:close'),
  toggleDock: () => ipcRenderer.invoke('yt-recs:toggle-dock'),
  refresh: () => ipcRenderer.invoke('yt-recs:refresh'),
  switchTab: (tab) => ipcRenderer.invoke('yt-recs:switch-tab', tab),
  search: (query) => ipcRenderer.invoke('yt-recs:search', query),
  selectChip: (label) => ipcRenderer.invoke('yt-recs:select-chip', label),
  loadMore: () => ipcRenderer.invoke('yt-recs:load-more'),
  playVideo: (item) => ipcRenderer.invoke('yt-recs:play-video', item),
  openLogin: () => ipcRenderer.send('yt-recs:open-login'),

  startResize: (edge) =>
    ipcRenderer.send('window:resize-start', { target: 'ytRecs', edge }),
  updateResize: () =>
    ipcRenderer.send('window:resize-move', { target: 'ytRecs', freeAspect: true }),
  endResize: () => ipcRenderer.send('window:resize-end', { target: 'ytRecs' }),

  onSnapshot: (cb) => {
    ipcRenderer.on('yt-recs:snapshot', (_e, snap) => cb(snap));
  },
  onNowPlaying: (cb) => {
    ipcRenderer.on('yt-recs:now-playing', (_e, info) => cb(info));
  },
  onWindowState: (cb) => {
    ipcRenderer.on('yt-recs:window-state', (_e, next) => cb(next));
  },
  platform: process.platform
});
