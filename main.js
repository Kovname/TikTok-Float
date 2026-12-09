'use strict';

const {
  app,
  BrowserWindow,
  webContents,
  ipcMain,
  shell,
  screen,
  globalShortcut,
  session,
  Menu,
  clipboard
} = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const DM_ENGINE = require('./dm-engine');
const YT_RECS_ENGINE = require('./youtube-recs-engine');
const { AdGuardEngine } = require('./adguard-engine');

// Убираем спам Chromium WebRTC STUN в консоли и задаём русскую локаль для расширений (SponsorBlock)
try {
  app.commandLine.appendSwitch('force-webrtc-ip-handling-policy', 'disable_non_proxied_udp');
  app.commandLine.appendSwitch('lang', 'ru');
} catch {}

const APP_TITLE = 'Social Float';
const APP_ID = 'ru.socialfloat.desktop';
const APP_DIR = __dirname;

function resolveUnpacked(fileName) {
  const unpacked = path.join(
    process.resourcesPath || '',
    'app.asar.unpacked',
    fileName
  );
  if (app.isPackaged && fs.existsSync(unpacked)) return unpacked;
  return path.join(APP_DIR, fileName);
}

const APP_ICON = resolveUnpacked('icon.ico');
const WEBVIEW_PRELOAD = resolveUnpacked('webview-preload.js');
const DM_ENGINE_PRELOAD = resolveUnpacked('dm-engine-preload.js');
const SPONSORBLOCK_DIR = resolveUnpacked(path.join('extensions', 'sponsorblock'));
const ADGUARD_BUNDLED_FILTERS_DIR = path.join(APP_DIR, 'adguard-filters');
const SB_OPTIONS_PRELOAD = path.join(APP_DIR, 'sb-options-preload.js');
const ADGUARD_SETTINGS_PRELOAD = path.join(APP_DIR, 'adguard-settings-preload.js');

const TIKTOK_URL = 'https://www.tiktok.com/foryou?lang=ru';
const TIKTOK_MESSAGES_URL = 'https://www.tiktok.com/messages?lang=ru';
const INSTAGRAM_REELS_URL = 'https://www.instagram.com/reels/';
const INSTAGRAM_FEED_URL = 'https://www.instagram.com/';
const INSTAGRAM_DIRECT_URL = 'https://www.instagram.com/direct/inbox/';
const YOUTUBE_HOME_URL = 'https://www.youtube.com/?hl=ru';
const YOUTUBE_POPULAR_FALLBACK_URL = 'https://www.youtube.com/feed/trending?hl=ru';
const YOUTUBE_SHORTS_URL = 'https://www.youtube.com/shorts?hl=ru';
const YOUTUBE_SUBS_URL = 'https://www.youtube.com/feed/subscriptions?hl=ru';

const PLATFORMS = ['tiktok', 'instagram', 'youtube'];

const FRAME_PAD = 8;
const MIN_WIDTH = 256;
const MIN_HEIGHT = 240;
const PORTRAIT_MIN_HEIGHT = 448;
const LANDSCAPE_MIN_WIDTH = 420;
const MAX_WIDTH = 1240;
const MAX_HEIGHT = 1140;
const DEFAULT_ASPECT = 9 / 16;
const LANDSCAPE_ASPECT = 16 / 9;

const COMMENTS_MIN_WIDTH = 308;
const COMMENTS_MIN_HEIGHT = 360;
const COMMENTS_DEFAULT_WIDTH = 364;

const MESSAGES_MIN_WIDTH = 336;
const MESSAGES_MIN_HEIGHT = 420;
const MESSAGES_DEFAULT_WIDTH = 388;
const MESSAGES_MAX_WIDTH = 780;

const YT_RECS_MIN_WIDTH = 328;
const YT_RECS_MIN_HEIGHT = 360;
const YT_RECS_DEFAULT_WIDTH = 388;
const YT_RECS_MAX_WIDTH = 620;

const DOCK_GAP = 4;

app.setName(APP_TITLE);
if (process.platform === 'win32') app.setAppUserModelId(APP_ID);

// Однократная миграция данных и сессии из прежнего TikTokFloat -> SocialFloat,
// чтобы сохранённый вход в TikTok и настройки не потерялись при обновлении.
(function setupUserDataDir() {
  if (process.env.SOCIALFLOAT_USER_DATA) {
    app.setPath('userData', process.env.SOCIALFLOAT_USER_DATA);
    return;
  }
  const appDataRoot = app.getPath('appData');
  const nextDir = path.join(appDataRoot, 'SocialFloat');
  const legacyDir = path.join(appDataRoot, 'TikTokFloat');
  try {
    if (!fs.existsSync(nextDir) && fs.existsSync(legacyDir)) {
      fs.cpSync(legacyDir, nextDir, {
        recursive: true,
        errorOnExist: false,
        filter: (src) => {
          const base = path.basename(src);
          return base !== 'SingletonLock' && base !== 'SingletonSocket' && base !== 'SingletonCookie' && base !== 'LOCK';
        }
      });
    }
  } catch (err) {
    console.warn('Не удалось перенести старый профиль TikTokFloat:', err);
  }
  app.setPath('userData', nextDir);
})();

const CHROME_VERSION = '136.0.0.0';
const CHROME_MAJOR = '136';
const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/' +
  CHROME_VERSION +
  ' Safari/537.36';
const FIREFOX_AUTH_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:136.0) Gecko/20100101 Firefox/136.0';
app.userAgentFallback = CHROME_UA;

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('disable-blink-features', 'AutomationControlled');

function defaultAccountsMap() {
  return {
    tiktok: [{ id: 'default', label: 'Основной', handle: '', avatar: '', partition: '' }],
    instagram: [{ id: 'default', label: 'Основной', handle: '', avatar: '', partition: '' }],
    youtube: [{ id: 'default', label: 'Основной', handle: '', avatar: '', partition: '' }]
  };
}

const DEFAULT_STATE = {
  stateVersion: 4,
  activePlatform: 'tiktok',
  instagramSection: 'reels',
  youtubeSection: 'shorts',
  autoLandscapeYoutube: true,
  accounts: defaultAccountsMap(),
  activeAccountId: {
    tiktok: 'default',
    instagram: 'default',
    youtube: 'default'
  },
  bounds: null,
  landscapeBounds: null,
  commentsBounds: null,
  commentsDocked: true,
  messagesBounds: null,
  messagesDocked: true,
  ytRecsBounds: null,
  ytRecsDocked: true,
  recentContacts: [],
  alwaysOnTop: true,
  opacity: 1,
  zoom: 1,
  playbackRate: 1,
  auto: false,
  autoMode: 'end',
  autoSeconds: 10,
  muted: false,
  volume: 1,
  skipLives: true,
  sponsorBlockEnabled: true,
  menuOpen: false,
  onboardingSeen: false
};

const SIZE_PRESETS = [
  { id: 'mini', label: 'Мини', width: 280, height: 484 },
  { id: 'compact', label: 'Компакт', width: 352, height: 612 },
  { id: 'standard', label: 'Стандарт', width: 412, height: 720 },
  { id: 'large', label: 'Большой', width: 484, height: 848 }
];

const LANDSCAPE_SIZE_PRESETS = [
  { id: 'mini', label: 'Мини', width: 480, height: 286 },
  { id: 'compact', label: 'Компакт', width: 600, height: 354 },
  { id: 'standard', label: 'Стандарт', width: 720, height: 422 },
  { id: 'large', label: 'Большой', width: 880, height: 512 }
];

const ZOOM_VALUES = [0.75, 0.8, 0.85, 0.9, 1, 1.1, 1.25];
const SPEED_VALUES = [0.5, 1, 1.25, 1.5, 2];

let win = null;
let commentsWin = null;
let messagesWin = null;
let ytRecsWin = null;
let adguardSettingsWin = null;
let sponsorBlockSettingsWin = null;
let authLoginWin = null;
let authLoginPlatform = '';
let adguardEngine = null;
let adguardUiNotifyTimer = null;
let dmEngineWin = null;
let dmEnginePartition = '';
let dmEngineReady = false;
let latestDmSnapshot = null;
let dmPendingVideoUrl = '';
let dmResolvingVideo = false;
let messagesPlatform = 'tiktok';
let ytRecsEngineWin = null;
let ytRecsEnginePartition = '';
let ytRecsEngineReady = false;
let ytRecsActiveTab = 'home'; // 'home' | 'related' | 'shorts' | 'subscriptions' | 'search'
let ytRecsSearchQuery = '';
let latestYtRecsEngineSnapshot = null;
let latestYtRelatedItems = [];
let latestYtNowPlaying = { videoId: '', title: '', channel: '', isShort: false };
let apiFriendsStories = [];
let storiesFetchInFlight = false;
let lastStoriesFetchAt = 0;
let storiesFetchDoneResolver = null;
let fallbackGuestWebContents = null;
let currentOrientation = 'portrait'; // 'portrait' | 'landscape'
let state = { ...DEFAULT_STATE };
let saveTimer = null;
let boundsAnimTimer = null;
let isSyncingDock = false;
let latestCommentsPayload = null;
const configuredSessions = new WeakSet();
const activeSessions = new Map(); // key -> { ses, isYoutubeCapable }
const sponsorBlockIdsBySession = new WeakMap();
let sponsorBlockVersion = '6.1.7';

const resizeSessions = {
  main: null,
  comments: null,
  messages: null,
  ytRecs: null
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function stateFile() {
  return path.join(app.getPath('userData'), 'state.json');
}

function normalizeBounds(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const width = Math.round(Number(raw.width) || 0);
  const height = Math.round(Number(raw.height) || 0);
  if (width < 120 || height < 120) return null;
  return {
    x: Math.round(Number(raw.x) || 0),
    y: Math.round(Number(raw.y) || 0),
    width,
    height
  };
}

function normalizeContacts(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const handle = String(item.handle || '').replace(/^@/, '').trim();
    const name = String(item.name || handle || '').trim();
    const id = String(item.id || handle || name).trim().toLowerCase();
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      name: name.slice(0, 60),
      handle: handle.slice(0, 60),
      avatar: typeof item.avatar === 'string' ? item.avatar.slice(0, 500) : '',
      lastSentAt: Number(item.lastSentAt) || 0
    });
    if (out.length >= 30) break;
  }
  return out;
}

function normalizeAccountsMap(raw) {
  const out = defaultAccountsMap();
  if (!raw || typeof raw !== 'object') return out;
  for (const plat of PLATFORMS) {
    const src = Array.isArray(raw[plat]) ? raw[plat] : [];
    const list = [];
    const seen = new Set();
    for (const acc of src) {
      if (!acc || typeof acc !== 'object') continue;
      const id = String(acc.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const isDefault = id === 'default';
      list.push({
        id,
        label: String(acc.label || (isDefault ? 'Основной' : 'Аккаунт')).trim().slice(0, 40),
        handle: String(acc.handle || '').replace(/^@/, '').trim().slice(0, 60),
        avatar: typeof acc.avatar === 'string' ? acc.avatar.slice(0, 600) : '',
        partition: isDefault ? '' : String(acc.partition || ('persist:sf_' + plat + '_' + id))
      });
      if (list.length >= 12) break;
    }
    if (!seen.has('default')) {
      list.unshift({ id: 'default', label: 'Основной', handle: '', avatar: '', partition: '' });
    }
    out[plat] = list;
  }
  return out;
}

function normalizeActiveAccountMap(raw, accounts) {
  const out = { tiktok: 'default', instagram: 'default', youtube: 'default' };
  const src = raw && typeof raw === 'object' ? raw : {};
  for (const plat of PLATFORMS) {
    const id = String(src[plat] || 'default');
    const exists = Array.isArray(accounts[plat]) && accounts[plat].some((a) => a.id === id);
    out[plat] = exists ? id : 'default';
  }
  return out;
}

function getActiveAccount(platform) {
  const plat = PLATFORMS.includes(platform) ? platform : 'tiktok';
  const list = (state.accounts && state.accounts[plat]) || [];
  const activeId = (state.activeAccountId && state.activeAccountId[plat]) || 'default';
  return list.find((a) => a.id === activeId) || list[0] || { id: 'default', label: 'Основной', handle: '', avatar: '', partition: '' };
}

function getActivePartition(platform) {
  const acc = getActiveAccount(platform);
  return acc && acc.partition ? String(acc.partition) : '';
}

function normalizeState(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const merged = { ...DEFAULT_STATE, ...source };
  const prevVersion = Number(source.stateVersion) || 1;
  const seconds = Number(merged.autoSeconds);
  const opacity = Number(merged.opacity);
  const zoom = Number(merged.zoom);
  const playbackRate = Number(merged.playbackRate);
  const volume = Number(merged.volume);

  const autoMode =
    prevVersion < 2
      ? 'end'
      : merged.autoMode === 'interval'
        ? 'interval'
        : 'end';

  const accounts = normalizeAccountsMap(merged.accounts);
  const activeAccountId = normalizeActiveAccountMap(merged.activeAccountId, accounts);
  const activePlatform = PLATFORMS.includes(merged.activePlatform) ? merged.activePlatform : 'tiktok';

  return {
    stateVersion: 4,
    activePlatform,
    instagramSection: merged.instagramSection === 'feed' ? 'feed' : 'reels',
    youtubeSection: merged.youtubeSection === 'watch' ? 'watch' : 'shorts',
    autoLandscapeYoutube: merged.autoLandscapeYoutube !== false,
    accounts,
    activeAccountId,
    bounds: normalizeBounds(merged.bounds),
    landscapeBounds: normalizeBounds(merged.landscapeBounds),
    commentsBounds: normalizeBounds(merged.commentsBounds),
    commentsDocked: merged.commentsDocked !== false,
    messagesBounds: normalizeBounds(merged.messagesBounds),
    messagesDocked: merged.messagesDocked !== false,
    ytRecsBounds: normalizeBounds(merged.ytRecsBounds),
    ytRecsDocked: merged.ytRecsDocked !== false,
    recentContacts: normalizeContacts(merged.recentContacts),
    alwaysOnTop: merged.alwaysOnTop !== false,
    opacity: Number.isFinite(opacity) ? clamp(opacity, 0.55, 1) : 1,
    zoom: ZOOM_VALUES.includes(zoom) ? zoom : 1,
    playbackRate: SPEED_VALUES.includes(playbackRate) ? playbackRate : 1,
    auto: merged.auto === true,
    autoMode,
    autoSeconds: Number.isFinite(seconds) ? clamp(seconds, 3, 120) : 10,
    muted: merged.muted === true,
    volume: Number.isFinite(volume) ? clamp(Math.round(volume * 100) / 100, 0, 1) : 1,
    skipLives: merged.skipLives !== false,
    sponsorBlockEnabled: merged.sponsorBlockEnabled !== false,
    menuOpen: merged.menuOpen === true,
    onboardingSeen: merged.onboardingSeen === true
  };
}

function loadState() {
  try {
    const raw = fs.readFileSync(stateFile(), 'utf8').replace(/^\uFEFF/, '');
    return normalizeState(JSON.parse(raw));
  } catch {
    return normalizeState(DEFAULT_STATE);
  }
}

function activePresets() {
  return currentOrientation === 'landscape' ? LANDSCAPE_SIZE_PRESETS : SIZE_PRESETS;
}

function detectPresetId(width) {
  const presets = activePresets();
  let closest = presets[2].id;
  let minDiff = Infinity;
  for (const preset of presets) {
    const diff = Math.abs(preset.width - width);
    if (diff < minDiff) {
      minDiff = diff;
      closest = preset.id;
    }
  }
  return minDiff <= 28 ? closest : 'custom';
}

function publicState() {
  const { bounds, landscapeBounds, commentsBounds, messagesBounds, ytRecsBounds, ...rest } = state;
  const currentBounds = win && !win.isDestroyed() ? win.getBounds() : bounds;
  const presets = activePresets();
  const width = currentBounds ? currentBounds.width : presets[2].width;
  const height = currentBounds ? currentBounds.height : presets[2].height;

  return {
    ...rest,
    width,
    height,
    orientation: currentOrientation,
    presetId: detectPresetId(width),
    presets,
    url: TIKTOK_URL,
    urls: {
      tiktok: TIKTOK_URL,
      instagramReels: INSTAGRAM_REELS_URL,
      instagramFeed: INSTAGRAM_FEED_URL,
      instagramDirect: INSTAGRAM_DIRECT_URL,
      youtubeShorts: YOUTUBE_SHORTS_URL,
      youtubeHome: YOUTUBE_HOME_URL
    },
    userAgent: CHROME_UA,
    webviewPreloadUrl: pathToFileURL(WEBVIEW_PRELOAD).toString(),
    extensions: getExtensionsPublicSummary(),
    version: app.getVersion()
  };
}

function saveStateNow() {
  if (win && !win.isDestroyed() && !win.isMinimized() && !win.isFullScreen()) {
    const b = win.getBounds();
    const box = { x: b.x, y: b.y, width: b.width, height: b.height };
    if (currentOrientation === 'landscape') state.landscapeBounds = box;
    else state.bounds = box;
  }
  if (
    commentsWin &&
    !commentsWin.isDestroyed() &&
    !commentsWin.isMinimized() &&
    !state.commentsDocked
  ) {
    const cb = commentsWin.getBounds();
    state.commentsBounds = { x: cb.x, y: cb.y, width: cb.width, height: cb.height };
  }
  if (
    messagesWin &&
    !messagesWin.isDestroyed() &&
    !messagesWin.isMinimized() &&
    !state.messagesDocked
  ) {
    const mb = messagesWin.getBounds();
    state.messagesBounds = { x: mb.x, y: mb.y, width: mb.width, height: mb.height };
  }
  if (
    ytRecsWin &&
    !ytRecsWin.isDestroyed() &&
    !ytRecsWin.isMinimized() &&
    !state.ytRecsDocked
  ) {
    const yb = ytRecsWin.getBounds();
    state.ytRecsBounds = { x: yb.x, y: yb.y, width: yb.width, height: yb.height };
  }

  try {
    fs.mkdirSync(path.dirname(stateFile()), { recursive: true });
    fs.writeFileSync(stateFile(), JSON.stringify(state, null, 2), 'utf8');
  } catch (error) {
    console.error('Не удалось сохранить настройки:', error);
  }
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveStateNow, 300);
}

function boundsAreVisible(bounds) {
  return screen.getAllDisplays().some((display) => {
    const area = display.workArea;
    const overlapX = Math.max(
      0,
      Math.min(bounds.x + bounds.width, area.x + area.width) -
        Math.max(bounds.x, area.x)
    );
    const overlapY = Math.max(
      0,
      Math.min(bounds.y + bounds.height, area.y + area.height) -
        Math.max(bounds.y, area.y)
    );
    return overlapX >= 96 && overlapY >= 96;
  });
}

function initialBounds() {
  const area = screen.getPrimaryDisplay().workArea;
  const fallbackWidth = Math.min(SIZE_PRESETS[2].width, area.width - 32);
  const fallbackHeight = Math.min(SIZE_PRESETS[2].height, area.height - 32);
  const fallback = {
    width: Math.round(fallbackWidth),
    height: Math.round(fallbackHeight),
    x: Math.round(area.x + area.width - fallbackWidth - 24),
    y: Math.round(area.y + Math.max(20, (area.height - fallbackHeight) / 2))
  };

  if (!state.bounds || !boundsAreVisible(state.bounds)) return fallback;

  const display = screen.getDisplayMatching(state.bounds);
  const workArea = display.workArea;
  const width = clamp(
    state.bounds.width || fallbackWidth,
    MIN_WIDTH,
    Math.min(MAX_WIDTH, workArea.width - 16)
  );
  const height = clamp(
    state.bounds.height || fallbackHeight,
    MIN_HEIGHT,
    Math.min(MAX_HEIGHT, workArea.height - 16)
  );
  const x = clamp(
    state.bounds.x,
    workArea.x - width + 100,
    workArea.x + workArea.width - 100
  );
  const y = clamp(
    state.bounds.y,
    workArea.y - FRAME_PAD,
    workArea.y + workArea.height - 80
  );

  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height)
  };
}

function computeDockedPanelBounds(kind) {
  if (!win || win.isDestroyed()) return null;
  const mainBounds = win.getBounds();
  const display = screen.getDisplayMatching(mainBounds);
  const area = display.workArea;

  const isMsg = kind === 'messages';
  const isYtRecs = kind === 'ytRecs';
  const targetWin = isMsg ? messagesWin : isYtRecs ? ytRecsWin : commentsWin;
  const savedBounds = isMsg
    ? state.messagesBounds
    : isYtRecs
      ? state.ytRecsBounds
      : state.commentsBounds;
  const minW = isMsg ? MESSAGES_MIN_WIDTH : isYtRecs ? YT_RECS_MIN_WIDTH : COMMENTS_MIN_WIDTH;
  const minH = isMsg ? MESSAGES_MIN_HEIGHT : isYtRecs ? YT_RECS_MIN_HEIGHT : COMMENTS_MIN_HEIGHT;
  const maxW = isMsg ? MESSAGES_MAX_WIDTH : isYtRecs ? YT_RECS_MAX_WIDTH : 480;
  const defW = isMsg ? MESSAGES_DEFAULT_WIDTH : isYtRecs ? YT_RECS_DEFAULT_WIDTH : COMMENTS_DEFAULT_WIDTH;

  const currentWidth =
    targetWin && !targetWin.isDestroyed()
      ? targetWin.getBounds().width
      : (savedBounds && savedBounds.width) || defW;

  const width = clamp(Math.round(currentWidth), minW, Math.min(maxW, area.width - 40));
  const desiredHeight = Math.max(mainBounds.height, isYtRecs ? 540 : 480);
  const height = clamp(Math.round(desiredHeight), minH, area.height - 16);

  const rightX = mainBounds.x + mainBounds.width - FRAME_PAD * 2 + DOCK_GAP + FRAME_PAD;
  const leftX = mainBounds.x - width + FRAME_PAD * 2 - DOCK_GAP - FRAME_PAD;
  const fitsRight = rightX + width <= area.x + area.width + FRAME_PAD;
  const fitsLeft = leftX >= area.x - FRAME_PAD;

  const commentsDockedOpen = Boolean(
    commentsWin && !commentsWin.isDestroyed() && commentsWin.isVisible() && state.commentsDocked
  );
  const preferLeft = (isMsg || isYtRecs) && commentsDockedOpen;

  let x;
  if (preferLeft) {
    if (fitsLeft) x = leftX;
    else if (fitsRight) x = rightX;
    else x = clamp(leftX, area.x, area.x + area.width - width);
  } else {
    if (fitsRight) x = rightX;
    else if (fitsLeft) x = leftX;
    else x = clamp(rightX, area.x, area.x + area.width - width);
  }

  const y = clamp(
    mainBounds.y,
    area.y - FRAME_PAD,
    area.y + area.height - height + FRAME_PAD
  );

  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height)
  };
}

function syncDockedPanels() {
  isSyncingDock = true;
  try {
    if (commentsWin && !commentsWin.isDestroyed() && state.commentsDocked) {
      const target = computeDockedPanelBounds('comments');
      if (target) commentsWin.setBounds(target);
    }
    if (messagesWin && !messagesWin.isDestroyed() && state.messagesDocked) {
      const target = computeDockedPanelBounds('messages');
      if (target) messagesWin.setBounds(target);
    }
    if (ytRecsWin && !ytRecsWin.isDestroyed() && state.ytRecsDocked) {
      const target = computeDockedPanelBounds('ytRecs');
      if (target) ytRecsWin.setBounds(target);
    }
  } finally {
    setTimeout(() => {
      isSyncingDock = false;
    }, 30);
  }
}

function notifyBoundsChanged() {
  if (!win || win.isDestroyed()) return;
  const b = win.getBounds();
  win.webContents.send('window:bounds', {
    width: b.width,
    height: b.height,
    orientation: currentOrientation,
    presetId: detectPresetId(b.width),
    presets: activePresets()
  });
}

function notifyCommentsWindowState() {
  const payload = {
    open: Boolean(commentsWin && !commentsWin.isDestroyed() && commentsWin.isVisible()),
    docked: Boolean(state.commentsDocked)
  };
  if (win && !win.isDestroyed()) {
    win.webContents.send('comments:window-state', payload);
  }
  if (commentsWin && !commentsWin.isDestroyed()) {
    commentsWin.webContents.send('comments:window-state', payload);
  }
}

function notifyMessagesWindowState() {
  const payload = {
    open: Boolean(messagesWin && !messagesWin.isDestroyed() && messagesWin.isVisible()),
    docked: Boolean(state.messagesDocked),
    platform: messagesPlatform
  };
  if (win && !win.isDestroyed()) {
    win.webContents.send('messages:window-state', payload);
  }
  if (messagesWin && !messagesWin.isDestroyed()) {
    messagesWin.webContents.send('messages:window-state', payload);
  }
}

function notifyYtRecsWindowState() {
  const payload = {
    open: Boolean(ytRecsWin && !ytRecsWin.isDestroyed() && ytRecsWin.isVisible()),
    docked: Boolean(state.ytRecsDocked)
  };
  if (win && !win.isDestroyed()) {
    win.webContents.send('yt-recs:window-state', payload);
  }
  if (ytRecsWin && !ytRecsWin.isDestroyed()) {
    ytRecsWin.webContents.send('yt-recs:window-state', payload);
  }
}

function cancelBoundsAnimation() {
  if (boundsAnimTimer) {
    clearInterval(boundsAnimTimer);
    boundsAnimTimer = null;
  }
}

function animateMainBounds(target, durationMs = 190) {
  if (!win || win.isDestroyed()) return;
  cancelBoundsAnimation();

  const start = win.getBounds();
  const startTime = Date.now();
  const stepMs = 14;

  const finish = () => {
    cancelBoundsAnimation();
    if (!win || win.isDestroyed()) return;
    win.setBounds({
      x: Math.round(target.x),
      y: Math.round(target.y),
      width: Math.round(target.width),
      height: Math.round(target.height)
    });
    syncDockedPanels();
    notifyBoundsChanged();
    scheduleSave();
  };

  if (durationMs <= 16) {
    finish();
    return;
  }

  boundsAnimTimer = setInterval(() => {
    if (!win || win.isDestroyed()) {
      cancelBoundsAnimation();
      return;
    }

    const elapsed = Date.now() - startTime;
    const rawT = Math.min(1, elapsed / durationMs);
    const eased = 1 - Math.pow(1 - rawT, 3);

    const next = {
      x: Math.round(start.x + (target.x - start.x) * eased),
      y: Math.round(start.y + (target.y - start.y) * eased),
      width: Math.round(start.width + (target.width - start.width) * eased),
      height: Math.round(start.height + (target.height - start.height) * eased)
    };

    win.setBounds(next);
    syncDockedPanels();

    if (rawT >= 1) {
      finish();
    }
  }, stepMs);
}

/* ─── Невидимый фоновый движок ЛС (/messages) ─────────────────────── */

let dmScrollingChats = false;
let dmLoggedFirstChats = false;
let allowBusinessSuiteFallback = false;
let businessSuiteCheckTimer = null;
const cachedDmConversations = new Map();
const cachedDmStories = [];
const dmDebugTimeline = [];
let dialogContactsFromMain = [];
let stealthSendSeq = 0;
const pendingStealthSendResolvers = new Map();

function logDmDebug(event, detail) {
  const entry = {
    t: new Date().toISOString(),
    event: String(event || ''),
    detail: detail ? String(detail).slice(0, 220) : ''
  };
  dmDebugTimeline.push(entry);
  if (dmDebugTimeline.length > 45) dmDebugTimeline.shift();
  try {
    console.log('[DM-DEBUG]', entry.event, entry.detail);
  } catch {}
}

function getTikTokDmFrames() {
  if (!dmEngineWin || dmEngineWin.isDestroyed()) return [];
  try {
    const mainFrame = dmEngineWin.webContents.mainFrame;
    if (!mainFrame) return [];
    const list = Array.isArray(mainFrame.framesInSubtree)
      ? mainFrame.framesInSubtree
      : [mainFrame];
    return list.filter((f) => {
      if (!f || f.isDestroyed && f.isDestroyed()) return false;
      const u = String(f.url || '');
      return Boolean(u && u !== 'about:blank' && !/google|doubleclick|analytics|recaptcha/i.test(u));
    });
  } catch {
    return [];
  }
}

async function injectDmEngineIntoAllFrames() {
  if (!dmEngineWin || dmEngineWin.isDestroyed()) return;
  const frames = getTikTokDmFrames();
  for (const frame of frames) {
    try {
      const snap = await frame.executeJavaScript(DM_ENGINE.controller, true);
      dmEngineReady = true;
      if (snap && typeof snap === 'object') {
        if (!snap.isOuterShell || (snap.conversations && snap.conversations.length > 0)) {
          handleDmSnapshot(snap);
        }
      }
    } catch {}
  }
}

function resetDmEngineForAccount() {
  clearTimeout(businessSuiteCheckTimer);
  cachedDmConversations.clear();
  cachedDmStories.length = 0;
  apiFriendsStories = [];
  latestDmSnapshot = null;
  dmLoggedFirstChats = false;
  dmEngineReady = false;
  if (dmEngineWin && !dmEngineWin.isDestroyed()) {
    try { dmEngineWin.destroy(); } catch {}
    dmEngineWin = null;
  }
  dmEnginePartition = '';
}

function ensureDmEngine() {
  const wantPartition = getActivePartition('tiktok');
  if (dmEngineWin && !dmEngineWin.isDestroyed() && dmEnginePartition === wantPartition) {
    return dmEngineWin;
  }
  if (dmEngineWin && !dmEngineWin.isDestroyed()) {
    resetDmEngineForAccount();
  }

  dmEngineReady = false;
  dmLoggedFirstChats = false;
  allowBusinessSuiteFallback = false;
  dmEnginePartition = wantPartition;
  clearTimeout(businessSuiteCheckTimer);
  if (wantPartition) ensurePartitionSession(wantPartition);
  logDmDebug('engine-create', TIKTOK_MESSAGES_URL + (wantPartition ? ' [' + wantPartition + ']' : ''));

  dmEngineWin = new BrowserWindow({
    width: 1180,
    height: 540,
    show: false,
    paintWhenInitiallyHidden: true,
    skipTaskbar: true,
    webPreferences: {
      preload: DM_ENGINE_PRELOAD,
      partition: wantPartition || undefined,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false
    }
  });

  dmEngineWin.webContents.setAudioMuted(true);
  dmEngineWin.webContents.setWindowOpenHandler(({ url }) => {
    if (isTikTokVideoUrl(url)) {
      if (dmResolvingVideo) {
        dmPendingVideoUrl = url;
      } else if (win && !win.isDestroyed()) {
        win.webContents.send('messages:open-video', { url, chatName: 'Чат' });
      }
    }
    return { action: 'deny' };
  });

  const handleBusinessSuiteRedirect = (event, url, sourceEvent) => {
    if (!url || !/\/business-suite\/messages/i.test(url)) return;
    if (allowBusinessSuiteFallback) {
      logDmDebug('allowing-business-suite', sourceEvent + ' -> ' + url);
      return;
    }
    // Блокируем редирект с /messages на /business-suite/messages (чтобы загрузившиеся чаты не исчезали через секунду!)
    event.preventDefault();
    logDmDebug('blocked-business-suite-redirect', sourceEvent + ' -> ' + url);

    clearTimeout(businessSuiteCheckTimer);
    businessSuiteCheckTimer = setTimeout(async () => {
      if (!dmEngineWin || dmEngineWin.isDestroyed()) return;
      await injectDmEngineIntoAllFrames();
      const rowsNow = await dmEval(
        'window.__TTF_DM_ENGINE__ && window.__TTF_DM_ENGINE__.hasChatRows ? window.__TTF_DM_ENGINE__.hasChatRows() : false'
      );
      if (rowsNow) {
        logDmDebug('stayed-on-messages-ok', 'chat rows intact on /messages');
        scrollDmChatListTrusted().catch(() => {});
        writeDmDebug('stayed-on-messages-ok');
      } else {
        // Если TikTok всё же размонтировал DOM на /messages — включаем режим /business-suite/messages и подключаемся прямо внутрь его <iframe>!
        allowBusinessSuiteFallback = true;
        logDmDebug('fallback-to-business-suite-iframe', url);
        dmEngineWin.loadURL(url, { userAgent: CHROME_UA }).catch(() => {});
      }
    }, 2200);
  };

  dmEngineWin.webContents.on('will-navigate', (e, url) => {
    if (dmResolvingVideo && isTikTokVideoUrl(url)) {
      dmPendingVideoUrl = url;
      e.preventDefault();
      logDmDebug('resolved-video-will-nav', url);
      return;
    }
    handleBusinessSuiteRedirect(e, url, 'will-navigate');
  });
  dmEngineWin.webContents.on('will-redirect', (e, url) =>
    handleBusinessSuiteRedirect(e, url, 'will-redirect')
  );
  dmEngineWin.webContents.on('did-navigate-in-page', (_e, url) => {
    if (dmResolvingVideo && isTikTokVideoUrl(url)) {
      dmPendingVideoUrl = url;
      logDmDebug('resolved-video-in-page', url);
    }
  });

  const onFrameReady = async (tag) => {
    if (!dmEngineWin || dmEngineWin.isDestroyed()) return;
    logDmDebug('frame-ready', tag + ' frames=' + getTikTokDmFrames().length);
    await injectDmEngineIntoAllFrames();
    setTimeout(() => {
      scrollDmChatListTrusted().catch(() => {});
    }, 1200);
  };

  const captureVideoNav = (_e, url) => {
    if (isTikTokVideoUrl(url)) {
      dmPendingVideoUrl = url;
    } else if (url && /\/messages/i.test(url)) {
      logDmDebug('navigated', url);
      setTimeout(() => {
        injectDmEngineIntoAllFrames().catch(() => {});
      }, 650);
    }
  };
  dmEngineWin.webContents.on('did-navigate-in-page', captureVideoNav);
  dmEngineWin.webContents.on('did-navigate', captureVideoNav);
  dmEngineWin.webContents.on('dom-ready', () => onFrameReady('dom-ready'));
  dmEngineWin.webContents.on('did-finish-load', () => onFrameReady('did-finish-load'));
  dmEngineWin.webContents.on('did-frame-finish-load', (_e, isMainFrame) => {
    if (!isMainFrame) onFrameReady('child-iframe-loaded');
  });

  dmEngineWin.on('closed', () => {
    clearTimeout(businessSuiteCheckTimer);
    dmEngineWin = null;
    dmEngineReady = false;
  });

  dmEngineWin.loadURL(TIKTOK_MESSAGES_URL, { userAgent: CHROME_UA }).catch(() => {});
  return dmEngineWin;
}

/**
 * Прокручивает левый список диалогов реальными событиями колеса Chromium (mouseWheel) + DOM-скроллом,
 * строго дождавшись появления первых строк диалогов в DOM.
 */
async function scrollDmChatListTrusted() {
  if (dmScrollingChats) return;
  if (!dmEngineWin || dmEngineWin.isDestroyed()) return;
  dmScrollingChats = true;
  try {
    let readyTarget = null;
    for (let wait = 0; wait < 24; wait++) {
      if (!dmEngineWin || dmEngineWin.isDestroyed()) return;
      const target = await dmEval(
        'window.__TTF_DM_ENGINE__ ? window.__TTF_DM_ENGINE__.getChatListWheelTarget() : null'
      );
      if (target && target.ok) {
        readyTarget = target;
        break;
      }
      await new Promise((r) => setTimeout(r, 450));
    }

    if (!readyTarget) {
      writeDmDebug('no-chat-rows-after-wait');
      return;
    }

    let stable = 0;
    let lastSeen = readyTarget.seenCount || 0;
    for (let step = 0; step < 26 && stable < 3; step++) {
      if (!dmEngineWin || dmEngineWin.isDestroyed()) return;
      const wheelTarget = await dmEval(
        'window.__TTF_DM_ENGINE__ ? window.__TTF_DM_ENGINE__.getChatListWheelTarget() : null'
      );
      if (!wheelTarget || !wheelTarget.ok) break;

      try {
        dmEngineWin.webContents.sendInputEvent({
          type: 'mouseMove',
          x: wheelTarget.x,
          y: wheelTarget.y
        });
        dmEngineWin.webContents.sendInputEvent({
          type: 'mouseWheel',
          x: wheelTarget.x,
          y: wheelTarget.y,
          deltaX: 0,
          deltaY: -480,
          canScroll: true
        });
      } catch {}

      const stepRes = await dmEval(
        'window.__TTF_DM_ENGINE__ ? window.__TTF_DM_ENGINE__.scrollChatListStep(480) : null'
      );
      await new Promise((r) => setTimeout(r, 340));
      const snap = await dmEval('window.__TTF_DM_ENGINE__ ? window.__TTF_DM_ENGINE__.snapshot() : null');
      if (snap) handleDmSnapshot(snap);

      const seenCount = (stepRes && stepRes.seenCount) || (snap && snap.conversations ? snap.conversations.length : 0);
      if (seenCount === lastSeen) stable++;
      else {
        stable = 0;
        lastSeen = seenCount;
      }
    }

    await dmEval('window.__TTF_DM_ENGINE__ ? window.__TTF_DM_ENGINE__.scrollChatListStep(0) : null');
    const finalSnap = await dmEval('window.__TTF_DM_ENGINE__ ? window.__TTF_DM_ENGINE__.snapshot() : null');
    if (finalSnap) handleDmSnapshot(finalSnap);
    writeDmDebug('startup-loaded:' + (finalSnap && finalSnap.conversations ? finalSnap.conversations.length : 0));
  } finally {
    dmScrollingChats = false;
  }
}

async function openDmChatTrusted(chatId, index, name) {
  const wantName = String(name || '').trim().toLowerCase();
  const prevMsgs =
    latestDmSnapshot && Array.isArray(latestDmSnapshot.messages) ? latestDmSnapshot.messages : [];
  const beforeSig =
    (latestDmSnapshot && latestDmSnapshot.activeHeader ? latestDmSnapshot.activeHeader.name : '') +
    '|' +
    prevMsgs.length +
    '|' +
    (prevMsgs[0] ? prevMsgs[0].id : '') +
    '|' +
    (prevMsgs[prevMsgs.length - 1] ? prevMsgs[prevMsgs.length - 1].id : '');

  const loc = await dmEval(
    'window.__TTF_DM_ENGINE__ ? window.__TTF_DM_ENGINE__.locateChatRow(' +
      JSON.stringify(chatId || '') + ',' +
      JSON.stringify(index ?? null) + ',' +
      JSON.stringify(name || '') + ') : null'
  );
  if (!loc || !loc.ok || !dmEngineWin || dmEngineWin.isDestroyed()) {
    writeDmDebug('locate-failed:' + (name || chatId || ''));
    return { ok: false };
  }

  await dmEval(
    'window.__TTF_DM_ENGINE__ ? window.__TTF_DM_ENGINE__.clickChatRowFallback(' +
      JSON.stringify(chatId || '') + ',' +
      JSON.stringify(index ?? null) + ',' +
      JSON.stringify(name || '') + ') : false'
  );

  try {
    dmEngineWin.webContents.sendInputEvent({ type: 'mouseMove', x: loc.x, y: loc.y });
    dmEngineWin.webContents.sendInputEvent({
      type: 'mouseDown',
      x: loc.x,
      y: loc.y,
      button: 'left',
      clickCount: 1
    });
    await new Promise((r) => setTimeout(r, 42));
    dmEngineWin.webContents.sendInputEvent({
      type: 'mouseUp',
      x: loc.x,
      y: loc.y,
      button: 'left',
      clickCount: 1
    });
  } catch {}

  let lastSnap = null;
  for (let i = 0; i < 10; i++) {
    await new Promise((r) => setTimeout(r, 240));
    lastSnap = await dmEval('window.__TTF_DM_ENGINE__ ? window.__TTF_DM_ENGINE__.snapshot() : null');
    if (lastSnap && Array.isArray(lastSnap.messages)) {
      const realMsgs = lastSnap.messages.filter((m) => m.kind === 'msg');
      const hdr = (lastSnap.activeHeader && lastSnap.activeHeader.name ? lastSnap.activeHeader.name : '').toLowerCase();
      const headerMatches = !wantName || (hdr && (hdr === wantName || hdr.includes(wantName)));
      const nextSig =
        (lastSnap.activeHeader ? lastSnap.activeHeader.name : '') +
        '|' +
        lastSnap.messages.length +
        '|' +
        (lastSnap.messages[0] ? lastSnap.messages[0].id : '') +
        '|' +
        (lastSnap.messages[lastSnap.messages.length - 1] ? lastSnap.messages[lastSnap.messages.length - 1].id : '');
      const changed = nextSig !== beforeSig;

      if (realMsgs.length > 0 && (headerMatches || changed)) {
        handleDmSnapshot(lastSnap);
        writeDmDebug('open-ok:' + (name || chatId || '') + ':msgs=' + realMsgs.length);
        // Подгружаем ленивые обложки видео в фоне сразу после открытия диалога
        setTimeout(() => {
          dmEval('window.__TTF_DM_ENGINE__ && window.__TTF_DM_ENGINE__.hydrateVisibleCovers ? window.__TTF_DM_ENGINE__.hydrateVisibleCovers() : false').catch(() => {});
        }, 180);
        return { ok: true, count: realMsgs.length };
      }
    }
  }

  if (lastSnap) handleDmSnapshot(lastSnap);
  writeDmDebug('empty-thread:' + (name || chatId || ''));
  return { ok: true, count: lastSnap && lastSnap.messages ? lastSnap.messages.length : 0 };
}

/** Полная многофреймовая диагностика /messages и дочерних <iframe> -> dm-debug.json */
async function writeDmDebug(reason) {
  try {
    if (!dmEngineWin || dmEngineWin.isDestroyed()) return;
    const frames = getTikTokDmFrames();
    const frameDumps = [];
    for (const f of frames) {
      try {
        await f.executeJavaScript(DM_ENGINE.controller, true).catch(() => {});
        const d = await f.executeJavaScript(
          'window.__TTF_DM_ENGINE__ ? window.__TTF_DM_ENGINE__.debugDump() : null',
          true
        );
        frameDumps.push({
          frameUrl: f.url,
          isMainFrame: f === dmEngineWin.webContents.mainFrame,
          dump: d
        });
      } catch (err) {
        frameDumps.push({
          frameUrl: f.url,
          isMainFrame: f === dmEngineWin.webContents.mainFrame,
          error: String(err)
        });
      }
    }
    const payload = {
      reason,
      at: new Date().toISOString(),
      allowBusinessSuiteFallback,
      cachedConversationsCount: cachedDmConversations.size,
      timeline: dmDebugTimeline.slice(-25),
      frames: frameDumps
    };
    const outPath = path.join(app.getPath('userData'), 'dm-debug.json');
    fs.writeFileSync(outPath, JSON.stringify(payload, null, 2));
    logDmDebug('wrote-debug', reason + ' frames=' + frameDumps.length + ' cached=' + cachedDmConversations.size);
  } catch {}
}

/** Реальный клик по карточке видео в чате и перехват ссылки на ролик */
async function resolveDmVideoUrlTrusted(domIndex) {
  if (!dmEngineWin || dmEngineWin.isDestroyed()) return '';
  const loc = await dmEval(
    'window.__TTF_DM_ENGINE__ ? window.__TTF_DM_ENGINE__.locateMessageCard(' + Number(domIndex) + ') : null'
  );
  if (!loc || !loc.ok || !dmEngineWin || dmEngineWin.isDestroyed()) return '';

  dmResolvingVideo = true;
  dmPendingVideoUrl = '';
  const wc = dmEngineWin.webContents;
  const beforeUrl = wc.getURL();
  try {
    wc.focus();
    wc.sendInputEvent({ type: 'mouseMove', x: loc.x, y: loc.y });
    wc.sendInputEvent({ type: 'mouseDown', x: loc.x, y: loc.y, button: 'left', clickCount: 1 });
    await new Promise((r) => setTimeout(r, 42));
    wc.sendInputEvent({ type: 'mouseUp', x: loc.x, y: loc.y, button: 'left', clickCount: 1 });

    for (let i = 0; i < 12 && !dmPendingVideoUrl; i++) {
      await new Promise((r) => setTimeout(r, 160));
      const href = await dmEval('location.href');
      if (typeof href === 'string' && isTikTokVideoUrl(href)) dmPendingVideoUrl = href;
    }
  } finally {
    dmResolvingVideo = false;
  }

  const url = dmPendingVideoUrl;
  dmPendingVideoUrl = '';
  if (url && dmEngineWin && !dmEngineWin.isDestroyed()) {
    const afterUrl = dmEngineWin.webContents.getURL();
    if (afterUrl && afterUrl !== beforeUrl && isTikTokVideoUrl(afterUrl)) {
      try {
        dmEngineWin.webContents.navigationHistory.goBack();
      } catch {
        await dmEval('history.back()');
      }
    }
  }
  logDmDebug('resolve-video-result', url || '(empty)');
  return url;
}

async function dmEval(expression) {
  ensureDmEngine();
  if (!dmEngineWin || dmEngineWin.isDestroyed()) return null;
  if (!dmEngineReady) {
    for (let i = 0; i < 20 && !dmEngineReady; i++) {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  if (!dmEngineWin || dmEngineWin.isDestroyed()) return null;
  try {
    const mainFrame = dmEngineWin.webContents.mainFrame;
    const frames = getTikTokDmFrames();
    if (frames.length > 1) {
      // 1) Ищем дочерний iframe (например на /business-suite/messages), в котором уже есть строки диалогов
      for (const f of frames) {
        if (f === mainFrame) continue;
        try {
          const hasRows = await f.executeJavaScript(
            'Boolean(window.__TTF_DM_ENGINE__ && window.__TTF_DM_ENGINE__.hasChatRows && window.__TTF_DM_ENGINE__.hasChatRows())',
            true
          );
          if (hasRows) {
            return await f.executeJavaScript(expression, true);
          }
        } catch {}
      }
      // 2) Если в mainFrame строк нет, а дочерний iframe есть — пробуем его
      const mainHasRows = await mainFrame
        .executeJavaScript(
          'Boolean(window.__TTF_DM_ENGINE__ && window.__TTF_DM_ENGINE__.hasChatRows && window.__TTF_DM_ENGINE__.hasChatRows())',
          true
        )
        .catch(() => false);
      if (!mainHasRows) {
        const child = frames.find((f) => f !== mainFrame);
        if (child) {
          await child.executeJavaScript(DM_ENGINE.controller, true).catch(() => {});
          return await child.executeJavaScript(expression, true);
        }
      }
    }
    return await dmEngineWin.webContents.executeJavaScript(expression, true);
  } catch {
    return null;
  }
}

function recordRecentContactsList(contacts) {
  const incoming = Array.isArray(contacts) ? contacts : [];
  if (!incoming.length) return state.recentContacts;
  const now = Date.now();
  const map = new Map();
  for (const c of state.recentContacts) map.set(c.id, c);
  incoming.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') return;
    const handle = String(raw.handle || '').replace(/^@/, '').trim();
    const name = String(raw.name || handle || '').trim();
    const id = String(raw.id || handle || name).trim().toLowerCase();
    if (!id || !name) return;
    const prev = map.get(id) || {};
    map.set(id, {
      id,
      name,
      handle: handle || prev.handle || '',
      avatar: raw.avatar || prev.avatar || '',
      lastSentAt: now - idx
    });
  });
  state.recentContacts = Array.from(map.values())
    .sort((a, b) => (b.lastSentAt || 0) - (a.lastSentAt || 0))
    .slice(0, 30);
  scheduleSave();
  broadcastState();
  return state.recentContacts;
}

function getMergedShareContacts() {
  const out = [];
  const seen = new Set();

  const pushContact = (c, isRecent) => {
    if (!c || typeof c !== 'object') return;
    const handle = String(c.handle || '').replace(/^@/, '').trim();
    const name = String(c.name || handle || '').trim();
    if (!name) return;
    const id = String(c.id || handle || name).toLowerCase();
    const nameKey = name.toLowerCase();
    if (seen.has(id) || seen.has(nameKey)) return;
    seen.add(id);
    seen.add(nameKey);
    out.push({
      id,
      name,
      handle,
      avatar: String(c.avatar || ''),
      recent: Boolean(isRecent)
    });
  };

  if (state && Array.isArray(state.recentContacts)) {
    for (const c of state.recentContacts) pushContact(c, true);
  }
  if (Array.isArray(dialogContactsFromMain)) {
    dialogContactsFromMain.forEach((c, idx) => pushContact(c, idx < 6));
  }
  if (cachedDmConversations.size > 0) {
    for (const c of cachedDmConversations.values()) pushContact(c, true);
  } else if (latestDmSnapshot && Array.isArray(latestDmSnapshot.conversations)) {
    for (const c of latestDmSnapshot.conversations) pushContact(c, true);
  }

  return {
    contacts: out,
    activeHeader: (latestDmSnapshot && latestDmSnapshot.activeHeader) || null
  };
}

function formatForwardedCommentMessage(comment, videoUrl, note) {
  const rawAuth =
    comment && comment.authorHandle
      ? '@' + String(comment.authorHandle).replace(/^@/, '').trim()
      : (comment && (comment.authorName || comment.author)) || 'Пользователь';
  const rawText = comment && comment.text ? String(comment.text).trim() : '';
  const quote = rawText ? '«' + rawText + '»' : '[медиа-комментарий]';
  const lines = ['💬 Комментарий ' + rawAuth + ': ' + quote];
  if (note && String(note).trim()) {
    lines.push(String(note).trim());
  }
  if (videoUrl && String(videoUrl).trim()) {
    lines.push(String(videoUrl).trim());
  }
  return lines.join('\n');
}

/**
 * Отправка сообщения (или ответа на конкретное сообщение) в открытый чат TikTok
 * через нативный Chromium focus + click + webContents.insertText (100% совместимо с Draft.js).
 */
async function sendTrustedDmText(rawText, replyToDomIndex) {
  const text = String(rawText || '').trim();
  if (!text) return { ok: false, reason: 'empty' };
  ensureDmEngine();
  if (!dmEngineWin || dmEngineWin.isDestroyed()) return { ok: false, reason: 'no_engine' };

  const wc = dmEngineWin.webContents;

  // 1) Если это ответ (Reply) на конкретное сообщение — наводим и кликаем [data-e2e="dm-new-reply-btn"]
  if (Number.isInteger(replyToDomIndex) && replyToDomIndex >= 0) {
    const rLoc = await dmEval(
      'window.__TTF_DM_ENGINE__ && window.__TTF_DM_ENGINE__.locateReplyButton ? window.__TTF_DM_ENGINE__.locateReplyButton(' +
        replyToDomIndex + ') : null'
    );
    if (rLoc && rLoc.ok) {
      wc.focus();
      wc.sendInputEvent({ type: 'mouseMove', x: rLoc.msgX, y: rLoc.msgY });
      await new Promise((r) => setTimeout(r, 110));
      wc.sendInputEvent({ type: 'mouseMove', x: rLoc.replyX, y: rLoc.replyY });
      wc.sendInputEvent({ type: 'mouseDown', x: rLoc.replyX, y: rLoc.replyY, button: 'left', clickCount: 1 });
      await new Promise((r) => setTimeout(r, 40));
      wc.sendInputEvent({ type: 'mouseUp', x: rLoc.replyX, y: rLoc.replyY, button: 'left', clickCount: 1 });
      await new Promise((r) => setTimeout(r, 180));
    } else {
      await dmEval(
        'window.__TTF_DM_ENGINE__ && window.__TTF_DM_ENGINE__.clickReplyFallback ? window.__TTF_DM_ENGINE__.clickReplyFallback(' +
          replyToDomIndex + ') : false'
      );
      await new Promise((r) => setTimeout(r, 180));
    }
  }

  // 2) Кликаем по полю ввода Draft.js и вставляем текст нативным insertText
  const edLoc = await dmEval(
    'window.__TTF_DM_ENGINE__ && window.__TTF_DM_ENGINE__.locateMessageEditor ? window.__TTF_DM_ENGINE__.locateMessageEditor() : null'
  );
  if (edLoc && edLoc.ok) {
    wc.focus();
    wc.sendInputEvent({ type: 'mouseMove', x: edLoc.x, y: edLoc.y });
    wc.sendInputEvent({ type: 'mouseDown', x: edLoc.x, y: edLoc.y, button: 'left', clickCount: 1 });
    await new Promise((r) => setTimeout(r, 40));
    wc.sendInputEvent({ type: 'mouseUp', x: edLoc.x, y: edLoc.y, button: 'left', clickCount: 1 });
    await new Promise((r) => setTimeout(r, 110));
    try {
      await wc.insertText(text);
    } catch {
      await dmEval(
        'window.__TTF_DM_ENGINE__ ? window.__TTF_DM_ENGINE__.prepareSendMessage(' +
          JSON.stringify(text) + ') : null'
      );
    }
  } else {
    const prep = await dmEval(
      'window.__TTF_DM_ENGINE__ ? window.__TTF_DM_ENGINE__.prepareSendMessage(' +
        JSON.stringify(text) + ') : null'
    );
    if (!prep || !prep.ok) return { ok: false, reason: 'editor_not_found' };
  }

  await new Promise((r) => setTimeout(r, 220));
  if (!dmEngineWin || dmEngineWin.isDestroyed()) return { ok: false };

  // 3) Отправляем: сначала жмём Enter (нативный хоткей Draft.js в TikTok), если кнопка отправки осталась — кликаем по [data-e2e="dm-new-send-btn"]
  wc.focus();
  wc.sendInputEvent({ type: 'keyDown', keyCode: 'Return' });
  await new Promise((r) => setTimeout(r, 35));
  wc.sendInputEvent({ type: 'keyUp', keyCode: 'Return' });
  await new Promise((r) => setTimeout(r, 200));

  const sendBtnStill = await dmEval(
    'window.__TTF_DM_ENGINE__ && window.__TTF_DM_ENGINE__.locateSendButton ? window.__TTF_DM_ENGINE__.locateSendButton() : null'
  );
  if (sendBtnStill && sendBtnStill.ok) {
    wc.sendInputEvent({ type: 'mouseMove', x: sendBtnStill.x, y: sendBtnStill.y });
    wc.sendInputEvent({ type: 'mouseDown', x: sendBtnStill.x, y: sendBtnStill.y, button: 'left', clickCount: 1 });
    await new Promise((r) => setTimeout(r, 40));
    wc.sendInputEvent({ type: 'mouseUp', x: sendBtnStill.x, y: sendBtnStill.y, button: 'left', clickCount: 1 });
    await new Promise((r) => setTimeout(r, 180));
  }

  await new Promise((r) => setTimeout(r, 420));
  await dmEval('window.__TTF_DM_ENGINE__ ? window.__TTF_DM_ENGINE__.emitSnapshot(true) : null');
  logDmDebug('dm-sent', 'len=' + text.length + (Number.isInteger(replyToDomIndex) ? ' reply=' + replyToDomIndex : ''));
  return { ok: true };
}

async function sendTextToDmContacts(contacts, messageText) {
  if (!Array.isArray(contacts) || !contacts.length || !messageText) {
    return { ok: false, sentCount: 0 };
  }
  ensureDmEngine();
  let sent = 0;
  for (const c of contacts) {
    const opened = await openDmChatTrusted(c.id || '', null, c.name || c.handle || '');
    if (!opened || !opened.ok) continue;
    await new Promise((r) => setTimeout(r, 240));
    const res = await sendTrustedDmText(messageText, null);
    if (res && res.ok) {
      sent++;
      await new Promise((r) => setTimeout(r, 280));
    }
  }
  if (sent > 0) {
    recordRecentContactsList(contacts);
    await dmEval('window.__TTF_DM_ENGINE__ ? window.__TTF_DM_ENGINE__.emitSnapshot(true) : null');
  }
  return { ok: sent > 0, sentCount: sent };
}

const STORIES_MAIN_WORLD_TAP = `(() => {
  if (window.__TTF_STORIES_TAP__) return true;
  window.__TTF_STORIES_TAP__ = true;
  const map = (window.__TTF_STORIES_MAP__ = window.__TTF_STORIES_MAP__ || new Map());
  window.__TTF_STORIES_HAS_BATCH__ = false;

  const firstUrl = (obj) => {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    if (Array.isArray(obj.url_list) && obj.url_list.length) return obj.url_list[0];
    if (Array.isArray(obj.urlList) && obj.urlList.length) return obj.urlList[0];
    return '';
  };
  const pickAvatar = (u) => {
    if (!u) return '';
    return firstUrl(u.avatarThumb) || firstUrl(u.avatar_thumb) || firstUrl(u.avatarMedium) || firstUrl(u.avatarLarger) || firstUrl(u.avatar) || '';
  };

  const upsert = (u, extra) => {
    if (!u || typeof u !== 'object') return;
    if (u.UserStoryStatus === 0 && !(extra && extra.firstItemId)) return;
    const uid = String(u.id || u.uid || (extra && extra.authorId) || '').trim();
    const handle = String(u.uniqueId || u.unique_id || '').replace(/^@/, '').trim();
    const name = String(u.nickname || handle || '').trim();
    if (!name && !handle) return;
    const key = uid || handle.toLowerCase() || name.toLowerCase();
    const prev = map.get(key) || {};
    const nextHandle = handle || prev.handle || '';
    const itemId = (extra && extra.firstItemId) || prev.firstItemId || '';
    const isPhoto = Boolean((extra && extra.isPhoto) || prev.isPhoto);
    const directUrl =
      itemId && nextHandle
        ? 'https://www.tiktok.com/@' + nextHandle + '/' + (isPhoto ? 'photo' : 'video') + '/' + itemId
        : itemId
          ? 'https://www.tiktok.com/@_/' + (isPhoto ? 'photo' : 'video') + '/' + itemId
          : nextHandle
            ? 'https://www.tiktok.com/@' + nextHandle
            : prev.url || '';
    map.set(key, {
      id: key,
      authorId: uid || prev.authorId || '',
      name: name || prev.name || nextHandle,
      handle: nextHandle,
      avatar: pickAvatar(u) || prev.avatar || '',
      url: directUrl,
      firstItemId: itemId,
      isPhoto,
      storyCount: Number((extra && extra.storyCount) || prev.storyCount || 1),
      allViewed: typeof (extra && extra.allViewed) === 'boolean'
        ? extra.allViewed
        : typeof prev.allViewed === 'boolean'
          ? prev.allViewed
          : u.UserStoryStatus === 2,
      hasStory: true,
      hasActiveRing: true,
      order: prev.order ?? map.size
    });
  };

  const handle = (url, data) => {
    if (!data || typeof data !== 'object') return;
    if (Array.isArray(data.storyUsers)) {
      for (const entry of data.storyUsers) upsert(entry && entry.user ? entry.user : entry, null);
    }
    if (Array.isArray(data.batchStoryItemLists)) {
      for (const batch of data.batchStoryItemLists) {
        if (!batch || !Array.isArray(batch.itemList) || !batch.itemList.length) continue;
        const firstItem = batch.itemList[0];
        const author = firstItem && firstItem.author ? firstItem.author : null;
        const firstItemId = String((firstItem && (firstItem.id || firstItem.aweme_id)) || '');
        const isPhoto = Boolean(firstItem && (firstItem.imagePost || Number(firstItem.aweme_type) === 150));
        upsert(author || { id: batch.AuthorId }, {
          authorId: String(batch.AuthorId || ''),
          firstItemId,
          isPhoto,
          storyCount: Number(batch.TotalCount || batch.itemList.length || 1),
          allViewed: Boolean(batch.AllViewed)
        });
        window.__TTF_STORIES_HAS_BATCH__ = true;
      }
    }
  };

  const hook = () => {
    const cf = window.fetch;
    if (typeof cf === 'function' && !cf.__ttfSt) {
      const wf = function(...args) {
        const p = cf.apply(this, args);
        try {
          const u = typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url) || '';
          if (u.includes('/api/story/')) {
            p.then((r) => r && r.ok && r.clone().json().then((j) => handle(u, j))).catch(() => {});
          }
        } catch {}
        return p;
      };
      wf.__ttfSt = true;
      try { window.fetch = wf; } catch {}
    }
    const X = window.XMLHttpRequest;
    if (X && X.prototype && !X.prototype.open.__ttfSt) {
      const oo = X.prototype.open;
      const os = X.prototype.send;
      const wo = function(m, u) { this.__stU = String(u || ''); return oo.apply(this, arguments); };
      wo.__ttfSt = true;
      const ws = function() {
        const u = this.__stU || '';
        if (u.includes('/api/story/')) {
          this.addEventListener('load', () => {
            try { if (this.status >= 200 && this.status < 300) handle(u, JSON.parse(this.responseText)); } catch {}
          });
        }
        return os.apply(this, arguments);
      };
      ws.__ttfSt = true;
      try { X.prototype.open = wo; X.prototype.send = ws; } catch {}
    }
  };
  hook();
  return true;
})();`;

/**
 * Загружает ПОЛНЫЙ реальный список историй друзей через официальный SPA-переход TikTok «Друзья»
 * (/api/story/user_list + /api/story/batch/item_list), а затем мгновенно уничтожает фоновое окно.
 */
async function refreshFriendsStoriesInBackground(force) {
  const now = Date.now();
  if (storiesFetchInFlight) return;
  if (!force && now - lastStoriesFetchAt < 60000 && apiFriendsStories.length > 0) return;

  storiesFetchInFlight = true;
  lastStoriesFetchAt = now;
  let fetcherWin = null;
  try {
    logDmDebug('stories-fetch-start', force ? 'forced' : 'auto');
    const ttPartition = getActivePartition('tiktok');
    if (ttPartition) ensurePartitionSession(ttPartition);
    fetcherWin = new BrowserWindow({
      width: 420,
      height: 700,
      show: false,
      paintWhenInitiallyHidden: true,
      skipTaskbar: true,
      webPreferences: {
        partition: ttPartition || undefined,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false
      }
    });
    fetcherWin.webContents.setAudioMuted(true);
    fetcherWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    fetcherWin.webContents.on('dom-ready', () => {
      if (fetcherWin && !fetcherWin.isDestroyed()) {
        fetcherWin.webContents.executeJavaScript(STORIES_MAIN_WORLD_TAP, true).catch(() => {});
      }
    });

    await fetcherWin.loadURL('https://www.tiktok.com/foryou?lang=ru', { userAgent: CHROME_UA }).catch(() => {});
    for (let i = 0; i < 18 && fetcherWin && !fetcherWin.isDestroyed(); i++) {
      await new Promise((r) => setTimeout(r, 300));
      await fetcherWin.webContents.executeJavaScript(STORIES_MAIN_WORLD_TAP, true).catch(() => {});
      const clicked = await fetcherWin.webContents
        .executeJavaScript(
          '(() => { const a = document.querySelector(\'[data-e2e="nav-friends"], a[href*="/friends"]\'); if (a) { a.click(); return true; } return false; })()',
          true
        )
        .catch(() => false);
      if (clicked) break;
    }

    // Ждём ответы /api/story/user_list и /api/story/batch/item_list (до 6.5 с)
    for (let i = 0; i < 22 && fetcherWin && !fetcherWin.isDestroyed(); i++) {
      await new Promise((r) => setTimeout(r, 300));
      const snap = await fetcherWin.webContents
        .executeJavaScript(
          '(() => ({ hasBatch: Boolean(window.__TTF_STORIES_HAS_BATCH__), list: window.__TTF_STORIES_MAP__ ? Array.from(window.__TTF_STORIES_MAP__.values()).sort((a,b)=>(a.order??999)-(b.order??999)) : [] }))()',
          true
        )
        .catch(() => null);
      if (snap && Array.isArray(snap.list) && snap.list.length > 0) {
        apiFriendsStories = snap.list.filter((s) => s && s.name && !isInvalidDmChatName(s.name, ''));
        if (latestDmSnapshot) {
          latestDmSnapshot = {
            ...latestDmSnapshot,
            stories: mergeAllRealStories(latestDmSnapshot.stories)
          };
          if (messagesWin && !messagesWin.isDestroyed()) {
            messagesWin.webContents.send('messages:snapshot', latestDmSnapshot);
          }
        }
        if (snap.hasBatch && apiFriendsStories.some((s) => s.firstItemId)) {
          await new Promise((r) => setTimeout(r, 500));
          // Забираем финальный полный набор после batch
          const finalSnap = await fetcherWin.webContents
            .executeJavaScript(
              'window.__TTF_STORIES_MAP__ ? Array.from(window.__TTF_STORIES_MAP__.values()).sort((a,b)=>(a.order??999)-(b.order??999)) : []',
              true
            )
            .catch(() => null);
          if (Array.isArray(finalSnap) && finalSnap.length > 0) {
            apiFriendsStories = finalSnap.filter((s) => s && s.name && !isInvalidDmChatName(s.name, ''));
            if (latestDmSnapshot) {
              latestDmSnapshot = {
                ...latestDmSnapshot,
                stories: mergeAllRealStories(latestDmSnapshot.stories)
              };
              if (messagesWin && !messagesWin.isDestroyed()) {
                messagesWin.webContents.send('messages:snapshot', latestDmSnapshot);
              }
            }
          }
          break;
        }
      }
    }
    logDmDebug('stories-fetch-done', 'count=' + apiFriendsStories.length);
  } catch (err) {
    logDmDebug('stories-fetch-err', String(err));
  } finally {
    storiesFetchDoneResolver = null;
    storiesFetchInFlight = false;
    if (fetcherWin && !fetcherWin.isDestroyed()) {
      try { fetcherWin.destroy(); } catch {}
    }
  }
}

function mergeAllRealStories(domStories) {
  const out = [];
  const seen = new Set();
  const push = (s) => {
    if (!s || !s.name || isInvalidDmChatName(s.name, '')) return;
    const key = String(s.handle || s.authorId || s.name).trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push({
      id: key,
      name: String(s.name).trim(),
      handle: String(s.handle || '').replace(/^@/, '').trim(),
      avatar: String(s.avatar || ''),
      url: String(s.url || (s.handle ? 'https://www.tiktok.com/@' + s.handle : '')),
      storyCount: Number(s.storyCount || 1),
      allViewed: Boolean(s.allViewed),
      hasStory: true,
      hasActiveRing: true
    });
  };
  // 1) Приоритет — официальный API /api/story/user_list + /api/story/batch/item_list (все друзья с реальными историями!)
  for (const s of apiFriendsStories) push(s);
  // 2) Дополняем реальными историями из DOM /messages
  if (Array.isArray(domStories)) {
    for (const s of domStories) push(s);
  }
  return out;
}

const INVALID_DM_NAME_RE =
  /^(?:(?:вы\s+)?(?:поделил(?:ся|ась|ись)|отреагировал[аи]?|лайкнул[аи]?|отправил[аи]?|прислал[аи]?|переслал[аи]?|упомянул[аи]?|ответил[аи]?|просмотрел[аи]?|начал[аи]?)|поделил(?:ся|ась|ись)\s+(?:видео|фото|публикац|истори|ссылк|профил)|(?:you\s+)?(?:shared|sent|reacted|liked|replied|mentioned)\s+(?:a\s+)?(?:video|photo|story|post|message|link|sticker|gif)|сообщения|messages|запросы|requests|настройки|settings|скачать контакты|загрузка|loading|\d{1,2}:\d{2}|\d{1,2}\.\d{1,2}(?:\.\d{2,4})?|\d+)$/i;

function isInvalidDmChatName(name, lastMessage) {
  const n = String(name || '').replace(/\s+/g, ' ').trim();
  if (!n || n.length > 64) return true;
  if (INVALID_DM_NAME_RE.test(n)) return true;
  if (n.includes('💬 Комментарий')) return true;
  const lm = String(lastMessage || '').replace(/\s+/g, ' ').trim();
  if (lm && lm.toLowerCase() === n.toLowerCase()) return true;
  return false;
}

function normalizeTikTokVideoUrl(rawUrl) {
  const u = String(rawUrl || '').trim();
  if (!u) return '';
  const bare = u.match(/^https?:\/\/(?:www\.|m\.)?tiktok\.com\/(video|photo)\/(\d{12,})(.*)$/i);
  if (bare) {
    return 'https://www.tiktok.com/@_/' + bare[1].toLowerCase() + '/' + bare[2] + (bare[3] || '');
  }
  return u;
}

function handleDmSnapshot(rawSnapshot) {
  if (!rawSnapshot || typeof rawSnapshot !== 'object') return;
  const snapshot = { ...rawSnapshot };

  const incomingValid = Array.isArray(snapshot.conversations)
    ? snapshot.conversations.filter((c) => c && c.id && !isInvalidDmChatName(c.name, c.lastMessage))
    : [];

  // Сохраняем все валидные чаты в кэш, но всегда сохраняем свежий порядок DOM сверху!
  if (incomingValid.length > 0) {
    const incomingIds = new Set();
    const ordered = [];
    for (const c of incomingValid) {
      incomingIds.add(c.id);
      const prev = cachedDmConversations.get(c.id) || {};
      const merged = {
        ...prev,
        ...c,
        avatar: c.avatar || prev.avatar || '',
        handle: c.handle || prev.handle || '',
        lastMessage: c.lastMessage || prev.lastMessage || ''
      };
      cachedDmConversations.set(c.id, merged);
      ordered.push(merged);
    }
    for (const [id, cached] of cachedDmConversations.entries()) {
      if (incomingIds.has(id)) continue;
      if (isInvalidDmChatName(cached.name, cached.lastMessage)) {
        cachedDmConversations.delete(id);
        continue;
      }
      ordered.push({ ...cached, index: null, stale: true });
    }
    snapshot.conversations = ordered;
  } else if (snapshot.loggedIn !== false && cachedDmConversations.size > 0) {
    snapshot.conversations = Array.from(cachedDmConversations.values()).filter(
      (c) => c && !isInvalidDmChatName(c.name, c.lastMessage)
    );
    snapshot.loading = false;
  } else {
    snapshot.conversations = [];
  }

  const validStories = mergeAllRealStories(snapshot.stories);
  if (validStories.length > 0) {
    cachedDmStories.length = 0;
    cachedDmStories.push(...validStories);
    snapshot.stories = validStories;
  } else if (cachedDmStories.length > 0 && apiFriendsStories.length > 0) {
    snapshot.stories = [...cachedDmStories];
  } else {
    snapshot.stories = [];
  }

  latestDmSnapshot = snapshot;

  if (
    !dmLoggedFirstChats &&
    Array.isArray(snapshot.conversations) &&
    snapshot.conversations.length > 0
  ) {
    dmLoggedFirstChats = true;
    logDmDebug('first-chats-loaded', 'count=' + snapshot.conversations.length + ' href=' + (snapshot.href || ''));
    writeDmDebug('first-chats:' + snapshot.conversations.length);
  }

  if (messagesWin && !messagesWin.isDestroyed()) {
    messagesWin.webContents.send('messages:snapshot', snapshot);
  }

  if (commentsWin && !commentsWin.isDestroyed()) {
    commentsWin.webContents.send('comments:contacts', getMergedShareContacts());
  }

  if (win && !win.isDestroyed()) {
    win.webContents.send('messages:unread', Number(snapshot.unreadTotal) || 0);
    if (Array.isArray(snapshot.conversations) && snapshot.conversations.length > 0) {
      const contacts = snapshot.conversations.map((c) => ({
        id: c.id,
        name: c.name,
        handle: c.handle,
        avatar: c.avatar,
        source: 'messages'
      }));
      win.webContents.send('messages:contacts', contacts);
    }
  }
}

/* ─── Окна приложения ────────────────────────────────────────────── */

function createWindow() {
  const bounds = initialBounds();

  win = new BrowserWindow({
    ...bounds,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    maxWidth: MAX_WIDTH,
    maxHeight: MAX_HEIGHT,
    title: APP_TITLE,
    icon: APP_ICON,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: true,
    maximizable: false,
    fullscreenable: false,
    backgroundColor: '#00000000',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(APP_DIR, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true,
      spellcheck: false,
      backgroundThrottling: false
    }
  });

  win.setMenuBarVisibility(false);
  win.setAlwaysOnTop(state.alwaysOnTop, 'floating');
  win.setOpacity(state.opacity);

  win.loadFile(path.join(APP_DIR, 'index.html'));

  win.once('ready-to-show', () => {
    win.show();
    win.focus();
  });

  win.on('move', () => {
    syncDockedPanels();
    scheduleSave();
  });

  win.on('resize', () => {
    syncDockedPanels();
    notifyBoundsChanged();
    scheduleSave();
  });

  win.on('minimize', () => {
    if (commentsWin && !commentsWin.isDestroyed() && state.commentsDocked) {
      commentsWin.minimize();
    }
    if (messagesWin && !messagesWin.isDestroyed() && state.messagesDocked) {
      messagesWin.minimize();
    }
    if (ytRecsWin && !ytRecsWin.isDestroyed() && state.ytRecsDocked) {
      ytRecsWin.minimize();
    }
  });

  win.on('restore', () => {
    if (commentsWin && !commentsWin.isDestroyed() && state.commentsDocked) {
      if (commentsWin.isMinimized()) commentsWin.restore();
    }
    if (messagesWin && !messagesWin.isDestroyed() && state.messagesDocked) {
      if (messagesWin.isMinimized()) messagesWin.restore();
    }
    if (ytRecsWin && !ytRecsWin.isDestroyed() && state.ytRecsDocked) {
      if (ytRecsWin.isMinimized()) ytRecsWin.restore();
    }
    syncDockedPanels();
  });

  win.on('close', () => {
    cancelBoundsAnimation();
    saveStateNow();
    if (commentsWin && !commentsWin.isDestroyed()) {
      commentsWin.destroy();
      commentsWin = null;
    }
    if (messagesWin && !messagesWin.isDestroyed()) {
      messagesWin.destroy();
      messagesWin = null;
    }
    if (ytRecsWin && !ytRecsWin.isDestroyed()) {
      ytRecsWin.destroy();
      ytRecsWin = null;
    }
    if (dmEngineWin && !dmEngineWin.isDestroyed()) {
      dmEngineWin.destroy();
      dmEngineWin = null;
    }
    if (ytRecsEngineWin && !ytRecsEngineWin.isDestroyed()) {
      ytRecsEngineWin.destroy();
      ytRecsEngineWin = null;
    }
    if (adguardSettingsWin && !adguardSettingsWin.isDestroyed()) {
      adguardSettingsWin.destroy();
      adguardSettingsWin = null;
    }
    if (sponsorBlockSettingsWin && !sponsorBlockSettingsWin.isDestroyed()) {
      sponsorBlockSettingsWin.destroy();
      sponsorBlockSettingsWin = null;
    }
    if (authLoginWin && !authLoginWin.isDestroyed()) {
      authLoginWin.destroy();
      authLoginWin = null;
    }
  });

  win.on('closed', () => {
    win = null;
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: 'deny' };
  });
}

function createOrShowCommentsWindow(initialPayload) {
  if (initialPayload && typeof initialPayload === 'object') {
    latestCommentsPayload = initialPayload;
  }

  if (commentsWin && !commentsWin.isDestroyed()) {
    if (commentsWin.isMinimized()) commentsWin.restore();
    if (state.commentsDocked) syncDockedPanels();
    commentsWin.show();
    commentsWin.focus();
    if (latestCommentsPayload) {
      commentsWin.webContents.send('comments:data', latestCommentsPayload);
    }
    notifyCommentsWindowState();
    return;
  }

  const dockedBounds = computeDockedPanelBounds('comments');
  let startBounds = dockedBounds;

  if (!state.commentsDocked && state.commentsBounds && boundsAreVisible(state.commentsBounds)) {
    startBounds = state.commentsBounds;
  } else {
    state.commentsDocked = true;
  }

  if (!startBounds) {
    const area = screen.getPrimaryDisplay().workArea;
    startBounds = {
      x: Math.round(area.x + 120),
      y: Math.round(area.y + 80),
      width: COMMENTS_DEFAULT_WIDTH,
      height: 680
    };
  }

  commentsWin = new BrowserWindow({
    ...startBounds,
    minWidth: COMMENTS_MIN_WIDTH,
    minHeight: COMMENTS_MIN_HEIGHT,
    maxWidth: 540,
    maxHeight: 1140,
    title: 'Комментарии · ' + APP_TITLE,
    icon: APP_ICON,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: true,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    backgroundColor: '#00000000',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(APP_DIR, 'comments-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true
    }
  });

  commentsWin.setMenuBarVisibility(false);
  commentsWin.setAlwaysOnTop(state.alwaysOnTop, 'floating');
  commentsWin.setOpacity(state.opacity);

  commentsWin.loadFile(path.join(APP_DIR, 'comments.html'));

  const pushInitialToComments = () => {
    if (!commentsWin || commentsWin.isDestroyed()) return;
    notifyCommentsWindowState();
    if (latestCommentsPayload) {
      commentsWin.webContents.send('comments:data', latestCommentsPayload);
    }
  };

  commentsWin.once('ready-to-show', () => {
    if (!commentsWin || commentsWin.isDestroyed()) return;
    if (state.commentsDocked) syncDockedPanels();
    commentsWin.show();
    pushInitialToComments();
  });

  commentsWin.webContents.on('did-finish-load', pushInitialToComments);

  commentsWin.on('move', () => {
    if (isSyncingDock || !commentsWin || commentsWin.isDestroyed()) return;
    const ideal = computeDockedPanelBounds('comments');
    const cur = commentsWin.getBounds();
    if (ideal) {
      const dist = Math.hypot(cur.x - ideal.x, cur.y - ideal.y);
      if (state.commentsDocked && dist > 32) {
        state.commentsDocked = false;
        notifyCommentsWindowState();
      } else if (!state.commentsDocked && dist < 18) {
        state.commentsDocked = true;
        syncDockedPanels();
        notifyCommentsWindowState();
      }
    }
    scheduleSave();
  });

  commentsWin.on('resize', () => {
    if (isSyncingDock || !commentsWin || commentsWin.isDestroyed()) return;
    scheduleSave();
  });

  commentsWin.on('closed', () => {
    commentsWin = null;
    notifyCommentsWindowState();
  });

  commentsWin.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: 'deny' };
  });
}

function closeCommentsWindow() {
  if (commentsWin && !commentsWin.isDestroyed()) {
    commentsWin.close();
  }
}

function createOrShowMessagesWindow(platform) {
  if (platform === 'instagram' || platform === 'tiktok') {
    messagesPlatform = platform;
  }
  if (messagesPlatform === 'tiktok') {
    ensureDmEngine();
  } else {
    const igPart = getActivePartition('instagram');
    if (igPart) ensurePartitionSession(igPart);
  }

  if (messagesWin && !messagesWin.isDestroyed()) {
    if (messagesWin.isMinimized()) messagesWin.restore();
    if (state.messagesDocked) syncDockedPanels();
    messagesWin.show();
    messagesWin.focus();
    pushMessagesMode();
    if (messagesPlatform === 'tiktok' && latestDmSnapshot) {
      messagesWin.webContents.send('messages:snapshot', latestDmSnapshot);
    }
    notifyMessagesWindowState();
    return;
  }

  const dockedBounds = computeDockedPanelBounds('messages');
  let startBounds = dockedBounds;

  if (!state.messagesDocked && state.messagesBounds && boundsAreVisible(state.messagesBounds)) {
    startBounds = state.messagesBounds;
  } else {
    state.messagesDocked = true;
  }

  if (!startBounds) {
    const area = screen.getPrimaryDisplay().workArea;
    startBounds = {
      x: Math.round(area.x + 80),
      y: Math.round(area.y + 80),
      width: MESSAGES_DEFAULT_WIDTH,
      height: 680
    };
  }

  messagesWin = new BrowserWindow({
    ...startBounds,
    minWidth: MESSAGES_MIN_WIDTH,
    minHeight: MESSAGES_MIN_HEIGHT,
    maxWidth: MESSAGES_MAX_WIDTH,
    maxHeight: 1140,
    title: 'Сообщения · ' + APP_TITLE,
    icon: APP_ICON,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: true,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    backgroundColor: '#00000000',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(APP_DIR, 'messages-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true,
      spellcheck: true
    }
  });

  messagesWin.setMenuBarVisibility(false);
  messagesWin.setAlwaysOnTop(state.alwaysOnTop, 'floating');
  messagesWin.setOpacity(state.opacity);

  messagesWin.loadFile(path.join(APP_DIR, 'messages.html'));

  const pushInitialDm = () => {
    if (!messagesWin || messagesWin.isDestroyed()) return;
    notifyMessagesWindowState();
    if (latestDmSnapshot) {
      messagesWin.webContents.send('messages:snapshot', latestDmSnapshot);
    } else if (dmEngineReady) {
      dmEval('window.__TTF_DM_ENGINE__ ? window.__TTF_DM_ENGINE__.emitSnapshot(true) : null');
    }
  };

  messagesWin.once('ready-to-show', () => {
    if (!messagesWin || messagesWin.isDestroyed()) return;
    if (state.messagesDocked) syncDockedPanels();
    messagesWin.show();
    pushInitialDm();
  });

  messagesWin.webContents.on('did-finish-load', pushInitialDm);

  messagesWin.on('move', () => {
    if (isSyncingDock || !messagesWin || messagesWin.isDestroyed()) return;
    const ideal = computeDockedPanelBounds('messages');
    const cur = messagesWin.getBounds();
    if (ideal) {
      const dist = Math.hypot(cur.x - ideal.x, cur.y - ideal.y);
      if (state.messagesDocked && dist > 32) {
        state.messagesDocked = false;
        notifyMessagesWindowState();
      } else if (!state.messagesDocked && dist < 18) {
        state.messagesDocked = true;
        syncDockedPanels();
        notifyMessagesWindowState();
      }
    }
    scheduleSave();
  });

  messagesWin.on('resize', () => {
    if (isSyncingDock || !messagesWin || messagesWin.isDestroyed()) return;
    scheduleSave();
  });

  messagesWin.on('closed', () => {
    messagesWin = null;
    notifyMessagesWindowState();
  });

  messagesWin.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: 'deny' };
  });
}

function closeMessagesWindow() {
  if (messagesWin && !messagesWin.isDestroyed()) {
    messagesWin.close();
  }
}

function getMessagesModePayload() {
  const plat = messagesPlatform === 'instagram' ? 'instagram' : 'tiktok';
  const acc = getActiveAccount(plat);
  return {
    platform: plat,
    partition: acc && acc.partition ? acc.partition : '',
    accountLabel: (acc && (acc.handle ? '@' + acc.handle : acc.label)) || 'Основной'
  };
}

function pushMessagesMode() {
  if (messagesWin && !messagesWin.isDestroyed()) {
    messagesWin.webContents.send('messages:mode', getMessagesModePayload());
  }
}

/* ─── Фоновый движок и отдельное окно рекомендаций YouTube ───────── */

function resetYtRecsEngineForAccount() {
  latestYtRecsEngineSnapshot = null;
  ytRecsEngineReady = false;
  ytRecsUsedPopularFallback = false;
  if (ytRecsEngineWin && !ytRecsEngineWin.isDestroyed()) {
    try { ytRecsEngineWin.destroy(); } catch {}
    ytRecsEngineWin = null;
  }
  ytRecsEnginePartition = '';
}

function getYtRecsTargetUrl(tab, query) {
  if (tab === 'search' && query) {
    return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(query) + '&hl=ru';
  }
  if (tab === 'subscriptions') return YOUTUBE_SUBS_URL;
  return YOUTUBE_HOME_URL;
}

function ensureYtRecsEngine(initialUrl) {
  const wantPartition = getActivePartition('youtube');
  if (ytRecsEngineWin && !ytRecsEngineWin.isDestroyed() && ytRecsEnginePartition === wantPartition) {
    return ytRecsEngineWin;
  }
  if (ytRecsEngineWin && !ytRecsEngineWin.isDestroyed()) {
    resetYtRecsEngineForAccount();
  }

  ytRecsEngineReady = false;
  ytRecsEnginePartition = wantPartition;
  if (wantPartition) ensurePartitionSession(wantPartition);

  ytRecsEngineWin = new BrowserWindow({
    width: 1120,
    height: 820,
    show: false,
    paintWhenInitiallyHidden: true,
    skipTaskbar: true,
    webPreferences: {
      preload: DM_ENGINE_PRELOAD,
      partition: wantPartition || undefined,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false
    }
  });

  ytRecsEngineWin.webContents.setAudioMuted(true);
  ytRecsEngineWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  const injectYtRecs = async () => {
    if (!ytRecsEngineWin || ytRecsEngineWin.isDestroyed()) return;
    try {
      const snap = await ytRecsEngineWin.webContents.executeJavaScript(YT_RECS_ENGINE.controller, true);
      ytRecsEngineReady = true;
      if (snap && typeof snap === 'object') {
        handleYtRecsEngineSnapshot(snap);
      }
    } catch {}
  };

  ytRecsEngineWin.webContents.on('dom-ready', () => {
    setTimeout(injectYtRecs, 220);
  });
  ytRecsEngineWin.webContents.on('did-finish-load', () => {
    setTimeout(injectYtRecs, 420);
  });
  ytRecsEngineWin.webContents.on('did-navigate-in-page', () => {
    setTimeout(injectYtRecs, 500);
  });
  ytRecsEngineWin.on('closed', () => {
    ytRecsEngineWin = null;
    ytRecsEngineReady = false;
  });

  ytRecsEngineWin
    .loadURL(initialUrl || getYtRecsTargetUrl(ytRecsActiveTab, ytRecsSearchQuery), { userAgent: CHROME_UA })
    .catch(() => {});

  return ytRecsEngineWin;
}

function buildYtRecsSnapshotForUi() {
  const base = latestYtRecsEngineSnapshot || {
    tab: 'home',
    query: ytRecsSearchQuery,
    loggedIn: null,
    loading: true,
    chips: [],
    activeChip: '',
    items: []
  };

  let items = Array.isArray(base.items) ? base.items : [];
  let loading = Boolean(base.loading);
  let chips = Array.isArray(base.chips) ? base.chips : [];

  if (ytRecsActiveTab === 'related') {
    items = Array.isArray(latestYtRelatedItems) ? latestYtRelatedItems : [];
    loading = items.length === 0 && Boolean(latestYtNowPlaying && latestYtNowPlaying.videoId);
    chips = [];
  } else if (ytRecsActiveTab === 'shorts') {
    const onlyShorts = items.filter((it) => it && it.isShort);
    items = onlyShorts.length > 0 ? onlyShorts : items;
    chips = [];
  }

  const acc = getActiveAccount('youtube');
  return {
    tab: ytRecsActiveTab,
    query: ytRecsSearchQuery,
    loggedIn: base.loggedIn,
    loading,
    chips,
    activeChip: base.activeChip || '',
    items,
    nowPlaying: latestYtNowPlaying,
    accountLabel: (acc && (acc.handle ? '@' + acc.handle : acc.label)) || 'Основной'
  };
}

let ytRecsUsedPopularFallback = false;

function handleYtRecsEngineSnapshot(snap) {
  if (!snap || typeof snap !== 'object') return;
  // На свежем незалогиненном YouTube главная пустая («Начните смотреть видео...») —
  // автоматически подгружаем популярные видео, чтобы рекомендации работали сразу даже без входа!
  if (
    ytRecsActiveTab === 'home' &&
    !ytRecsUsedPopularFallback &&
    snap.loggedIn === false &&
    snap.isAnonymousEmptyHome &&
    (!Array.isArray(snap.items) || snap.items.length === 0) &&
    ytRecsEngineWin &&
    !ytRecsEngineWin.isDestroyed()
  ) {
    ytRecsUsedPopularFallback = true;
    ytRecsEngineWin
      .loadURL('https://www.youtube.com/results?search_query=' + encodeURIComponent('популярные видео 2026') + '&hl=ru', {
        userAgent: CHROME_UA
      })
      .catch(() => {});
    return;
  }
  if (snap.loggedIn === true) {
    ytRecsUsedPopularFallback = false;
  }
  latestYtRecsEngineSnapshot = snap;
  if (ytRecsWin && !ytRecsWin.isDestroyed()) {
    ytRecsWin.webContents.send('yt-recs:snapshot', buildYtRecsSnapshotForUi());
  }
}

function createOrShowYtRecsWindow() {
  ensureYtRecsEngine();

  if (ytRecsWin && !ytRecsWin.isDestroyed()) {
    if (ytRecsWin.isMinimized()) ytRecsWin.restore();
    if (state.ytRecsDocked) syncDockedPanels();
    ytRecsWin.show();
    ytRecsWin.focus();
    ytRecsWin.webContents.send('yt-recs:snapshot', buildYtRecsSnapshotForUi());
    notifyYtRecsWindowState();
    return;
  }

  const dockedBounds = computeDockedPanelBounds('ytRecs');
  let startBounds = dockedBounds;
  if (!state.ytRecsDocked && state.ytRecsBounds && boundsAreVisible(state.ytRecsBounds)) {
    startBounds = state.ytRecsBounds;
  } else {
    state.ytRecsDocked = true;
  }

  if (!startBounds) {
    const area = screen.getPrimaryDisplay().workArea;
    startBounds = {
      x: Math.round(area.x + 80),
      y: Math.round(area.y + 80),
      width: YT_RECS_DEFAULT_WIDTH,
      height: 680
    };
  }

  ytRecsWin = new BrowserWindow({
    ...startBounds,
    minWidth: YT_RECS_MIN_WIDTH,
    minHeight: YT_RECS_MIN_HEIGHT,
    maxWidth: YT_RECS_MAX_WIDTH,
    maxHeight: 1140,
    title: 'Рекомендации YouTube · ' + APP_TITLE,
    icon: APP_ICON,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: true,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    backgroundColor: '#00000000',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(APP_DIR, 'youtube-recs-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true
    }
  });

  ytRecsWin.setMenuBarVisibility(false);
  ytRecsWin.setAlwaysOnTop(state.alwaysOnTop, 'floating');
  ytRecsWin.setOpacity(state.opacity);
  ytRecsWin.loadFile(path.join(APP_DIR, 'youtube-recs.html'));

  const pushInitial = () => {
    if (!ytRecsWin || ytRecsWin.isDestroyed()) return;
    notifyYtRecsWindowState();
    ytRecsWin.webContents.send('yt-recs:snapshot', buildYtRecsSnapshotForUi());
  };

  ytRecsWin.once('ready-to-show', () => {
    if (!ytRecsWin || ytRecsWin.isDestroyed()) return;
    if (state.ytRecsDocked) syncDockedPanels();
    ytRecsWin.show();
    pushInitial();
  });

  ytRecsWin.webContents.on('did-finish-load', pushInitial);

  ytRecsWin.on('move', () => {
    if (isSyncingDock || !ytRecsWin || ytRecsWin.isDestroyed()) return;
    const ideal = computeDockedPanelBounds('ytRecs');
    const cur = ytRecsWin.getBounds();
    if (ideal) {
      const dist = Math.hypot(cur.x - ideal.x, cur.y - ideal.y);
      if (state.ytRecsDocked && dist > 32) {
        state.ytRecsDocked = false;
        notifyYtRecsWindowState();
      } else if (!state.ytRecsDocked && dist < 18) {
        state.ytRecsDocked = true;
        syncDockedPanels();
        notifyYtRecsWindowState();
      }
    }
    scheduleSave();
  });

  ytRecsWin.on('resize', () => {
    if (isSyncingDock || !ytRecsWin || ytRecsWin.isDestroyed()) return;
    scheduleSave();
  });

  ytRecsWin.on('closed', () => {
    ytRecsWin = null;
    notifyYtRecsWindowState();
  });

  ytRecsWin.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: 'deny' };
  });
}

function closeYtRecsWindow() {
  if (ytRecsWin && !ytRecsWin.isDestroyed()) {
    ytRecsWin.close();
  }
}

function openExternal(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      shell.openExternal(parsed.toString());
    }
  } catch {}
}

function isTikTokUrl(url) {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'tiktok.com' ||
        parsed.hostname.endsWith('.tiktok.com'))
    );
  } catch {
    return false;
  }
}

function isInstagramUrl(url) {
  try {
    const parsed = new URL(url);
    const h = parsed.hostname.toLowerCase();
    return (
      parsed.protocol === 'https:' &&
      (h === 'instagram.com' ||
        h.endsWith('.instagram.com') ||
        h === 'facebook.com' ||
        h.endsWith('.facebook.com') ||
        h === 'meta.com' ||
        h.endsWith('.meta.com'))
    );
  } catch {
    return false;
  }
}

function isInstagramMediaUrl(url) {
  return isInstagramUrl(url) && /\/(?:reel|reels|p|tv)\/[A-Za-z0-9_-]+/.test(String(url));
}

function isYouTubeUrl(url) {
  try {
    const parsed = new URL(url);
    const h = parsed.hostname.toLowerCase();
    return (
      parsed.protocol === 'https:' &&
      (h === 'youtube.com' ||
        h.endsWith('.youtube.com') ||
        h === 'youtu.be' ||
        h === 'accounts.google.com' ||
        h === 'myaccount.google.com' ||
        h === 'consent.google.com' ||
        h === 'gds.google.com' ||
        h.endsWith('.google.com'))
    );
  } catch {
    return false;
  }
}

function isAllowedInAppUrl(url) {
  return isTikTokUrl(url) || isInstagramUrl(url) || isYouTubeUrl(url);
}

function isTikTokVideoUrl(url) {
  return isTikTokUrl(url) && /\/(?:video|photo)\/\d+/.test(String(url));
}

function isTikTokLiveUrl(url) {
  if (!isTikTokUrl(url)) return false;
  try {
    const parsed = new URL(url);
    return /^\/(?:live(?:\/|$)|@[^/]+\/live(?:\/|$))/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

function resolveTargetGuest(webContentsId) {
  if (Number.isInteger(webContentsId) && webContentsId > 0) {
    const wc = webContents.fromId(webContentsId);
    if (wc && !wc.isDestroyed()) return wc;
  }
  if (fallbackGuestWebContents && !fallbackGuestWebContents.isDestroyed()) {
    return fallbackGuestWebContents;
  }
  return null;
}

function setupGuestWebContents() {
  app.on('web-contents-created', (_event, contents) => {
    if (contents.getType() !== 'webview') return;

    if (contents.session) {
      configureSession(contents.session);
    }

    const isMessagesWebview = Boolean(
      messagesWin &&
        !messagesWin.isDestroyed() &&
        contents.hostWebContents &&
        contents.hostWebContents.id === messagesWin.webContents.id
    );

    if (!isMessagesWebview) {
      fallbackGuestWebContents = contents;
      contents.on('destroyed', () => {
        if (fallbackGuestWebContents === contents) fallbackGuestWebContents = null;
      });
    }

    let lastLiveRecoverAt = 0;
    const notifyLiveBlocked = (url, wasInPage) => {
      if (win && !win.isDestroyed()) {
        win.webContents.send('feed:live-blocked', {
          url: String(url || ''),
          wasInPage: Boolean(wasInPage),
          skipLives: state.skipLives !== false
        });
      }
    };

    const recoverFromLiveNavigation = (url, wasInPage) => {
      notifyLiveBlocked(url, wasInPage);
      const now = Date.now();
      if (now - lastLiveRecoverAt < 1200) return;
      lastLiveRecoverAt = now;
      try {
        if (contents.navigationHistory && contents.navigationHistory.canGoBack()) {
          const idx = contents.navigationHistory.getActiveIndex();
          const prevEntry = idx > 0 ? contents.navigationHistory.getEntryAtIndex(idx - 1) : null;
          if (prevEntry && prevEntry.url && !isTikTokLiveUrl(prevEntry.url)) {
            contents.navigationHistory.goBack();
            return;
          }
        }
      } catch {}
      try {
        contents.loadURL(TIKTOK_URL);
      } catch {}
    };

    contents.setWindowOpenHandler(({ url }) => {
      if (isMessagesWebview && (isTikTokVideoUrl(url) || isInstagramMediaUrl(url))) {
        if (win && !win.isDestroyed()) {
          win.show();
          win.webContents.send('messages:open-video', {
            url,
            platform: isInstagramMediaUrl(url) ? 'instagram' : 'tiktok',
            chatName: isInstagramMediaUrl(url) ? 'Direct' : 'Чат'
          });
        }
        return { action: 'deny' };
      }
      if (!isMessagesWebview && !state.menuOpen && isTikTokLiveUrl(url)) {
        notifyLiveBlocked(url, false);
        return { action: 'deny' };
      }
      openExternal(url);
      return { action: 'deny' };
    });

    contents.on('before-input-event', (event, input) => {
      if (input.type === 'keyDown' && input.key === 'F12') {
        event.preventDefault();
        if (contents.isDevToolsOpened()) {
          contents.closeDevTools();
        } else {
          contents.openDevTools({ mode: 'detach' });
        }
      }
    });

    contents.on('will-navigate', (event, url) => {
      if (isMessagesWebview && (isTikTokVideoUrl(url) || isInstagramMediaUrl(url))) {
        event.preventDefault();
        if (win && !win.isDestroyed()) {
          win.show();
          win.webContents.send('messages:open-video', {
            url,
            platform: isInstagramMediaUrl(url) ? 'instagram' : 'tiktok',
            chatName: isInstagramMediaUrl(url) ? 'Direct' : 'Чат'
          });
        }
        return;
      }
      if (!isMessagesWebview && !state.menuOpen && isTikTokLiveUrl(url)) {
        event.preventDefault();
        notifyLiveBlocked(url, false);
        return;
      }
      if (!isAllowedInAppUrl(url)) {
        event.preventDefault();
        openExternal(url);
      }
    });

    contents.on('will-redirect', (event, url) => {
      if (!isMessagesWebview && !state.menuOpen && isTikTokLiveUrl(url)) {
        event.preventDefault();
        notifyLiveBlocked(url, false);
      }
    });

    contents.on('did-navigate-in-page', (_event, url, isMainFrame) => {
      if (isMainFrame === false) return;
      if (!isMessagesWebview && !state.menuOpen && isTikTokLiveUrl(url)) {
        recoverFromLiveNavigation(url, true);
      }
    });

    contents.on('did-navigate', (_event, url) => {
      if (!isMessagesWebview && !state.menuOpen && isTikTokLiveUrl(url)) {
        recoverFromLiveNavigation(url, false);
      }
    });
  });
}

function broadcastState() {
  const pub = publicState();
  if (win && !win.isDestroyed()) {
    win.webContents.send('state:changed', pub);
  }
  if (commentsWin && !commentsWin.isDestroyed()) {
    commentsWin.webContents.send('state:changed', pub);
  }
}

function setMainOrientation(nextOrientation) {
  if (!win || win.isDestroyed()) return null;
  const want = nextOrientation === 'landscape' ? 'landscape' : 'portrait';
  if (want === currentOrientation) {
    return { orientation: currentOrientation, presetId: detectPresetId(win.getBounds().width) };
  }

  const current = win.getBounds();
  if (currentOrientation === 'landscape') {
    state.landscapeBounds = { x: current.x, y: current.y, width: current.width, height: current.height };
  } else {
    state.bounds = { x: current.x, y: current.y, width: current.width, height: current.height };
  }

  currentOrientation = want;
  const display = screen.getDisplayMatching(current);
  const area = display.workArea;
  const saved = want === 'landscape' ? state.landscapeBounds : state.bounds;
  const fallbackPreset = want === 'landscape' ? LANDSCAPE_SIZE_PRESETS[2] : SIZE_PRESETS[2];

  const minW = want === 'landscape' ? LANDSCAPE_MIN_WIDTH : MIN_WIDTH;
  const minH = want === 'landscape' ? MIN_HEIGHT : PORTRAIT_MIN_HEIGHT;
  const targetW = clamp(
    saved ? saved.width : fallbackPreset.width,
    minW,
    Math.min(MAX_WIDTH, area.width - 20)
  );
  const targetH = clamp(
    saved ? saved.height : fallbackPreset.height,
    minH,
    Math.min(MAX_HEIGHT, area.height - 20)
  );

  const centerX = current.x + current.width / 2;
  const centerY = current.y + current.height / 2;
  const x = clamp(
    Math.round(centerX - targetW / 2),
    area.x - FRAME_PAD,
    area.x + area.width - targetW + FRAME_PAD
  );
  const y = clamp(
    Math.round(centerY - targetH / 2),
    area.y - FRAME_PAD,
    area.y + area.height - targetH + FRAME_PAD
  );

  animateMainBounds({ x, y, width: targetW, height: targetH }, 200);
  scheduleSave();
  return {
    orientation: currentOrientation,
    width: targetW - FRAME_PAD * 2,
    height: targetH - FRAME_PAD * 2,
    presetId: detectPresetId(targetW),
    presets: activePresets()
  };
}

function applyMainPreset(preset) {
  if (!win || win.isDestroyed() || !preset) return null;
  const current = win.getBounds();
  const display = screen.getDisplayMatching(current);
  const area = display.workArea;

  const minW = currentOrientation === 'landscape' ? LANDSCAPE_MIN_WIDTH : MIN_WIDTH;
  const minH = currentOrientation === 'landscape' ? MIN_HEIGHT : PORTRAIT_MIN_HEIGHT;
  const width = clamp(preset.width, minW, area.width - 20);
  const height = clamp(preset.height, minH, area.height - 20);

  const centerX = current.x + current.width / 2;
  const centerY = current.y + current.height / 2;
  const x = clamp(
    Math.round(centerX - width / 2),
    area.x - FRAME_PAD,
    area.x + area.width - width + FRAME_PAD
  );
  const y = clamp(
    Math.round(centerY - height / 2),
    area.y - FRAME_PAD,
    area.y + area.height - height + FRAME_PAD
  );

  animateMainBounds({ x, y, width, height }, 190);
  return {
    id: preset.id,
    label: preset.label,
    width: width - FRAME_PAD * 2,
    height: height - FRAME_PAD * 2
  };
}

function getResizeTargetWin(target) {
  if (target === 'comments') return commentsWin;
  if (target === 'messages') return messagesWin;
  if (target === 'ytRecs') return ytRecsWin;
  return win;
}

function handleResizeStart(target, edge) {
  const targetWin = getResizeTargetWin(target);
  if (!targetWin || targetWin.isDestroyed()) return;
  if (target === 'main') cancelBoundsAnimation();

  resizeSessions[target] = {
    edge: String(edge || 'se'),
    startCursor: screen.getCursorScreenPoint(),
    startBounds: targetWin.getBounds()
  };
}

function handleResizeMove(target, freeAspect) {
  const sessionInfo = resizeSessions[target];
  const targetWin = getResizeTargetWin(target);
  if (!sessionInfo || !targetWin || targetWin.isDestroyed()) return;

  const cur = screen.getCursorScreenPoint();
  const dx = cur.x - sessionInfo.startCursor.x;
  const dy = cur.y - sessionInfo.startCursor.y;
  const sb = sessionInfo.startBounds;
  const edge = sessionInfo.edge;

  const isMain = target === 'main';
  const isMsg = target === 'messages';
  const isYtRecs = target === 'ytRecs';
  const minW = isMain
    ? (currentOrientation === 'landscape' ? LANDSCAPE_MIN_WIDTH : MIN_WIDTH)
    : isMsg
      ? MESSAGES_MIN_WIDTH
      : isYtRecs
        ? YT_RECS_MIN_WIDTH
        : COMMENTS_MIN_WIDTH;
  const minH = isMain
    ? (currentOrientation === 'landscape' ? MIN_HEIGHT : PORTRAIT_MIN_HEIGHT)
    : isMsg
      ? MESSAGES_MIN_HEIGHT
      : isYtRecs
        ? YT_RECS_MIN_HEIGHT
        : COMMENTS_MIN_HEIGHT;
  const maxW = isMain
    ? MAX_WIDTH
    : isMsg
      ? MESSAGES_MAX_WIDTH
      : isYtRecs
        ? YT_RECS_MAX_WIDTH
        : 540;
  const maxH = isMain ? MAX_HEIGHT : 1140;

  let x = sb.x;
  let y = sb.y;
  let width = sb.width;
  let height = sb.height;

  const hasE = edge.includes('e');
  const hasW = edge.includes('w');
  const hasS = edge.includes('s');
  const hasN = edge.includes('n');
  const isCorner = (hasE || hasW) && (hasS || hasN);

  if (isMain && isCorner && !freeAspect) {
    const startInnerW = Math.max(120, sb.width - FRAME_PAD * 2);
    const startInnerH = Math.max(180, sb.height - FRAME_PAD * 2);
    const aspect =
      currentOrientation === 'landscape'
        ? clamp(startInnerW / startInnerH, 1.35, 2.0) || LANDSCAPE_ASPECT
        : clamp(startInnerW / startInnerH, 0.48, 0.68) || DEFAULT_ASPECT;

    const deltaW = hasE ? dx : -dx;
    const deltaH = hasS ? dy : -dy;
    const projectedW =
      Math.abs(deltaW) >= Math.abs(deltaH * aspect)
        ? startInnerW + deltaW
        : (startInnerH + deltaH) * aspect;

    const innerW = clamp(projectedW, minW - FRAME_PAD * 2, maxW - FRAME_PAD * 2);
    let innerH = innerW / aspect;
    if (innerH < minH - FRAME_PAD * 2) innerH = minH - FRAME_PAD * 2;
    else if (innerH > maxH - FRAME_PAD * 2) innerH = maxH - FRAME_PAD * 2;

    width = Math.round(innerH * aspect + FRAME_PAD * 2);
    height = Math.round(innerH + FRAME_PAD * 2);

    if (hasW) x = sb.x + (sb.width - width);
    if (hasN) y = sb.y + (sb.height - height);
  } else {
    if (hasE) {
      width = clamp(sb.width + dx, minW, maxW);
    } else if (hasW) {
      const nextW = clamp(sb.width - dx, minW, maxW);
      x = sb.x + (sb.width - nextW);
      width = nextW;
    }

    if (hasS) {
      height = clamp(sb.height + dy, minH, maxH);
    } else if (hasN) {
      const nextH = clamp(sb.height - dy, minH, maxH);
      y = sb.y + (sb.height - nextH);
      height = nextH;
    }
  }

  targetWin.setBounds({
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height)
  });

  if (isMain) {
    syncDockedPanels();
    notifyBoundsChanged();
  }
}

function handleResizeEnd(target) {
  resizeSessions[target] = null;
  scheduleSave();
}

function setupIpc() {
  ipcMain.handle('app:get-state', () => publicState());

  ipcMain.handle('app:set-state', (event, patch) => {
    if (!win || event.sender !== win.webContents) return publicState();
    if (!patch || typeof patch !== 'object') return publicState();

    const next = { ...state };
    if ('activePlatform' in patch && PLATFORMS.includes(patch.activePlatform)) {
      next.activePlatform = patch.activePlatform;
    }
    if ('instagramSection' in patch) next.instagramSection = patch.instagramSection;
    if ('youtubeSection' in patch) next.youtubeSection = patch.youtubeSection;
    if ('autoLandscapeYoutube' in patch) next.autoLandscapeYoutube = !!patch.autoLandscapeYoutube;
    if ('alwaysOnTop' in patch) next.alwaysOnTop = !!patch.alwaysOnTop;
    if ('opacity' in patch) next.opacity = Number(patch.opacity);
    if ('zoom' in patch) next.zoom = Number(patch.zoom);
    if ('playbackRate' in patch) next.playbackRate = Number(patch.playbackRate);
    if ('auto' in patch) next.auto = !!patch.auto;
    if ('autoMode' in patch) next.autoMode = patch.autoMode;
    if ('autoSeconds' in patch) next.autoSeconds = Number(patch.autoSeconds);
    if ('muted' in patch) next.muted = !!patch.muted;
    if ('volume' in patch) next.volume = Number(patch.volume);
    if ('skipLives' in patch) next.skipLives = !!patch.skipLives;
    if ('menuOpen' in patch) next.menuOpen = !!patch.menuOpen;
    if ('onboardingSeen' in patch) next.onboardingSeen = !!patch.onboardingSeen;

    state = normalizeState(next);

    if ('alwaysOnTop' in patch) {
      win.setAlwaysOnTop(state.alwaysOnTop, 'floating');
      if (commentsWin && !commentsWin.isDestroyed()) {
        commentsWin.setAlwaysOnTop(state.alwaysOnTop, 'floating');
      }
      if (messagesWin && !messagesWin.isDestroyed()) {
        messagesWin.setAlwaysOnTop(state.alwaysOnTop, 'floating');
      }
      if (ytRecsWin && !ytRecsWin.isDestroyed()) {
        ytRecsWin.setAlwaysOnTop(state.alwaysOnTop, 'floating');
      }
    }
    if ('opacity' in patch) {
      win.setOpacity(state.opacity);
      if (commentsWin && !commentsWin.isDestroyed()) {
        commentsWin.setOpacity(state.opacity);
      }
      if (messagesWin && !messagesWin.isDestroyed()) {
        messagesWin.setOpacity(state.opacity);
      }
      if (ytRecsWin && !ytRecsWin.isDestroyed()) {
        ytRecsWin.setOpacity(state.opacity);
      }
    }

    scheduleSave();
    return publicState();
  });

  /* ─── Мультиаккаунт и сессии (TikTok, Instagram, YouTube) ───────── */

  ipcMain.handle('session:prepare-partition', (_event, partition) => {
    ensurePartitionSession(partition || '');
    return true;
  });

  ipcMain.handle('accounts:add', (_event, payload) => {
    const plat = payload && PLATFORMS.includes(payload.platform) ? payload.platform : state.activePlatform;
    const list = Array.isArray(state.accounts[plat]) ? [...state.accounts[plat]] : [];
    if (list.length >= 12) return { ok: false, reason: 'limit', state: publicState() };

    const id = 'acc_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const num = list.length + 1;
    const rawLabel = payload && typeof payload.label === 'string' ? payload.label.trim() : '';
    const label = (rawLabel || 'Аккаунт ' + num).slice(0, 40);
    const partition = 'persist:sf_' + plat + '_' + id;

    ensurePartitionSession(partition);
    const created = { id, label, handle: '', avatar: '', partition };
    list.push(created);
    state.accounts[plat] = list;
    state.activeAccountId[plat] = id;

    if (plat === 'tiktok') {
      resetDmEngineForAccount();
      if (messagesWin && !messagesWin.isDestroyed()) pushMessagesMode();
    } else if (plat === 'instagram') {
      if (messagesWin && !messagesWin.isDestroyed()) pushMessagesMode();
    } else if (plat === 'youtube') {
      resetYtRecsEngineForAccount();
      if (ytRecsWin && !ytRecsWin.isDestroyed()) {
        ensureYtRecsEngine();
        ytRecsWin.webContents.send('yt-recs:snapshot', buildYtRecsSnapshotForUi());
      }
    }

    scheduleSave();
    broadcastState();
    return { ok: true, account: created, state: publicState() };
  });

  ipcMain.handle('accounts:switch', (_event, payload) => {
    const plat = payload && PLATFORMS.includes(payload.platform) ? payload.platform : state.activePlatform;
    const accountId = payload && payload.accountId ? String(payload.accountId) : 'default';
    const list = state.accounts[plat] || [];
    const target = list.find((a) => a.id === accountId);
    if (!target) return { ok: false, state: publicState() };

    if (target.partition) ensurePartitionSession(target.partition);
    const changed = state.activeAccountId[plat] !== target.id;
    state.activeAccountId[plat] = target.id;

    if (changed) {
      if (plat === 'tiktok') {
        resetDmEngineForAccount();
        if (messagesWin && !messagesWin.isDestroyed()) {
          pushMessagesMode();
          if (messagesPlatform === 'tiktok') ensureDmEngine();
        }
      } else if (plat === 'instagram') {
        if (messagesWin && !messagesWin.isDestroyed()) pushMessagesMode();
      } else if (plat === 'youtube') {
        resetYtRecsEngineForAccount();
        latestYtRelatedItems = [];
        if (ytRecsWin && !ytRecsWin.isDestroyed()) {
          ensureYtRecsEngine();
          ytRecsWin.webContents.send('yt-recs:snapshot', buildYtRecsSnapshotForUi());
        }
      }
    }

    scheduleSave();
    broadcastState();
    return { ok: true, account: target, state: publicState() };
  });

  ipcMain.handle('accounts:rename', (_event, payload) => {
    const plat = payload && PLATFORMS.includes(payload.platform) ? payload.platform : state.activePlatform;
    const accountId = payload && payload.accountId ? String(payload.accountId) : '';
    const label = payload && typeof payload.label === 'string' ? payload.label.trim().slice(0, 40) : '';
    if (!accountId || !label) return { ok: false, state: publicState() };
    const target = (state.accounts[plat] || []).find((a) => a.id === accountId);
    if (!target) return { ok: false, state: publicState() };
    target.label = label;
    scheduleSave();
    broadcastState();
    return { ok: true, state: publicState() };
  });

  ipcMain.handle('accounts:remove', async (_event, payload) => {
    const plat = payload && PLATFORMS.includes(payload.platform) ? payload.platform : state.activePlatform;
    const accountId = payload && payload.accountId ? String(payload.accountId) : '';
    if (!accountId || accountId === 'default') return { ok: false, state: publicState() };
    const list = state.accounts[plat] || [];
    const target = list.find((a) => a.id === accountId);
    if (!target) return { ok: false, state: publicState() };

    state.accounts[plat] = list.filter((a) => a.id !== accountId);
    if (state.activeAccountId[plat] === accountId) {
      state.activeAccountId[plat] = 'default';
      if (plat === 'tiktok') resetDmEngineForAccount();
      if (plat === 'youtube') resetYtRecsEngineForAccount();
    }

    if (target.partition) {
      try {
        const ses = session.fromPartition(target.partition);
        await ses.clearStorageData();
      } catch {}
    }

    scheduleSave();
    broadcastState();
    return { ok: true, state: publicState() };
  });

  ipcMain.on('accounts:update-meta', (_event, payload) => {
    if (!payload || typeof payload !== 'object') return;
    const plat = PLATFORMS.includes(payload.platform) ? payload.platform : null;
    if (!plat) return;
    const accountId = String(payload.accountId || state.activeAccountId[plat] || 'default');
    const target = (state.accounts[plat] || []).find((a) => a.id === accountId);
    if (!target) return;

    const handle = String(payload.handle || '').replace(/^@/, '').trim().slice(0, 60);
    const avatar = typeof payload.avatar === 'string' ? payload.avatar.slice(0, 600) : '';
    let dirty = false;
    if (handle && target.handle !== handle) {
      target.handle = handle;
      dirty = true;
    }
    if (avatar && target.avatar !== avatar) {
      target.avatar = avatar;
      dirty = true;
    }
    if (dirty) {
      scheduleSave();
      broadcastState();
    }
  });

  ipcMain.handle('contacts:record-recent', (_event, contacts) => {
    return recordRecentContactsList(contacts);
  });

  ipcMain.handle('app:copy-text', (_event, text) => {
    try {
      clipboard.writeText(String(text || ''));
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.on('window:minimize', (event) => {
    if (win && event.sender === win.webContents) win.minimize();
  });

  ipcMain.on('window:close', (event) => {
    if (win && event.sender === win.webContents) win.close();
  });

  ipcMain.on('app:open-external', (_event, url) => {
    if (typeof url === 'string') openExternal(url);
  });

  ipcMain.handle('webview:trusted-click', async (event, coords) => {
    if (!win || event.sender !== win.webContents) return false;
    const target = resolveTargetGuest(coords && coords.webContentsId);
    if (!target) return false;
    const zoom =
      typeof target.getZoomFactor === 'function' ? target.getZoomFactor() || 1 : 1;
    const x = Math.round((Number(coords && coords.x) || 0) * zoom);
    const y = Math.round((Number(coords && coords.y) || 0) * zoom);
    try {
      if (win.isFocused()) {
        try { target.focus(); } catch {}
      }
      target.sendInputEvent({ type: 'mouseMove', x, y });
      target.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
      await new Promise((r) => setTimeout(r, 40));
      target.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 });
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('webview:trusted-key', async (event, payload) => {
    if (!win || event.sender !== win.webContents) return false;
    const target = resolveTargetGuest(payload && payload.webContentsId);
    if (!target) return false;
    const keyCode = String((payload && payload.keyCode) || '');
    if (!keyCode) return false;
    try {
      if (win.isFocused()) {
        try { target.focus(); } catch {}
      }
      target.sendInputEvent({ type: 'keyDown', keyCode });
      await new Promise((r) => setTimeout(r, 28));
      target.sendInputEvent({ type: 'keyUp', keyCode });
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('webview:trusted-insert-text', async (event, payload) => {
    if (!win || event.sender !== win.webContents) return false;
    const target = resolveTargetGuest(payload && payload.webContentsId);
    const text = String((payload && payload.text) || '');
    if (!target || !text) return false;
    try {
      try { target.focus(); } catch {}
      await target.insertText(text);
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('webview:activate', async (event, payload) => {
    if (!win || event.sender !== win.webContents) return false;
    const target = resolveTargetGuest(payload && payload.webContentsId);
    if (!target) return false;
    try {
      if (win.isFocused()) {
        try { target.focus(); } catch {}
      }
      target.sendInputEvent({ type: 'mouseMove', x: 16, y: 16 });
      target.sendInputEvent({ type: 'keyDown', keyCode: 'Shift' });
      await new Promise((r) => setTimeout(r, 20));
      target.sendInputEvent({ type: 'keyUp', keyCode: 'Shift' });
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('window:set-orientation', (event, orientation) => {
    if (!win || event.sender !== win.webContents) return null;
    return setMainOrientation(orientation);
  });

  ipcMain.handle('window:cycle-size', (event) => {
    if (!win || event.sender !== win.webContents) return null;

    const current = win.getBounds();
    const display = screen.getDisplayMatching(current);
    const area = display.workArea;
    const presets = activePresets().filter(
      (preset) => preset.width <= area.width - 20 && preset.height <= area.height - 20
    );
    if (!presets.length) return null;

    let index = presets.findIndex(
      (preset) => Math.abs(preset.width - current.width) < 26
    );
    const next = presets[(index + 1) % presets.length];
    return applyMainPreset(next);
  });

  ipcMain.handle('window:set-preset', (event, presetId) => {
    if (!win || event.sender !== win.webContents) return null;
    const preset = activePresets().find((p) => p.id === presetId);
    if (!preset) return null;
    return applyMainPreset(preset);
  });

  ipcMain.handle('window:scale', (event, deltaSteps) => {
    if (!win || event.sender !== win.webContents) return null;
    const steps = clamp(Number(deltaSteps) || 0, -4, 4);
    if (!steps) return null;

    const current = win.getBounds();
    const display = screen.getDisplayMatching(current);
    const area = display.workArea;

    const innerW = current.width - FRAME_PAD * 2;
    const innerH = current.height - FRAME_PAD * 2;
    const isLand = currentOrientation === 'landscape';
    const aspect = isLand
      ? clamp(innerW / Math.max(1, innerH), 1.35, 2.0) || LANDSCAPE_ASPECT
      : clamp(innerW / Math.max(1, innerH), 0.48, 0.68) || DEFAULT_ASPECT;
    const minW = isLand ? LANDSCAPE_MIN_WIDTH : MIN_WIDTH;
    const minH = isLand ? MIN_HEIGHT : PORTRAIT_MIN_HEIGHT;

    const nextInnerW = clamp(
      Math.round(innerW + steps * (isLand ? 38 : 26)),
      minW - FRAME_PAD * 2,
      Math.min(MAX_WIDTH - FRAME_PAD * 2, area.width - 36)
    );
    const nextInnerH = clamp(
      Math.round(nextInnerW / aspect),
      minH - FRAME_PAD * 2,
      Math.min(MAX_HEIGHT - FRAME_PAD * 2, area.height - 36)
    );

    const width = Math.round(nextInnerH * aspect + FRAME_PAD * 2);
    const height = Math.round(nextInnerH + FRAME_PAD * 2);
    const centerX = current.x + current.width / 2;
    const centerY = current.y + current.height / 2;
    const x = clamp(
      Math.round(centerX - width / 2),
      area.x - FRAME_PAD,
      area.x + area.width - width + FRAME_PAD
    );
    const y = clamp(
      Math.round(centerY - height / 2),
      area.y - FRAME_PAD,
      area.y + area.height - height + FRAME_PAD
    );

    cancelBoundsAnimation();
    win.setBounds({ x, y, width, height });
    syncDockedPanels();
    notifyBoundsChanged();
    scheduleSave();

    return {
      width: width - FRAME_PAD * 2,
      height: height - FRAME_PAD * 2,
      presetId: detectPresetId(width)
    };
  });

  ipcMain.on('window:resize-start', (_event, payload) => {
    if (!payload || typeof payload !== 'object') return;
    handleResizeStart(payload.target, payload.edge);
  });

  ipcMain.on('window:resize-move', (_event, payload) => {
    if (!payload || typeof payload !== 'object') return;
    handleResizeMove(payload.target, Boolean(payload.freeAspect));
  });

  ipcMain.on('window:resize-end', (_event, payload) => {
    if (!payload || typeof payload !== 'object') return;
    handleResizeEnd(payload.target);
  });

  /* ─── Окно комментариев ─────────────────────────────────────────── */

  ipcMain.handle('comments:toggle', (_event, payload) => {
    if (commentsWin && !commentsWin.isDestroyed() && commentsWin.isVisible()) {
      closeCommentsWindow();
      return { open: false, docked: state.commentsDocked };
    }
    createOrShowCommentsWindow(payload);
    return { open: true, docked: state.commentsDocked };
  });

  ipcMain.handle('comments:open', (_event, payload) => {
    createOrShowCommentsWindow(payload);
    return { open: true, docked: state.commentsDocked };
  });

  ipcMain.on('comments:close', () => closeCommentsWindow());

  ipcMain.handle('comments:toggle-dock', () => {
    state.commentsDocked = !state.commentsDocked;
    if (state.commentsDocked) syncDockedPanels();
    scheduleSave();
    notifyCommentsWindowState();
    return { docked: state.commentsDocked };
  });

  ipcMain.on('contacts:update-dialog-cache', (_event, contacts) => {
    if (!Array.isArray(contacts) || !contacts.length) return;
    dialogContactsFromMain = contacts;
    if (commentsWin && !commentsWin.isDestroyed()) {
      commentsWin.webContents.send('comments:contacts', getMergedShareContacts());
    }
    if (messagesWin && !messagesWin.isDestroyed()) {
      messagesWin.webContents.send('messages:share-contacts', getMergedShareContacts());
    }
  });

  ipcMain.on('share:stealth-send-result', (_event, payload) => {
    if (!payload || !payload.reqId) return;
    const resolver = pendingStealthSendResolvers.get(payload.reqId);
    if (resolver) {
      pendingStealthSendResolvers.delete(payload.reqId);
      resolver(payload.result || { ok: false });
    }
  });

  ipcMain.handle('comments:get-initial', () => ({
    data: latestCommentsPayload,
    docked: state.commentsDocked,
    contactsInfo: getMergedShareContacts()
  }));

  ipcMain.handle('comments:get-contacts', () => {
    ensureDmEngine();
    if (win && !win.isDestroyed()) {
      win.webContents.send('share:refresh-contacts-stealth');
    }
    return getMergedShareContacts();
  });

  ipcMain.handle('comments:forward-to-contacts', async (_event, payload) => {
    if (!payload || typeof payload !== 'object') return { ok: false };

    const contacts = Array.isArray(payload.contacts) ? payload.contacts : [];
    if (!contacts.length) return { ok: false };

    const comment = payload.comment || {};
    const video = payload.video || {};
    let videoUrl = String(video.videoUrl || comment.videoUrl || '').trim();
    if (!videoUrl && video.videoId && /^\d{12,}$/.test(String(video.videoId))) {
      const cleanAuth = String(video.authorHandle || '').replace(/^@/, '').trim();
      videoUrl = cleanAuth
        ? 'https://www.tiktok.com/@' + cleanAuth + '/video/' + video.videoId
        : 'https://www.tiktok.com/@_/video/' + video.videoId;
    }

    const rawAuth =
      comment.authorHandle
        ? '@' + String(comment.authorHandle).replace(/^@/, '').trim()
        : comment.authorName || comment.author || 'Пользователь';
    const quoteText = comment.text ? '«' + String(comment.text).trim() + '»' : '[медиа-комментарий]';
    const userNote = payload.note ? String(payload.note).trim() : '';
    const dialogNote =
      '💬 Комментарий ' + rawAuth + ': ' + quoteText + (userNote ? ' — ' + userNote : '');
    const messageText = formatForwardedCommentMessage(comment, videoUrl, userNote);

    const targetVideoIdMatch = videoUrl.match(/\/(?:video|photo)\/(\d{12,})/);
    const targetVideoId = (video.videoId && String(video.videoId)) || (targetVideoIdMatch ? targetVideoIdMatch[1] : '');
    const currentPlayerVideoId =
      latestCommentsPayload && latestCommentsPayload.videoId ? String(latestCommentsPayload.videoId) : '';
    const canUseStealthDialog =
      payload.fromChat === true
        ? Boolean(targetVideoId && currentPlayerVideoId && targetVideoId === currentPlayerVideoId)
        : payload.preferStealthDialog !== false;

    // 1) Основной путь (тот же самый, что идеально работает в плеере!): тихая отправка через диалог «Поделиться» в основном <webview> (без открытия окна плеера)
    if (win && !win.isDestroyed() && canUseStealthDialog) {
      const reqId = 'fwd_' + (++stealthSendSeq) + '_' + Date.now();
      const stealthRes = await new Promise((resolve) => {
        const timer = setTimeout(() => {
          pendingStealthSendResolvers.delete(reqId);
          resolve(null);
        }, 8500);
        pendingStealthSendResolvers.set(reqId, (res) => {
          clearTimeout(timer);
          resolve(res);
        });
        win.webContents.send('share:send-comment-stealth', {
          reqId,
          contacts,
          note: dialogNote
        });
      });

      if (stealthRes && stealthRes.ok) {
        let totalSent = Number(stealthRes.sentCount) || 0;
        if (Array.isArray(stealthRes.unmatchedTargets) && stealthRes.unmatchedTargets.length > 0) {
          const restRes = await sendTextToDmContacts(stealthRes.unmatchedTargets, messageText);
          if (restRes && restRes.ok) totalSent += Number(restRes.sentCount) || 0;
        }
        recordRecentContactsList(contacts);
        return { ok: true, via: 'stealth-dialog', sentCount: totalSent || contacts.length };
      }
      if (stealthRes && stealthRes.loginRequired) {
        return { ok: false, loginRequired: true };
      }
    }

    // 2) Запасной путь через фоновый движок ЛС (для контактов вне быстрого ряда «Поделиться» и пересылки из чата)
    return sendTextToDmContacts(contacts, messageText);
  });

  ipcMain.on('comments:data', (event, payload) => {
    if (!win || event.sender !== win.webContents) return;
    latestCommentsPayload = payload;
    if (commentsWin && !commentsWin.isDestroyed()) {
      commentsWin.webContents.send('comments:data', payload);
    }
  });

  ipcMain.on('comments:action-from-panel', (event, action) => {
    if (!commentsWin || event.sender !== commentsWin.webContents) return;
    if (win && !win.isDestroyed()) {
      win.webContents.send('comments:action', action);
    }
  });

  /* ─── Фоновый движок ЛС и собственное iOS-окно «Сообщения» ──────── */

  ipcMain.on('dm-engine:event', (_event, payload) => {
    if (!payload || typeof payload !== 'object') return;
    if (payload.type === 'dm-snapshot' && payload.data) {
      handleDmSnapshot(payload.data);
    } else if (payload.type === 'yt-recs-snapshot' && payload.data) {
      handleYtRecsEngineSnapshot(payload.data);
    }
  });

  ipcMain.handle('dm:warm', () => {
    ensureDmEngine();
    return true;
  });

  ipcMain.handle('dm:send-video-fallback', async (_event, payload) => {
    if (!payload || !Array.isArray(payload.contacts) || (!payload.videoUrl && !payload.comment)) {
      return { ok: false };
    }
    const text = payload.comment
      ? formatForwardedCommentMessage(payload.comment, payload.videoUrl || '', payload.note || '')
      : payload.note
        ? String(payload.note).trim() + '\n' + payload.videoUrl
        : String(payload.videoUrl);
    return sendTextToDmContacts(payload.contacts, text);
  });

  ipcMain.handle('messages:toggle', (_event, platform) => {
    const reqPlat = platform === 'instagram' ? 'instagram' : platform === 'tiktok' ? 'tiktok' : messagesPlatform;
    if (messagesWin && !messagesWin.isDestroyed() && messagesWin.isVisible()) {
      if (reqPlat !== messagesPlatform) {
        createOrShowMessagesWindow(reqPlat);
        return { open: true, docked: state.messagesDocked, platform: messagesPlatform };
      }
      closeMessagesWindow();
      return { open: false, docked: state.messagesDocked, platform: messagesPlatform };
    }
    createOrShowMessagesWindow(reqPlat);
    return { open: true, docked: state.messagesDocked, platform: messagesPlatform };
  });

  ipcMain.handle('messages:open', (_event, platform) => {
    createOrShowMessagesWindow(platform || messagesPlatform);
    return { open: true, docked: state.messagesDocked, platform: messagesPlatform };
  });

  ipcMain.on('messages:close', () => closeMessagesWindow());

  ipcMain.handle('messages:toggle-dock', () => {
    state.messagesDocked = !state.messagesDocked;
    if (state.messagesDocked) syncDockedPanels();
    scheduleSave();
    notifyMessagesWindowState();
    return { docked: state.messagesDocked };
  });

  ipcMain.on('stories:update-from-api', (_event, list) => {
    if (!Array.isArray(list) || !list.length) return;
    apiFriendsStories = list.filter((s) => s && s.name && !isInvalidDmChatName(s.name, ''));
    const hasBatchItems = apiFriendsStories.some((s) => Boolean(s.firstItemId));
    logDmDebug('stories-api-update', 'count=' + apiFriendsStories.length + ' withItems=' + hasBatchItems);
    if (hasBatchItems && typeof storiesFetchDoneResolver === 'function') {
      const done = storiesFetchDoneResolver;
      storiesFetchDoneResolver = null;
      done();
    }
    if (latestDmSnapshot) {
      latestDmSnapshot = {
        ...latestDmSnapshot,
        stories: mergeAllRealStories(latestDmSnapshot.stories)
      };
      if (messagesWin && !messagesWin.isDestroyed()) {
        messagesWin.webContents.send('messages:snapshot', latestDmSnapshot);
      }
    }
  });

  ipcMain.handle('messages:get-initial', () => {
    ensureDmEngine();
    refreshFriendsStoriesInBackground(false).catch(() => {});
    const convCount =
      latestDmSnapshot && Array.isArray(latestDmSnapshot.conversations)
        ? latestDmSnapshot.conversations.length
        : 0;
    if (convCount <= 12) {
      setTimeout(() => {
        scrollDmChatListTrusted().catch(() => {});
      }, 400);
    } else {
      writeDmDebug('messages-opened:' + convCount);
    }
    const snap = latestDmSnapshot
      ? { ...latestDmSnapshot, stories: mergeAllRealStories(latestDmSnapshot.stories) }
      : { loggedIn: true, loading: true, conversations: [], stories: mergeAllRealStories([]), messages: [], unreadTotal: 0 };
    return {
      docked: state.messagesDocked,
      mode: getMessagesModePayload(),
      snapshot: snap
    };
  });

  ipcMain.handle('messages:refresh', async () => {
    allowBusinessSuiteFallback = false;
    clearTimeout(businessSuiteCheckTimer);
    refreshFriendsStoriesInBackground(true).catch(() => {});
    if (dmEngineWin && !dmEngineWin.isDestroyed()) {
      dmEngineReady = false;
      logDmDebug('manual-refresh', TIKTOK_MESSAGES_URL);
      dmEngineWin.loadURL(TIKTOK_MESSAGES_URL, { userAgent: CHROME_UA }).catch(() => {});
      setTimeout(() => {
        scrollDmChatListTrusted().catch(() => {});
      }, 2200);
    } else {
      ensureDmEngine();
    }
    return true;
  });

  ipcMain.handle('messages:open-chat', async (_event, payload) => {
    if (!payload) return { ok: false };
    return openDmChatTrusted(payload.chatId || '', payload.index ?? null, payload.name || '');
  });

  ipcMain.handle('messages:send-message', async (_event, payload) => {
    const text =
      typeof payload === 'string'
        ? payload
        : payload && typeof payload === 'object'
          ? String(payload.text || '')
          : '';
    const replyToDomIndex =
      payload && typeof payload === 'object' && Number.isInteger(payload.replyToDomIndex)
        ? payload.replyToDomIndex
        : null;
    return sendTrustedDmText(text, replyToDomIndex);
  });

  ipcMain.handle('messages:load-older', async () => {
    return dmEval('window.__TTF_DM_ENGINE__ ? window.__TTF_DM_ENGINE__.loadOlderMessages() : false');
  });

  ipcMain.handle('messages:open-video', async (_event, payload) => {
    if (!payload) return false;
    let url = normalizeTikTokVideoUrl(payload.url || '');
    const needsClick =
      Number.isInteger(payload.domIndex) &&
      payload.domIndex >= 0 &&
      (!url || Boolean(payload.needsClickResolve) || /\/@_\//.test(url));

    if (needsClick) {
      let clickedUrl = await resolveDmVideoUrlTrusted(payload.domIndex);
      if (!clickedUrl) {
        clickedUrl =
          (await dmEval(
            'window.__TTF_DM_ENGINE__ ? window.__TTF_DM_ENGINE__.resolveVideoUrlByClick(' +
              payload.domIndex + ') : ""'
          )) || '';
      }
      if (clickedUrl && isTikTokVideoUrl(clickedUrl)) {
        url = normalizeTikTokVideoUrl(clickedUrl);
      }
    }
    if (!url || !win || win.isDestroyed()) return false;
    logDmDebug('open-video-in-player', url);
    win.show();
    win.webContents.send('messages:open-video', {
      url,
      chatName: String(payload.chatName || 'Чат')
    });
    return true;
  });

  ipcMain.handle('messages:open-story', async (_event, payload) => {
    if (!win || win.isDestroyed()) return false;
    const p = payload && typeof payload === 'object' ? payload : {};
    const url = String(p.url || '').trim() || 'https://www.tiktok.com/friends?lang=ru';
    const label = String(p.friendName || '').trim();
    win.show();
    win.webContents.send('messages:open-story', {
      url,
      friendName: label,
      isFriendsFeed: !p.url || /\/friends/i.test(url)
    });
    return true;
  });

  ipcMain.on('messages:open-login', () => {
    if (win && !win.isDestroyed()) {
      win.show();
      win.focus();
      win.webContents.send('messages:open-login', messagesPlatform);
    }
  });

  /* ─── Отдельное окно рекомендаций YouTube ───────────────────────── */

  ipcMain.handle('yt-recs:warm', () => {
    ensureYtRecsEngine();
    return true;
  });

  ipcMain.handle('yt-recs:toggle', () => {
    if (ytRecsWin && !ytRecsWin.isDestroyed() && ytRecsWin.isVisible()) {
      closeYtRecsWindow();
      return { open: false, docked: state.ytRecsDocked };
    }
    createOrShowYtRecsWindow();
    return { open: true, docked: state.ytRecsDocked };
  });

  ipcMain.handle('yt-recs:open', () => {
    createOrShowYtRecsWindow();
    return { open: true, docked: state.ytRecsDocked };
  });

  ipcMain.on('yt-recs:close', () => closeYtRecsWindow());

  ipcMain.handle('yt-recs:toggle-dock', () => {
    state.ytRecsDocked = !state.ytRecsDocked;
    if (state.ytRecsDocked) syncDockedPanels();
    scheduleSave();
    notifyYtRecsWindowState();
    return { docked: state.ytRecsDocked };
  });

  ipcMain.handle('yt-recs:get-initial', () => {
    ensureYtRecsEngine();
    return {
      docked: state.ytRecsDocked,
      snapshot: buildYtRecsSnapshotForUi()
    };
  });

  ipcMain.handle('yt-recs:refresh', async () => {
    if (ytRecsActiveTab === 'related') {
      if (ytRecsWin && !ytRecsWin.isDestroyed()) {
        ytRecsWin.webContents.send('yt-recs:snapshot', buildYtRecsSnapshotForUi());
      }
      return true;
    }
    const url = getYtRecsTargetUrl(ytRecsActiveTab, ytRecsSearchQuery);
    ensureYtRecsEngine(url);
    if (ytRecsEngineWin && !ytRecsEngineWin.isDestroyed()) {
      latestYtRecsEngineSnapshot = {
        ...(latestYtRecsEngineSnapshot || {}),
        loading: true,
        items: []
      };
      if (ytRecsWin && !ytRecsWin.isDestroyed()) {
        ytRecsWin.webContents.send('yt-recs:snapshot', buildYtRecsSnapshotForUi());
      }
      ytRecsEngineWin.loadURL(url, { userAgent: CHROME_UA }).catch(() => {});
    }
    return true;
  });

  ipcMain.handle('yt-recs:switch-tab', async (_event, tab) => {
    const allowed = new Set(['home', 'related', 'shorts', 'subscriptions', 'search']);
    const nextTab = allowed.has(tab) ? tab : 'home';
    ytRecsActiveTab = nextTab;
    if (nextTab === 'related') {
      if (ytRecsWin && !ytRecsWin.isDestroyed()) {
        ytRecsWin.webContents.send('yt-recs:snapshot', buildYtRecsSnapshotForUi());
      }
      return true;
    }
    const targetUrl = getYtRecsTargetUrl(nextTab, ytRecsSearchQuery);
    ensureYtRecsEngine(targetUrl);
    if (ytRecsEngineWin && !ytRecsEngineWin.isDestroyed()) {
      const curUrl = ytRecsEngineWin.webContents.getURL() || '';
      const needNav =
        (nextTab === 'subscriptions' && !curUrl.includes('/feed/subscriptions')) ||
        (nextTab === 'home' && (curUrl.includes('/feed/subscriptions') || curUrl.includes('/results'))) ||
        (nextTab === 'shorts' && curUrl.includes('/results'));
      if (needNav) {
        latestYtRecsEngineSnapshot = {
          ...(latestYtRecsEngineSnapshot || {}),
          loading: true,
          items: []
        };
        if (ytRecsWin && !ytRecsWin.isDestroyed()) {
          ytRecsWin.webContents.send('yt-recs:snapshot', buildYtRecsSnapshotForUi());
        }
        ytRecsEngineWin.loadURL(targetUrl, { userAgent: CHROME_UA }).catch(() => {});
      } else {
        if (ytRecsWin && !ytRecsWin.isDestroyed()) {
          ytRecsWin.webContents.send('yt-recs:snapshot', buildYtRecsSnapshotForUi());
        }
      }
    }
    return true;
  });

  ipcMain.handle('yt-recs:search', async (_event, query) => {
    const q = String(query || '').trim();
    ytRecsSearchQuery = q;
    ytRecsActiveTab = q ? 'search' : 'home';
    const url = getYtRecsTargetUrl(ytRecsActiveTab, q);
    ensureYtRecsEngine(url);
    latestYtRecsEngineSnapshot = {
      ...(latestYtRecsEngineSnapshot || {}),
      tab: ytRecsActiveTab,
      query: q,
      loading: true,
      items: []
    };
    if (ytRecsWin && !ytRecsWin.isDestroyed()) {
      ytRecsWin.webContents.send('yt-recs:snapshot', buildYtRecsSnapshotForUi());
    }
    if (ytRecsEngineWin && !ytRecsEngineWin.isDestroyed()) {
      ytRecsEngineWin.loadURL(url, { userAgent: CHROME_UA }).catch(() => {});
    }
    return true;
  });

  ipcMain.handle('yt-recs:select-chip', async (_event, label) => {
    ensureYtRecsEngine();
    if (!ytRecsEngineWin || ytRecsEngineWin.isDestroyed()) return false;
    try {
      return await ytRecsEngineWin.webContents.executeJavaScript(
        'window.__SF_YT_RECS__ ? window.__SF_YT_RECS__.selectChip(' + JSON.stringify(String(label || '')) + ') : false',
        true
      );
    } catch {
      return false;
    }
  });

  ipcMain.handle('yt-recs:load-more', async () => {
    ensureYtRecsEngine();
    if (!ytRecsEngineWin || ytRecsEngineWin.isDestroyed()) return false;
    try {
      return await ytRecsEngineWin.webContents.executeJavaScript(
        'window.__SF_YT_RECS__ ? window.__SF_YT_RECS__.loadMore() : false',
        true
      );
    } catch {
      return false;
    }
  });

  ipcMain.handle('yt-recs:play-video', (_event, item) => {
    if (!item || !item.url || !win || win.isDestroyed()) return false;
    win.show();
    win.webContents.send('yt-recs:play-video', item);
    return true;
  });

  ipcMain.on('yt-recs:related-from-player', (_event, payload) => {
    if (!payload || !Array.isArray(payload.items)) return;
    latestYtRelatedItems = payload.items.slice(0, 40);
    if (ytRecsWin && !ytRecsWin.isDestroyed() && ytRecsActiveTab === 'related') {
      ytRecsWin.webContents.send('yt-recs:snapshot', buildYtRecsSnapshotForUi());
    }
  });

  ipcMain.on('yt-recs:now-playing', (_event, info) => {
    if (!info || typeof info !== 'object') return;
    latestYtNowPlaying = {
      videoId: String(info.videoId || ''),
      title: String(info.title || ''),
      channel: String(info.channel || ''),
      isShort: Boolean(info.isShort)
    };
    if (ytRecsWin && !ytRecsWin.isDestroyed()) {
      ytRecsWin.webContents.send('yt-recs:now-playing', latestYtNowPlaying);
    }
  });

  ipcMain.on('yt-recs:open-login', () => {
    if (win && !win.isDestroyed()) {
      win.show();
      win.focus();
      win.webContents.send('yt-recs:open-login');
    }
  });

  // --- AdGuard & SponsorBlock IPC ---
  ipcMain.on('adguard:get-page-config-sync', (event, url) => {
    try {
      event.returnValue = adguardEngine
        ? adguardEngine.getPageConfig(String(url || ''))
        : { enabled: false, youtubeAdBlock: false, cosmeticFiltering: false, cssSelectors: [] };
    } catch {
      event.returnValue = { enabled: false, youtubeAdBlock: false, cosmeticFiltering: false, cssSelectors: [] };
    }
  });

  ipcMain.handle('adguard:get-state', () => {
    return adguardEngine ? adguardEngine.getState() : null;
  });

  ipcMain.handle('adguard:update-settings', (_event, patch) => {
    if (!adguardEngine) return null;
    const next = adguardEngine.updateSettings(patch);
    broadcastAdGuardChange(true);
    return next;
  });

  ipcMain.handle('adguard:toggle-filter', async (_event, payload) => {
    if (!adguardEngine || !payload) return null;
    const next = await adguardEngine.toggleFilter(payload.filterId, payload.enabled);
    broadcastAdGuardChange(true);
    return next;
  });

  ipcMain.handle('adguard:update-filters', async () => {
    if (!adguardEngine) return { ok: false };
    const res = await adguardEngine.updateAllFilters();
    broadcastAdGuardChange(true);
    return res;
  });

  ipcMain.handle('adguard:allowlist-add', (_event, domain) => {
    if (!adguardEngine) return null;
    const next = adguardEngine.addAllowlistDomain(domain);
    broadcastAdGuardChange(true);
    return next;
  });

  ipcMain.handle('adguard:allowlist-remove', (_event, domain) => {
    if (!adguardEngine) return null;
    const next = adguardEngine.removeAllowlistDomain(domain);
    broadcastAdGuardChange(true);
    return next;
  });

  ipcMain.handle('adguard:get-log', () => {
    return adguardEngine ? adguardEngine.getLog() : [];
  });

  ipcMain.handle('adguard:clear-log', () => {
    return adguardEngine ? adguardEngine.clearLog() : [];
  });

  ipcMain.handle('adguard:reset-stats', () => {
    if (!adguardEngine) return null;
    const next = adguardEngine.resetStats();
    broadcastAdGuardChange(false);
    return next;
  });

  ipcMain.handle('adguard:open-settings', () => {
    openAdGuardSettingsWindow();
    return true;
  });

  ipcMain.on('adguard:close-settings', () => {
    if (adguardSettingsWin && !adguardSettingsWin.isDestroyed()) {
      adguardSettingsWin.close();
    }
  });

  ipcMain.handle('sponsorblock:set-enabled', async (_event, enabled) => {
    state.sponsorBlockEnabled = Boolean(enabled);
    scheduleSave();
    await syncSponsorBlockAcrossSessions();
    if (!state.sponsorBlockEnabled && sponsorBlockSettingsWin && !sponsorBlockSettingsWin.isDestroyed()) {
      sponsorBlockSettingsWin.close();
    }
    broadcastState();
    return publicState();
  });

  ipcMain.handle('sponsorblock:open-settings', async () => {
    if (!state.sponsorBlockEnabled) {
      state.sponsorBlockEnabled = true;
      scheduleSave();
      await syncSponsorBlockAcrossSessions();
      broadcastState();
    }
    await openSponsorBlockSettingsWindow();
    return true;
  });

  ipcMain.handle('auth:open-login', async (_event, platform) => {
    const plat = PLATFORMS.includes(platform) ? platform : state.activePlatform;
    await openAuthLoginWindow(plat);
    return true;
  });
}

function getExtensionsPublicSummary() {
  const ag = adguardEngine ? adguardEngine.getState() : null;
  const activeYtSes = (() => {
    try {
      const part = getActivePartition('youtube');
      return part ? session.fromPartition(String(part)) : session.defaultSession;
    } catch {
      return null;
    }
  })();
  const sbLoaded = Boolean(activeYtSes && sponsorBlockIdsBySession.has(activeYtSes));
  return {
    adguardEnabled: ag ? Boolean(ag.enabled) : true,
    adguardSessionBlocked: ag ? Number(ag.stats.sessionBlocked || 0) : 0,
    adguardTotalBlocked: ag ? Number(ag.stats.totalBlocked || 0) : 0,
    adguardRulesCount: ag ? Number((ag.stats.networkRules || 0) + (ag.stats.cosmeticRules || 0)) : 0,
    sponsorBlockEnabled: state.sponsorBlockEnabled !== false,
    sponsorBlockLoaded: sbLoaded,
    sponsorBlockVersion
  };
}

function initAdGuardEngine() {
  if (adguardEngine) return adguardEngine;
  try {
    adguardEngine = new AdGuardEngine({
      userDataDir: app.getPath('userData'),
      bundledFiltersDir: ADGUARD_BUNDLED_FILTERS_DIR,
      onChange: () => {
        if (adguardSettingsWin && !adguardSettingsWin.isDestroyed()) {
          adguardSettingsWin.webContents.send('adguard:state-changed', adguardEngine.getState());
        }
      }
    });
  } catch (err) {
    console.error('Не удалось инициализировать AdGuardEngine:', err);
  }
  return adguardEngine;
}

function broadcastAdGuardChange(notifyWebviews = true) {
  if (adguardEngine && adguardSettingsWin && !adguardSettingsWin.isDestroyed()) {
    adguardSettingsWin.webContents.send('adguard:state-changed', adguardEngine.getState());
  }
  broadcastState();
  if (notifyWebviews) {
    try {
      for (const wc of webContents.getAllWebContents()) {
        if (!wc.isDestroyed() && wc.getType() === 'webview') {
          wc.send('adguard:live-update');
        }
      }
    } catch {}
  }
}

function scheduleAdGuardUiNotify() {
  if (adguardUiNotifyTimer) return;
  adguardUiNotifyTimer = setTimeout(() => {
    adguardUiNotifyTimer = null;
    if (adguardEngine && adguardSettingsWin && !adguardSettingsWin.isDestroyed()) {
      adguardSettingsWin.webContents.send('adguard:state-changed', adguardEngine.getState());
    }
    broadcastState();
  }, 1000);
}

async function syncSponsorBlockForSession(ses, isYoutubeCapable = true) {
  if (!ses || !isYoutubeCapable) return null;
  const loader =
    ses.extensions && typeof ses.extensions.loadExtension === 'function'
      ? ses.extensions
      : null;
  if (!loader) return null;

  const existingId = sponsorBlockIdsBySession.get(ses);
  if (state.sponsorBlockEnabled !== false) {
    if (existingId) return existingId;
    if (!fs.existsSync(path.join(SPONSORBLOCK_DIR, 'manifest.json'))) return null;
    try {
      const ext = await loader.loadExtension(SPONSORBLOCK_DIR, { allowFileAccess: true });
      if (ext && ext.id) {
        sponsorBlockIdsBySession.set(ses, ext.id);
        if (ext.version) sponsorBlockVersion = ext.version;
        return ext.id;
      }
    } catch (err) {
      console.warn('Не удалось загрузить расширение SponsorBlock:', err && err.message ? err.message : err);
    }
    return null;
  }

  if (existingId) {
    try {
      loader.removeExtension(existingId);
    } catch {}
    sponsorBlockIdsBySession.delete(ses);
  }
  return null;
}

async function syncSponsorBlockAcrossSessions() {
  const tasks = [];
  for (const entry of activeSessions.values()) {
    if (entry && entry.ses && entry.isYoutubeCapable) {
      tasks.push(syncSponsorBlockForSession(entry.ses, true));
    }
  }
  await Promise.allSettled(tasks);
}

function openAdGuardSettingsWindow() {
  if (adguardSettingsWin && !adguardSettingsWin.isDestroyed()) {
    if (adguardSettingsWin.isMinimized()) adguardSettingsWin.restore();
    adguardSettingsWin.show();
    adguardSettingsWin.focus();
    return;
  }

  adguardSettingsWin = new BrowserWindow({
    width: 820,
    height: 620,
    minWidth: 680,
    minHeight: 500,
    title: 'AdGuard — Настройки · ' + APP_TITLE,
    icon: APP_ICON,
    frame: false,
    backgroundColor: '#101215',
    show: false,
    webPreferences: {
      preload: ADGUARD_SETTINGS_PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  adguardSettingsWin.loadFile(path.join(APP_DIR, 'adguard-settings.html'));
  adguardSettingsWin.once('ready-to-show', () => {
    if (adguardSettingsWin && !adguardSettingsWin.isDestroyed()) {
      adguardSettingsWin.show();
      adguardSettingsWin.focus();
    }
  });
  adguardSettingsWin.on('closed', () => {
    adguardSettingsWin = null;
  });
}

async function openSponsorBlockSettingsWindow() {
  const part = getActivePartition('youtube');
  const ytSes = ensurePartitionSession(part, true);
  const sbId = await syncSponsorBlockForSession(ytSes, true);
  if (!sbId) return;

  if (sponsorBlockSettingsWin && !sponsorBlockSettingsWin.isDestroyed()) {
    if (sponsorBlockSettingsWin.isMinimized()) sponsorBlockSettingsWin.restore();
    // Если сменился YouTube-аккаунт (другая сессия) — переоткроем окно в нужной сессии
    if (sponsorBlockSettingsWin.webContents.session === ytSes) {
      sponsorBlockSettingsWin.show();
      sponsorBlockSettingsWin.focus();
      return;
    }
    sponsorBlockSettingsWin.destroy();
    sponsorBlockSettingsWin = null;
  }

  sponsorBlockSettingsWin = new BrowserWindow({
    width: 980,
    height: 740,
    minWidth: 720,
    minHeight: 540,
    title: 'SponsorBlock — Настройки · ' + APP_TITLE,
    icon: APP_ICON,
    backgroundColor: '#181818',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      session: ytSes,
      preload: SB_OPTIONS_PRELOAD,
      contextIsolation: false,
      nodeIntegration: false,
      sandbox: false
    }
  });

  sponsorBlockSettingsWin.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: 'deny' };
  });

  sponsorBlockSettingsWin.loadURL(`chrome-extension://${sbId}/options/options.html`);
  sponsorBlockSettingsWin.once('ready-to-show', () => {
    if (sponsorBlockSettingsWin && !sponsorBlockSettingsWin.isDestroyed()) {
      sponsorBlockSettingsWin.show();
      sponsorBlockSettingsWin.focus();
    }
  });
  sponsorBlockSettingsWin.on('closed', () => {
    sponsorBlockSettingsWin = null;
  });
}

async function hasAuthCookiesForPlatform(ses, platform) {
  if (!ses) return false;
  try {
    if (platform === 'youtube') {
      const cookies = await ses.cookies.get({ domain: '.youtube.com' });
      const gCookies = await ses.cookies.get({ domain: '.google.com' });
      const all = [...cookies, ...gCookies];
      return all.some((c) => c.name === 'SAPISID' || c.name === '__Secure-3PAPISID' || c.name === 'SID');
    }
    if (platform === 'instagram') {
      const cookies = await ses.cookies.get({ domain: '.instagram.com' });
      return cookies.some((c) => c.name === 'sessionid' && c.value && c.value.length > 8);
    }
  } catch {}
  return false;
}

async function openAuthLoginWindow(platform) {
  const plat = platform === 'instagram' ? 'instagram' : 'youtube';
  const part = getActivePartition(plat);
  const ses = ensurePartitionSession(part, plat === 'youtube');

  if (authLoginWin && !authLoginWin.isDestroyed()) {
    authLoginWin.destroy();
    authLoginWin = null;
  }

  authLoginPlatform = plat;
  const isYt = plat === 'youtube';
  const startUrl = isYt
    ? 'https://accounts.google.com/ServiceLogin?service=youtube&hl=ru&continue=' +
      encodeURIComponent('https://www.youtube.com/?hl=ru')
    : 'https://www.instagram.com/accounts/login/';
  const loginUa = isYt ? FIREFOX_AUTH_UA : CHROME_UA;

  const hadCookiesBefore = await hasAuthCookiesForPlatform(ses, plat);
  let completed = false;
  let pollTimer = null;

  authLoginWin = new BrowserWindow({
    width: 540,
    height: 700,
    minWidth: 440,
    minHeight: 560,
    title: isYt ? 'Вход в YouTube (Google) · ' + APP_TITLE : 'Вход в Instagram · ' + APP_TITLE,
    icon: APP_ICON,
    backgroundColor: '#121316',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      session: ses,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  const finishAuth = (loggedIn) => {
    if (completed) return;
    completed = true;
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    if (authLoginWin && !authLoginWin.isDestroyed()) {
      authLoginWin.close();
    }
    if (win && !win.isDestroyed()) {
      win.webContents.send('auth:login-completed', { platform: plat, loggedIn: Boolean(loggedIn) });
    }
    if (loggedIn && plat === 'youtube') {
      resetYtRecsEngineForAccount();
    }
  };

  const checkDone = async () => {
    if (completed || !authLoginWin || authLoginWin.isDestroyed()) return;
    const curUrl = String(authLoginWin.webContents.getURL() || '');
    const ok = await hasAuthCookiesForPlatform(ses, plat);
    if (!ok) return;
    if (isYt) {
      if (curUrl.includes('youtube.com') && !curUrl.includes('accounts.google.com')) {
        finishAuth(true);
      }
    } else {
      if (
        curUrl.includes('instagram.com') &&
        !curUrl.includes('/accounts/login') &&
        !curUrl.includes('/challenge') &&
        !curUrl.includes('/two_factor')
      ) {
        finishAuth(true);
      }
    }
  };

  authLoginWin.webContents.setUserAgent(loginUa);
  authLoginWin.webContents.on('did-navigate', () => {
    checkDone().catch(() => {});
  });
  authLoginWin.webContents.on('did-navigate-in-page', () => {
    checkDone().catch(() => {});
  });
  authLoginWin.webContents.setWindowOpenHandler(({ url }) => {
    if (url && /^https?:\/\//i.test(url)) {
      if (
        url.includes('google.com') ||
        url.includes('youtube.com') ||
        url.includes('instagram.com') ||
        url.includes('facebook.com')
      ) {
        authLoginWin.loadURL(url, { userAgent: url.includes('accounts.google.com') ? FIREFOX_AUTH_UA : CHROME_UA }).catch(() => {});
      } else {
        openExternal(url);
      }
    }
    return { action: 'deny' };
  });

  pollTimer = setInterval(() => {
    checkDone().catch(() => {});
  }, 1100);

  authLoginWin.once('ready-to-show', () => {
    if (authLoginWin && !authLoginWin.isDestroyed()) {
      authLoginWin.show();
      authLoginWin.focus();
    }
  });

  authLoginWin.on('closed', async () => {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    authLoginWin = null;
    authLoginPlatform = '';
    if (!completed) {
      const okNow = await hasAuthCookiesForPlatform(ses, plat);
      if (okNow && (!hadCookiesBefore || okNow)) {
        if (win && !win.isDestroyed()) {
          win.webContents.send('auth:login-completed', { platform: plat, loggedIn: true });
        }
        if (plat === 'youtube') resetYtRecsEngineForAccount();
      }
    }
  });

  authLoginWin.loadURL(startUrl, { userAgent: loginUa }).catch(() => {});
}

function registerShortcuts() {
  const toggleTop = () => {
    if (!win || win.isDestroyed()) return;
    state.alwaysOnTop = !state.alwaysOnTop;
    win.setAlwaysOnTop(state.alwaysOnTop, 'floating');
    if (commentsWin && !commentsWin.isDestroyed()) {
      commentsWin.setAlwaysOnTop(state.alwaysOnTop, 'floating');
    }
    if (messagesWin && !messagesWin.isDestroyed()) {
      messagesWin.setAlwaysOnTop(state.alwaysOnTop, 'floating');
    }
    if (ytRecsWin && !ytRecsWin.isDestroyed()) {
      ytRecsWin.setAlwaysOnTop(state.alwaysOnTop, 'floating');
    }
    scheduleSave();
    broadcastState();
  };

  const toggleVisible = () => {
    if (!win || win.isDestroyed()) return;
    if (win.isVisible()) {
      win.hide();
      if (commentsWin && !commentsWin.isDestroyed()) commentsWin.hide();
      if (messagesWin && !messagesWin.isDestroyed()) messagesWin.hide();
      if (ytRecsWin && !ytRecsWin.isDestroyed()) ytRecsWin.hide();
    } else {
      win.show();
      win.focus();
      syncDockedPanels();
      if (commentsWin && !commentsWin.isDestroyed()) commentsWin.showInactive();
      if (messagesWin && !messagesWin.isDestroyed()) messagesWin.showInactive();
      if (ytRecsWin && !ytRecsWin.isDestroyed()) ytRecsWin.showInactive();
    }
  };

  try {
    globalShortcut.register('CommandOrControl+Alt+T', toggleTop);
    globalShortcut.register('CommandOrControl+Alt+H', toggleVisible);
  } catch (error) {
    console.warn('Не удалось зарегистрировать глобальные горячие клавиши:', error);
  }
}

function configureSession(ses, partitionKey = '', forceYoutubeCapable = false) {
  if (!ses) return ses;
  const key = String(partitionKey || (ses === session.defaultSession ? '__default__' : ''));
  const isYoutubeCapable =
    forceYoutubeCapable || ses === session.defaultSession || key.includes('youtube');

  if (key && !activeSessions.has(key)) {
    activeSessions.set(key, { ses, isYoutubeCapable });
  } else if (key && isYoutubeCapable) {
    const prev = activeSessions.get(key);
    if (prev) prev.isYoutubeCapable = true;
  }

  if (configuredSessions.has(ses)) {
    if (isYoutubeCapable) {
      syncSponsorBlockForSession(ses, true).catch(() => {});
    }
    return ses;
  }
  configuredSessions.add(ses);

  try {
    ses.setUserAgent(CHROME_UA);
  } catch {}

  // AdGuard: сетевая блокировка рекламы и трекеров для всех платформ и аккаунтов
  // (не вмешиваемся в окно входа Google/Instagram, чтобы приходили 2FA-коды и проходила авторизация)
  try {
    ses.webRequest.onBeforeRequest((details, callback) => {
      if (authLoginWin && !authLoginWin.isDestroyed() && details.webContentsId === authLoginWin.webContents.id) {
        callback({});
        return;
      }
      const reqUrl = String(details.url || '');
      if (
        reqUrl.includes('accounts.google.com') ||
        reqUrl.includes('accounts.youtube.com') ||
        reqUrl.includes('instagram.com/accounts/') ||
        reqUrl.includes('instagram.com/challenge/') ||
        reqUrl.includes('instagram.com/api/v1/web/accounts/') ||
        reqUrl.includes('instagram.com/api/v1/bloks/')
      ) {
        callback({});
        return;
      }
      if (adguardEngine) {
        const hit = adguardEngine.matchRequest(details);
        if (hit) {
          scheduleAdGuardUiNotify();
          callback({ cancel: true });
          return;
        }
      }
      callback({});
    });
  } catch {}

  // Стабильные заголовки Chrome 136 для обычных страниц и чистый Firefox UA для accounts.google.com
  // (Google блокирует вход из Chromium/Electron по Sec-CH-UA, а Firefox пропускает штатно)
  try {
    const cleanChUa =
      '"Chromium";v="' + CHROME_MAJOR + '", "Not.A/Brand";v="99", "Google Chrome";v="' + CHROME_MAJOR + '"';
    const cleanChFull =
      '"Chromium";v="' + CHROME_VERSION + '", "Not.A/Brand";v="99.0.0.0", "Google Chrome";v="' + CHROME_VERSION + '"';
    ses.webRequest.onBeforeSendHeaders((details, callback) => {
      const headers = details.requestHeaders || {};
      const url = String(details.url || '');
      const isGoogleAuth =
        url.includes('accounts.google.com') ||
        url.includes('accounts.youtube.com') ||
        url.includes('myaccount.google.com');

      for (const key of Object.keys(headers)) {
        const lower = key.toLowerCase();
        if (isGoogleAuth) {
          if (lower === 'user-agent') headers[key] = FIREFOX_AUTH_UA;
          else if (lower.startsWith('sec-ch-ua')) delete headers[key];
        } else {
          if (lower === 'sec-ch-ua') headers[key] = cleanChUa;
          else if (lower === 'sec-ch-ua-full-version-list') headers[key] = cleanChFull;
        }
      }
      callback({ requestHeaders: headers });
    });
  } catch {}

  const allowed = new Set(['fullscreen', 'clipboard-sanitized-write']);
  ses.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(allowed.has(permission));
  });
  ses.setPermissionCheckHandler((_webContents, permission) => {
    return allowed.has(permission);
  });

  if (isYoutubeCapable) {
    syncSponsorBlockForSession(ses, true).catch(() => {});
  }
  return ses;
}

function ensurePartitionSession(partition, forceYoutubeCapable = false) {
  const partStr = partition ? String(partition) : '';
  const ses = partStr ? session.fromPartition(partStr) : session.defaultSession;
  return configureSession(ses, partStr, forceYoutubeCapable);
}

function setupSession() {
  configureSession(session.defaultSession, '__default__', true);
  if (state && state.accounts) {
    for (const plat of PLATFORMS) {
      const list = state.accounts[plat] || [];
      for (const acc of list) {
        if (acc && acc.partition) ensurePartitionSession(acc.partition, plat === 'youtube');
      }
    }
  }
}

app.on('second-instance', () => {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
});

app.on('window-all-closed', () => {
  app.quit();
});

app.on('will-quit', () => {
  if (app.isReady()) {
    globalShortcut.unregisterAll();
  }
  saveStateNow();
});

const hasLock = app.requestSingleInstanceLock();
if (!hasLock) {
  app.quit();
} else {
  app.whenReady().then(() => {
    state = loadState();
    state.menuOpen = false;
    Menu.setApplicationMenu(null);
    initAdGuardEngine();
    setupSession();
    setupGuestWebContents();
    setupIpc();
    createWindow();
    registerShortcuts();
    // Прогреваем фоновый offscreen-движок ЛС сразу после старта окна, чтобы чаты открывались мгновенно
    setTimeout(() => {
      if (win && !win.isDestroyed()) ensureDmEngine();
    }, 900);
    // Фоновое обновление фильтров AdGuard раз в 24 часа, если включено автообновление
    setTimeout(() => {
      if (!adguardEngine || !adguardEngine.config.autoUpdate) return;
      const last = Number(adguardEngine.config.lastUpdatedAt || 0);
      if (Date.now() - last > 24 * 60 * 60 * 1000) {
        adguardEngine.updateAllFilters().then(() => broadcastAdGuardChange(true)).catch(() => {});
      }
    }, 18000);
  });
}
