'use strict';

// Совместимость официального окна настроек SponsorBlock с Electron 45
// (добавляет недостающие в Electron методы chrome.extension / chrome.permissions / chrome.tabs.create)
(function initSponsorBlockElectronShim() {
  let ipcRenderer = null;
  try {
    ipcRenderer = require('electron').ipcRenderer;
  } catch {}

  const patchChrome = () => {
    if (typeof chrome === 'undefined') return;
    if (!chrome.extension) chrome.extension = {};
    if (typeof chrome.extension.isAllowedIncognitoAccess !== 'function') {
      chrome.extension.isAllowedIncognitoAccess = (cb) => {
        if (typeof cb === 'function') cb(false);
        return Promise.resolve(false);
      };
    }
    if (typeof chrome.extension.isAllowedFileSchemeAccess !== 'function') {
      chrome.extension.isAllowedFileSchemeAccess = (cb) => {
        if (typeof cb === 'function') cb(false);
        return Promise.resolve(false);
      };
    }
    if (!chrome.permissions) {
      chrome.permissions = {
        contains: (_p, cb) => {
          if (typeof cb === 'function') cb(true);
          return Promise.resolve(true);
        },
        request: (_p, cb) => {
          if (typeof cb === 'function') cb(true);
          return Promise.resolve(true);
        },
        remove: (_p, cb) => {
          if (typeof cb === 'function') cb(true);
          return Promise.resolve(true);
        },
        getAll: (cb) => {
          const r = { permissions: ['storage', 'scripting'], origins: ['https://*.youtube.com/*', 'https://sponsor.ajay.app/*'] };
          if (typeof cb === 'function') cb(r);
          return Promise.resolve(r);
        }
      };
    }
    if (chrome.tabs && typeof chrome.tabs.create !== 'function') {
      chrome.tabs.create = (opts, cb) => {
        const url = opts && typeof opts.url === 'string' ? opts.url : '';
        if (url && /^https?:\/\//i.test(url) && ipcRenderer) {
          ipcRenderer.send('app:open-external', url);
        }
        const fakeTab = { id: -1, url };
        if (typeof cb === 'function') cb(fakeTab);
        return Promise.resolve(fakeTab);
      };
    }
  };

  patchChrome();

  // Открываем внешние ссылки (Learn More, Wiki, Donate) в системном браузере
  window.addEventListener(
    'click',
    (ev) => {
      const a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
      if (!a) return;
      const href = a.getAttribute('href') || '';
      if (/^https?:\/\//i.test(href) && ipcRenderer) {
        ev.preventDefault();
        ipcRenderer.send('app:open-external', href);
      }
    },
    true
  );
})();
