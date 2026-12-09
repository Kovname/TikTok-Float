'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('appApi', {
  getState: () => ipcRenderer.invoke('app:get-state'),
  setState: (patch) => ipcRenderer.invoke('app:set-state', patch),
  recordRecentContacts: (contacts) =>
    ipcRenderer.invoke('contacts:record-recent', contacts),
  updateDialogContactsCache: (contacts) =>
    ipcRenderer.send('contacts:update-dialog-cache', contacts),
  sendStealthSendResult: (payload) =>
    ipcRenderer.send('share:stealth-send-result', payload),
  copyText: (text) => ipcRenderer.invoke('app:copy-text', text),

  // Мультиаккаунт (TikTok, Instagram, YouTube)
  addAccount: (payload) => ipcRenderer.invoke('accounts:add', payload),
  switchAccount: (payload) => ipcRenderer.invoke('accounts:switch', payload),
  renameAccount: (payload) => ipcRenderer.invoke('accounts:rename', payload),
  removeAccount: (payload) => ipcRenderer.invoke('accounts:remove', payload),
  updateAccountMeta: (payload) => ipcRenderer.send('accounts:update-meta', payload),
  preparePartition: (partition) => ipcRenderer.invoke('session:prepare-partition', partition),

  minimize: () => ipcRenderer.send('window:minimize'),
  close: () => ipcRenderer.send('window:close'),
  cycleSize: () => ipcRenderer.invoke('window:cycle-size'),
  setPresetSize: (presetId) => ipcRenderer.invoke('window:set-preset', presetId),
  setOrientation: (orientation) => ipcRenderer.invoke('window:set-orientation', orientation),
  scaleWindow: (deltaSteps) => ipcRenderer.invoke('window:scale', deltaSteps),
  startResize: (edge) =>
    ipcRenderer.send('window:resize-start', { target: 'main', edge }),
  updateResize: (freeAspect) =>
    ipcRenderer.send('window:resize-move', { target: 'main', freeAspect }),
  endResize: () => ipcRenderer.send('window:resize-end', { target: 'main' }),
  openExternal: (url) => ipcRenderer.send('app:open-external', url),

  trustedClick: (x, y, webContentsId) =>
    ipcRenderer.invoke('webview:trusted-click', { x, y, webContentsId }),
  trustedKey: (keyCode, webContentsId) =>
    ipcRenderer.invoke('webview:trusted-key', { keyCode, webContentsId }),
  trustedInsertText: (text, webContentsId) =>
    ipcRenderer.invoke('webview:trusted-insert-text', { text, webContentsId }),
  activateFeed: (webContentsId) =>
    ipcRenderer.invoke('webview:activate', { webContentsId }),

  toggleComments: (payload) => ipcRenderer.invoke('comments:toggle', payload),
  openComments: (payload) => ipcRenderer.invoke('comments:open', payload),
  closeComments: () => ipcRenderer.send('comments:close'),
  pushCommentsData: (data) => ipcRenderer.send('comments:data', data),

  toggleMessages: (platform) => ipcRenderer.invoke('messages:toggle', platform),
  openMessages: (platform) => ipcRenderer.invoke('messages:open', platform),
  closeMessages: () => ipcRenderer.send('messages:close'),
  warmDmEngine: () => ipcRenderer.invoke('dm:warm'),
  sendVideoViaDm: (payload) => ipcRenderer.invoke('dm:send-video-fallback', payload),

  // Отдельное окно рекомендаций YouTube
  toggleYtRecs: () => ipcRenderer.invoke('yt-recs:toggle'),
  openYtRecs: () => ipcRenderer.invoke('yt-recs:open'),
  closeYtRecs: () => ipcRenderer.send('yt-recs:close'),
  warmYtRecs: () => ipcRenderer.invoke('yt-recs:warm'),
  pushYtRelated: (payload) => ipcRenderer.send('yt-recs:related-from-player', payload),
  pushYtNowPlaying: (info) => ipcRenderer.send('yt-recs:now-playing', info),

  // Расширения и блокировка рекламы (AdGuard + SponsorBlock)
  setAdGuardEnabled: (enabled) => ipcRenderer.invoke('adguard:update-settings', { enabled: Boolean(enabled) }),
  openAdGuardSettings: () => ipcRenderer.invoke('adguard:open-settings'),
  setSponsorBlockEnabled: (enabled) => ipcRenderer.invoke('sponsorblock:set-enabled', Boolean(enabled)),
  openSponsorBlockSettings: () => ipcRenderer.invoke('sponsorblock:open-settings'),
  openAuthLogin: (platform) => ipcRenderer.invoke('auth:open-login', platform),

  onStateChanged: (callback) => {
    ipcRenderer.on('state:changed', (_event, next) => callback(next));
  },
  onCommentsWindowState: (callback) => {
    ipcRenderer.on('comments:window-state', (_event, next) => callback(next));
  },
  onCommentsAction: (callback) => {
    ipcRenderer.on('comments:action', (_event, action) => callback(action));
  },
  onMessagesWindowState: (callback) => {
    ipcRenderer.on('messages:window-state', (_event, next) => callback(next));
  },
  onMessagesOpenVideo: (callback) => {
    ipcRenderer.on('messages:open-video', (_event, payload) => callback(payload));
  },
  onMessagesOpenStory: (callback) => {
    ipcRenderer.on('messages:open-story', (_event, payload) => callback(payload));
  },
  onMessagesContacts: (callback) => {
    ipcRenderer.on('messages:contacts', (_event, contacts) => callback(contacts));
  },
  onMessagesUnread: (callback) => {
    ipcRenderer.on('messages:unread', (_event, count) => callback(count));
  },
  onMessagesOpenLogin: (callback) => {
    ipcRenderer.on('messages:open-login', (_event, platform) => callback(platform));
  },
  onYtRecsWindowState: (callback) => {
    ipcRenderer.on('yt-recs:window-state', (_event, next) => callback(next));
  },
  onYtRecsPlayVideo: (callback) => {
    ipcRenderer.on('yt-recs:play-video', (_event, item) => callback(item));
  },
  onYtRecsOpenLogin: (callback) => {
    ipcRenderer.on('yt-recs:open-login', () => callback());
  },
  onAuthLoginCompleted: (callback) => {
    ipcRenderer.on('auth:login-completed', (_event, payload) => callback(payload));
  },
  onShareRefreshContactsStealth: (callback) => {
    ipcRenderer.on('share:refresh-contacts-stealth', () => callback());
  },
  onShareSendCommentStealth: (callback) => {
    ipcRenderer.on('share:send-comment-stealth', (_event, payload) => callback(payload));
  },
  onWindowBounds: (callback) => {
    ipcRenderer.on('window:bounds', (_event, info) => callback(info));
  },
  onLiveBlocked: (callback) => {
    ipcRenderer.on('feed:live-blocked', (_event, info) => callback(info));
  },
  platform: process.platform
});
