'use strict';

const TT_INJECT = window.TTF_INJECT || { controller: '', css: '' };
const IG_INJECT = window.SF_INSTAGRAM_INJECT || { controller: '', css: '' };
const YT_INJECT = window.SF_YOUTUBE_INJECT || { controller: '', css: '' };

const PLATFORM_META = {
  tiktok: {
    name: 'TikTok',
    defaultUrl: 'https://www.tiktok.com/foryou?lang=ru',
    inject: TT_INJECT,
    ctrl: 'window.__TIKTOK_FLOAT__'
  },
  instagram: {
    name: 'Instagram',
    defaultUrl: 'https://www.instagram.com/reels/',
    feedUrl: 'https://www.instagram.com/',
    inject: IG_INJECT,
    ctrl: 'window.__SF_PLAYER__'
  },
  youtube: {
    name: 'YouTube',
    defaultUrl: 'https://www.youtube.com/shorts?hl=ru',
    homeUrl: 'https://www.youtube.com/?hl=ru',
    inject: YT_INJECT,
    ctrl: 'window.__SF_PLAYER__'
  }
};

const PLATFORM_ORDER = ['tiktok', 'instagram', 'youtube'];
const ZOOM_STEPS = [0.75, 0.8, 0.85, 0.9, 1, 1.1, 1.25];
const SPEED_CYCLE = [1, 1.5, 2, 0.5];
const SPEED_ALL = [0.5, 1, 1.25, 1.5, 2];
const HOLD_DELAY_MS = 220;
const HOLD_COMPLETE_MS = 600;
const DOUBLE_CLICK_MS = 320;
const RING_CIRCUMFERENCE = 2 * Math.PI * 27;
const MAX_POOL_VIEWS = 6;

const ICONS = {
  play: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8.2 5.6v12.8l10.2-6.4L8.2 5.6z" fill="currentColor"></path>
    </svg>`,
  pause: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="7" y="5.5" width="3.5" height="13" rx="1.2" fill="currentColor"></rect>
      <rect x="13.5" y="5.5" width="3.5" height="13" rx="1.2" fill="currentColor"></rect>
    </svg>`,
  volume: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
         stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M11 5L6 9H3v6h3l5 4V5z"></path>
      <path d="M15.5 8.5a5 5 0 0 1 0 7"></path>
      <path d="M18.5 5.5a9 9 0 0 1 0 13"></path>
    </svg>`,
  volumeLow: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
         stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M11 5L6 9H3v6h3l5 4V5z"></path>
      <path d="M15.5 8.5a5 5 0 0 1 0 7"></path>
    </svg>`,
  muted: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
         stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M11 5L6 9H3v6h3l5 4V5z"></path>
      <path d="M16 9l5 6"></path>
      <path d="M21 9l-5 6"></path>
    </svg>`,
  dmBubble: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
    </svg>`,
  directPlane: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M21 3L10 14"></path>
      <path d="M21 3l-7 18-4-7-7-4 18-7z"></path>
    </svg>`,
  ytRecs: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="3.5" y="4.5" width="7" height="6" rx="1.5"></rect>
      <rect x="13.5" y="4.5" width="7" height="6" rx="1.5"></rect>
      <rect x="3.5" y="13.5" width="7" height="6" rx="1.5"></rect>
      <rect x="13.5" y="13.5" width="7" height="6" rx="1.5"></rect>
    </svg>`,
  shareSend: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M21 3L10 14"></path>
      <path d="M21 3l-7 18-4-7-7-4 18-7z"></path>
    </svg>`,
  copyLink: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11 4.93"></path>
      <path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07L13 19.07"></path>
    </svg>`,
  repost: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M17 2.5l3.5 3.5L17 9.5"></path>
      <path d="M3.5 11V9a3 3 0 0 1 3-3h14"></path>
      <path d="M7 21.5L3.5 18 7 14.5"></path>
      <path d="M20.5 13v2a3 3 0 0 1-3 3h-14"></path>
    </svg>`,
  bookmark: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M6 4.5h12a1 1 0 0 1 1 1V20l-7-4.2L5 20V5.5a1 1 0 0 1 1-1z"></path>
    </svg>`,
  bookmarkFilled: `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M6 4.5h12a1 1 0 0 1 1 1V20l-7-4.2L5 20V5.5a1 1 0 0 1 1-1z"></path>
    </svg>`,
  bell: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
      <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
    </svg>`,
  check: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5"></path>
    </svg>`,
  aspectLand: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="3" y="6" width="18" height="12" rx="2.5"></rect>
    </svg>`,
  aspectPort: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="6" y="3" width="12" height="18" rx="2.5"></rect>
    </svg>`
};

const $ = (id) => document.getElementById(id);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const els = {
  bezel: $('bezel'),
  stage: $('stage'),
  webviewPool: $('webviewPool'),
  dmVideoView: $('dmVideoView'),
  gestureLayer: $('gestureLayer'),
  heartLayer: $('heartLayer'),
  holdRing: $('holdRing'),
  holdRingProgress: $('holdRingProgress'),
  holdRingLabel: $('holdRingLabel'),
  centerGlyph: $('centerGlyph'),
  dragPill: $('dragPill'),
  statusDot: $('statusDot'),
  statusText: $('statusText'),
  modeBanner: $('modeBanner'),
  modeBannerText: $('modeBannerText'),
  modeDoneBtn: $('modeDoneBtn'),

  platformRow: $('platformRow'),
  platformSwitcher: $('platformSwitcher'),
  subModeBar: $('subModeBar'),
  subModeFirst: $('subModeFirst'),
  subModeSecond: $('subModeSecond'),

  sourceTabs: $('sourceTabs'),
  tabFeedBtn: $('tabFeedBtn'),
  tabChatWrap: $('tabChatWrap'),
  tabChatBtn: $('tabChatBtn'),
  tabChatCloseBtn: $('tabChatCloseBtn'),

  closeBtn: $('closeBtn'),
  minBtn: $('minBtn'),
  messagesBtn: $('messagesBtn'),
  messagesBtnIcon: $('messagesBtnIcon'),
  messagesUnreadDot: $('messagesUnreadDot'),
  accountBtn: $('accountBtn'),
  accountBtnAvatar: $('accountBtnAvatar'),
  accountBtnInitial: $('accountBtnInitial'),
  aspectBtn: $('aspectBtn'),
  pinBtn: $('pinBtn'),
  sizeBtn: $('sizeBtn'),
  moreBtn: $('moreBtn'),

  hudAvatar: $('hudAvatar'),
  hudAvatarFallback: $('hudAvatarFallback'),
  hudHandle: $('hudHandle'),
  hudLikedBadge: $('hudLikedBadge'),
  hudRepostBadge: $('hudRepostBadge'),
  hudDesc: $('hudDesc'),
  hudMusicRow: $('hudMusicRow'),
  hudMusic: $('hudMusic'),
  hudLikeBtn: $('hudLikeBtn'),
  hudLikeCount: $('hudLikeCount'),
  hudCommentBtn: $('hudCommentBtn'),
  hudCommentCount: $('hudCommentCount'),
  hudShareBtn: $('hudShareBtn'),
  hudShareIcon: $('hudShareIcon'),
  hudShareLabel: $('hudShareLabel'),
  hudRepostBtn: $('hudRepostBtn'),
  hudRepostIcon: $('hudRepostIcon'),
  hudRepostLabel: $('hudRepostLabel'),

  prevBtn: $('prevBtn'),
  playBtn: $('playBtn'),
  nextBtn: $('nextBtn'),
  volumeControl: $('volumeControl'),
  volumePopover: $('volumePopover'),
  volumePopoverVal: $('volumePopoverVal'),
  volumeTrack: $('volumeTrack'),
  volumeFill: $('volumeFill'),
  volumeThumb: $('volumeThumb'),
  muteBtn: $('muteBtn'),
  speedBtn: $('speedBtn'),
  timeDisplay: $('timeDisplay'),
  autoBtn: $('autoBtn'),
  autoLabel: $('autoLabel'),
  scrubber: $('scrubber'),
  scrubberFill: $('scrubberFill'),

  accountSheet: $('accountSheet'),
  acctPlatTabs: $('acctPlatTabs'),
  accountList: $('accountList'),
  addAccountForm: $('addAccountForm'),
  addAccountInput: $('addAccountInput'),
  addAccountConfirmBtn: $('addAccountConfirmBtn'),
  addAccountBtn: $('addAccountBtn'),
  accountLoginBtn: $('accountLoginBtn'),
  accountLoginLabel: $('accountLoginLabel'),

  settingsSheet: $('settingsSheet'),
  speedMeta: $('speedMeta'),
  speedChips: $('speedChips'),
  autoStatusMeta: $('autoStatusMeta'),
  modeIntervalBtn: $('modeIntervalBtn'),
  modeEndBtn: $('modeEndBtn'),
  intervalChips: $('intervalChips'),
  skipLivesSection: $('skipLivesSection'),
  skipLivesBtn: $('skipLivesBtn'),
  skipLivesMeta: $('skipLivesMeta'),
  ytLandscapeSection: $('ytLandscapeSection'),
  ytLandscapeBtn: $('ytLandscapeBtn'),
  adguardIcon: $('adguardIcon'),
  adguardMeta: $('adguardMeta'),
  adguardSettingsBtn: $('adguardSettingsBtn'),
  adguardToggleBtn: $('adguardToggleBtn'),
  sponsorBlockIcon: $('sponsorBlockIcon'),
  sponsorBlockMeta: $('sponsorBlockMeta'),
  sponsorBlockSettingsBtn: $('sponsorBlockSettingsBtn'),
  sponsorBlockToggleBtn: $('sponsorBlockToggleBtn'),
  sizeMeta: $('sizeMeta'),
  presetChips: $('presetChips'),
  volumeSlider: $('volumeSlider'),
  volumeSettingsVal: $('volumeSettingsVal'),
  opacityInput: $('opacity'),
  opacityVal: $('opacityVal'),
  zoomOutBtn: $('zoomOutBtn'),
  zoomVal: $('zoomVal'),
  zoomInBtn: $('zoomInBtn'),
  qrLoginBtn: $('qrLoginBtn'),
  qrLoginLabel: $('qrLoginLabel'),
  siteMenuBtn: $('siteMenuBtn'),
  siteMenuLabel: $('siteMenuLabel'),
  reloadBtn: $('reloadBtn'),
  browserBtn: $('browserBtn'),

  shareSheet: $('shareSheet'),
  shareCloseBtn: $('shareCloseBtn'),
  shareSearchInput: $('shareSearchInput'),
  shareSkeleton: $('shareSkeleton'),
  shareLoginBox: $('shareLoginBox'),
  shareQrBtn: $('shareQrBtn'),
  shareEmptyBox: $('shareEmptyBox'),
  shareContactsList: $('shareContactsList'),
  shareNoteInput: $('shareNoteInput'),
  shareSendBtn: $('shareSendBtn'),
  shareCopyLinkBtn: $('shareCopyLinkBtn'),
  shareOpenMessagesBtn: $('shareOpenMessagesBtn'),

  qrWelcome: $('qrWelcome'),
  qrWelcomeTitle: $('qrWelcomeTitle'),
  qrWelcomeSub: $('qrWelcomeSub'),
  welcomeQrBtn: $('welcomeQrBtn'),
  welcomeSkipBtn: $('welcomeSkipBtn'),

  loading: $('loading'),
  loadingTitle: document.querySelector('#loading .overlay-title'),
  loadingSub: document.querySelector('#loading .overlay-sub'),
  errorPanel: $('errorPanel'),
  errorTitle: $('errorTitle'),
  errorText: $('errorText'),
  retryBtn: $('retryBtn'),
  errorBrowserBtn: $('errorBrowserBtn'),
  toast: $('toast')
};

/* ─── Состояние плеера и пула webview ────────────────────────────── */

let appState = null;
let currentPlatform = 'tiktok'; // 'tiktok' | 'instagram' | 'youtube'
let currentOrientation = 'portrait'; // 'portrait' | 'landscape'
let lastYtWatchUrl = '';
const webviewPool = new Map(); // key = `${platform}:${accountId}` -> slot
let activeSlotKey = '';

let dmViewReady = false;
let dmViewInitialized = false;
let dmViewCleanupKey = null;
let dmViewPartition = '';
let activeTab = 'feed'; // 'feed' | 'friends' | 'chat' (для TikTok DM)
let chatTabName = '';
let chatTabOpen = false;
let dmViewMode = 'none';
let pendingFriendsSpaNav = false;
let dmReadyToken = 0;

let toastTimer = null;
let loadingTimer = null;
let opacityTimer = null;
let centerGlyphTimer = null;
let syncPollTimer = null;
let lastPlaying = null;
let commentsOpen = false;
let commentsOpening = false;
let commentsSyncToken = 0;
let commentsSwitchTimer = null;
let messagesOpen = false;
let ytRecsOpen = false;
let settingsOpen = false;
let accountsOpen = false;
let accountsSheetPlat = 'tiktok';
let shareOpen = false;
let interactiveModal = false;
let loginMode = false;
let onboardingPromptedThisSession = false;
let currentHud = null;
let lastHudVideoId = '';
let lastIpcHudAt = 0;
let actionBusy = false;
let dmEngineWarmed = false;
let ytRecsWarmed = false;
let volumeSaveTimer = null;
let lastNonZeroVolume = 0.7;
let lastNavDirection = 1;
let liveSkipCooldownUntil = 0;
let liveBlockToastUntil = 0;

let dmContactsCache = [];
let dialogContactsCache = [];
let shareSelectedIds = new Set();
let shareSending = false;

let activeResizeEdge = null;
let resizeRaf = 0;
let lastShiftKey = false;

const gesture = {
  down: false,
  pointerId: null,
  startX: 0,
  startY: 0,
  downAt: 0,
  moved: false,
  holdVisualTimer: null,
  holdRaf: 0,
  holdTriggered: false,
  lastTapAt: 0,
  lastTapX: 0,
  lastTapY: 0,
  singleTapTimer: null,
  wheelLockUntil: 0
};

document.addEventListener('DOMContentLoaded', init);

/* ─── Вспомогательные функции слотов и платформ ──────────────────── */

function getActiveAccount(platform) {
  const plat = platform || currentPlatform;
  const list = (appState && appState.accounts && appState.accounts[plat]) || [];
  const activeId = (appState && appState.activeAccountId && appState.activeAccountId[plat]) || 'default';
  return list.find((a) => a.id === activeId) || list[0] || { id: 'default', label: 'Основной', handle: '', avatar: '', partition: '' };
}

function slotKeyFor(platform, accountId) {
  return platform + ':' + (accountId || 'default');
}

function currentSlot() {
  return webviewPool.get(activeSlotKey) || null;
}

function isUsingDmTab() {
  return currentPlatform === 'tiktok' && activeTab !== 'feed';
}

function activeView() {
  if (isUsingDmTab()) return els.dmVideoView;
  const slot = currentSlot();
  return slot ? slot.el : null;
}

function activeReady() {
  if (isUsingDmTab()) return dmViewReady;
  const slot = currentSlot();
  return Boolean(slot && slot.ready);
}

function activeGuestId() {
  try {
    const v = activeView();
    return v && typeof v.getWebContentsId === 'function' ? v.getWebContentsId() : null;
  } catch {
    return null;
  }
}

function ctrlRef(platform) {
  const p = platform || currentPlatform;
  return (PLATFORM_META[p] && PLATFORM_META[p].ctrl) || 'window.__SF_PLAYER__';
}

function platformUrl(platform) {
  if (platform === 'instagram') {
    return appState && appState.instagramSection === 'feed'
      ? PLATFORM_META.instagram.feedUrl
      : PLATFORM_META.instagram.defaultUrl;
  }
  if (platform === 'youtube') {
    if (appState && appState.youtubeSection === 'watch' && lastYtWatchUrl) {
      return lastYtWatchUrl;
    }
    return PLATFORM_META.youtube.defaultUrl;
  }
  return PLATFORM_META.tiktok.defaultUrl;
}

function formatDuration(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const rs = r < 10 ? '0' + r : String(r);
  if (h > 0) return h + ':' + (m < 10 ? '0' + m : m) + ':' + rs;
  return m + ':' + rs;
}

function formatSpeed(rate) {
  const n = Number(rate) || 1;
  return (Number.isInteger(n) ? String(n) : String(n)) + '×';
}

/* ─── Инициализация ──────────────────────────────────────────────── */

async function init() {
  if (!window.appApi) {
    showError('Не загрузился внутренний интерфейс приложения');
    return;
  }

  bindWindowControls();
  bindResizeHandles();
  bindPlatformSwitcher();
  bindAccountSheet();

  try {
    appState = await window.appApi.getState();
  } catch (error) {
    console.error('Не удалось получить настройки:', error);
    appState = fallbackState();
  }

  currentPlatform = PLATFORM_META[appState.activePlatform] ? appState.activePlatform : 'tiktok';
  currentOrientation = appState.orientation === 'landscape' ? 'landscape' : 'portrait';
  accountsSheetPlat = currentPlatform;

  applyResponsiveClasses(appState.width || 412, appState.height || 720);
  applyStateToUI();
  bindPageControls();
  bindSourceTabs();
  bindShareSheet();
  bindGestures();
  bindKeyboard();

  window.appApi.onStateChanged(handleExternalState);
  window.appApi.onCommentsWindowState(handleCommentsWindowState);
  window.appApi.onCommentsAction(handleCommentsAction);
  window.appApi.onMessagesWindowState(handleMessagesWindowState);
  window.appApi.onMessagesOpenVideo(handleOpenDmVideo);
  if (window.appApi.onMessagesOpenStory) {
    window.appApi.onMessagesOpenStory(handleOpenFriendStory);
  }
  window.appApi.onMessagesContacts(handleIncomingDmContacts);
  window.appApi.onMessagesUnread(updateUnreadMessagesUI);
  window.appApi.onMessagesOpenLogin((plat) => {
    if (plat && PLATFORM_META[plat] && plat !== currentPlatform) {
      switchPlatform(plat).then(() => startLogin());
    } else {
      startLogin();
    }
  });
  if (window.appApi.onYtRecsWindowState) {
    window.appApi.onYtRecsWindowState(handleYtRecsWindowState);
  }
  if (window.appApi.onYtRecsPlayVideo) {
    window.appApi.onYtRecsPlayVideo(handlePlayYouTubeFromRecs);
  }
  if (window.appApi.onYtRecsOpenLogin) {
    window.appApi.onYtRecsOpenLogin(() => {
      switchPlatform('youtube').then(() => startLogin());
    });
  }
  if (window.appApi.onAuthLoginCompleted) {
    window.appApi.onAuthLoginCompleted((info) => {
      const plat = (info && info.platform) || currentPlatform;
      const pName = (PLATFORM_META[plat] && PLATFORM_META[plat].name) || plat;
      for (const slot of webviewPool.values()) {
        if (slot && slot.platform === plat && slot.wv && slot.ready) {
          try { slot.wv.reload(); } catch {}
        }
      }
      if (info && info.loggedIn) {
        if (plat === 'youtube') window.appApi.warmYtRecs().catch(() => {});
        toast('Вход в ' + pName + ' выполнен');
      }
    });
  }
  if (window.appApi.onShareRefreshContactsStealth) {
    window.appApi.onShareRefreshContactsStealth(() => {
      handleStealthRefreshContacts().catch(() => {});
    });
  }
  if (window.appApi.onShareSendCommentStealth) {
    window.appApi.onShareSendCommentStealth((payload) => {
      handleStealthSendComment(payload).catch(() => {});
    });
  }
  window.appApi.onWindowBounds(handleWindowBounds);
  if (window.appApi.onLiveBlocked) {
    window.appApi.onLiveBlocked(handleLiveBlocked);
  }

  await activatePlatformSlot(currentPlatform, getActiveAccount(currentPlatform).id, null);
  startSyncPoll();
}

function fallbackState() {
  return {
    activePlatform: 'tiktok',
    instagramSection: 'reels',
    youtubeSection: 'shorts',
    autoLandscapeYoutube: true,
    accounts: {
      tiktok: [{ id: 'default', label: 'Основной', handle: '', avatar: '', partition: '' }],
      instagram: [{ id: 'default', label: 'Основной', handle: '', avatar: '', partition: '' }],
      youtube: [{ id: 'default', label: 'Основной', handle: '', avatar: '', partition: '' }]
    },
    activeAccountId: { tiktok: 'default', instagram: 'default', youtube: 'default' },
    userAgent: navigator.userAgent,
    webviewPreloadUrl: '',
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
    menuOpen: false,
    onboardingSeen: false,
    width: 412,
    height: 720,
    orientation: 'portrait',
    presetId: 'standard'
  };
}

/* ─── Пул живых <webview> и мгновенное переключение платформ ─────── */

async function createOrGetSlot(platform, accountId, customUrl) {
  const accList = (appState && appState.accounts && appState.accounts[platform]) || [];
  const acc = accList.find((a) => a.id === accountId) || getActiveAccount(platform);
  const key = slotKeyFor(platform, acc.id);
  const existing = webviewPool.get(key);
  if (existing) {
    existing.lastUsedAt = Date.now();
    if (customUrl && existing.el) {
      loadUrlOnSlot(existing, customUrl);
    }
    return existing;
  }

  // Контроль памяти: держим до MAX_POOL_VIEWS живых сессий
  if (webviewPool.size >= MAX_POOL_VIEWS) {
    let oldestKey = '';
    let oldestTs = Infinity;
    for (const [k, s] of webviewPool.entries()) {
      if (k !== activeSlotKey && s.lastUsedAt < oldestTs) {
        oldestTs = s.lastUsedAt;
        oldestKey = k;
      }
    }
    if (oldestKey) {
      const old = webviewPool.get(oldestKey);
      if (old && old.el) {
        try { old.el.remove(); } catch {}
      }
      webviewPool.delete(oldestKey);
    }
  }

  if (acc.partition && window.appApi.preparePartition) {
    await window.appApi.preparePartition(acc.partition).catch(() => {});
  }

  const wv = document.createElement('webview');
  wv.className = 'pool-view bg-inactive';
  wv.setAttribute('webpreferences', 'backgroundThrottling=false, contextIsolation=yes, nodeIntegration=no');
  if (acc.partition) wv.setAttribute('partition', acc.partition);
  if (appState && appState.webviewPreloadUrl) {
    wv.setAttribute('preload', appState.webviewPreloadUrl);
  }
  if (appState && appState.userAgent) {
    try { wv.setAttribute('useragent', appState.userAgent); } catch {}
  }

  const slot = {
    key,
    platform,
    accountId: acc.id,
    partition: acc.partition || '',
    el: wv,
    ready: false,
    cleanupKey: null,
    readyToken: 0,
    lastHud: null,
    lastUrl: customUrl || platformUrl(platform),
    lastUsedAt: Date.now()
  };

  wv.addEventListener('dom-ready', () => onSlotDomReady(slot));
  wv.addEventListener('did-fail-load', (ev) => onSlotDidFailLoad(slot, ev));
  wv.addEventListener('did-start-loading', () => onSlotDidStartLoading(slot));
  wv.addEventListener('did-stop-loading', () => {
    if (slot.key === activeSlotKey && slot.ready && !isUsingDmTab()) {
      hideLoadingSoon(0);
    }
  });
  wv.addEventListener('ipc-message', (ev) => {
    if (slot.key === activeSlotKey && !isUsingDmTab()) {
      onWebviewIpcMessage(ev, slot);
    }
  });

  els.webviewPool.appendChild(wv);
  webviewPool.set(key, slot);

  wv.src = slot.lastUrl;
  return slot;
}

function loadUrlOnSlot(slot, url) {
  if (!slot || !slot.el || !url) return;
  slot.lastUrl = url;
  try {
    const p = slot.el.loadURL(url);
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch {
    slot.el.src = url;
  }
}

async function onSlotDomReady(slot) {
  const token = ++slot.readyToken;
  slot.ready = false;
  slot.cleanupKey = null;

  const isCurrent = slot.key === activeSlotKey && !isUsingDmTab();
  if (isCurrent) {
    setPillState('Загрузка', 'loading', true);
    hideError();
  }
  setZoomOnView(slot.el, appState.zoom);

  await delay(100);
  if (token !== slot.readyToken || !webviewPool.has(slot.key)) return;

  const inject = PLATFORM_META[slot.platform].inject;
  if (!appState.menuOpen && inject && inject.css) {
    try { slot.cleanupKey = await slot.el.insertCSS(inject.css); } catch {}
  }
  if (token !== slot.readyToken || !webviewPool.has(slot.key)) return;

  if (inject && inject.controller) {
    try {
      await slot.el.executeJavaScript(inject.controller, true);
    } catch (error) {
      console.warn('Не удалось внедрить контроллер ' + slot.platform + ':', error);
    }
  }
  if (token !== slot.readyToken || !webviewPool.has(slot.key)) return;

  slot.ready = true;
  const stillActive = slot.key === activeSlotKey && !isUsingDmTab();

  if (!stillActive) {
    try { slot.el.setAudioMuted(true); } catch {}
    evalOnView(slot.el, ctrlRef(slot.platform) + ' ? ' + ctrlRef(slot.platform) + '.setPaused(true) : false');
    return;
  }

  try { slot.el.setAudioMuted(Boolean(appState.muted)); } catch {}
  await pushSettingsToPage();
  setZoomOnView(slot.el, appState.zoom);
  window.appApi.activateFeed(activeGuestId()).catch(() => {});

  updateIdlePill();
  hideLoadingSoon(260);

  if (commentsOpen) {
    ensureCommentsOpen(false);
  }

  if (slot.platform === 'tiktok' && !dmEngineWarmed) {
    dmEngineWarmed = true;
    setTimeout(() => window.appApi.warmDmEngine().catch(() => {}), 3500);
  } else if (slot.platform === 'youtube' && !ytRecsWarmed) {
    ytRecsWarmed = true;
    setTimeout(() => window.appApi.warmYtRecs().catch(() => {}), 800);
  }
}

function onSlotDidStartLoading(slot) {
  if (slot.key !== activeSlotKey || isUsingDmTab() || slot.ready) return;
  if (els.loading.classList.contains('hidden')) {
    const pName = PLATFORM_META[slot.platform].name;
    showLoading('Загрузка ленты', 'Подключаюсь к ' + pName);
  }
  setPillState('Загрузка', 'loading', true);
}

function onSlotDidFailLoad(slot, event) {
  if (!event.isMainFrame || event.errorCode === -3) return;
  slot.ready = false;
  if (slot.key !== activeSlotKey || isUsingDmTab()) return;
  const pName = PLATFORM_META[slot.platform].name;
  if (els.errorTitle) els.errorTitle.textContent = 'Не удалось открыть ' + pName;
  showError(
    'Проверь соединение с интернетом и попробуй снова' +
      (event.errorDescription ? ' (' + event.errorDescription + ')' : '')
  );
  setPillState('Нет сети', 'error', true);
}

async function activatePlatformSlot(platform, accountId, customUrl) {
  const prevSlot = currentSlot();
  if (prevSlot && prevSlot.el) {
    try { prevSlot.el.setAudioMuted(true); } catch {}
    if (prevSlot.ready) {
      evalOnView(prevSlot.el, ctrlRef(prevSlot.platform) + ' ? ' + ctrlRef(prevSlot.platform) + '.setPaused(true) : false');
    }
    prevSlot.el.classList.add('bg-inactive');
  }
  if (isUsingDmTab() && dmViewReady) {
    try { els.dmVideoView.setAudioMuted(true); } catch {}
    evalOnView(els.dmVideoView, 'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.setPaused(true) : false');
  }

  currentPlatform = platform;
  accountsSheetPlat = platform;
  if (platform !== 'tiktok') {
    els.dmVideoView.classList.add('hidden');
    els.sourceTabs.classList.add('hidden');
  } else if (chatTabOpen) {
    els.sourceTabs.classList.remove('hidden');
    els.dmVideoView.classList.toggle('hidden', activeTab === 'feed');
  }

  const acc = accountId
    ? ((appState.accounts[platform] || []).find((a) => a.id === accountId) || getActiveAccount(platform))
    : getActiveAccount(platform);

  const slot = await createOrGetSlot(platform, acc.id, customUrl);
  activeSlotKey = slot.key;

  if (!isUsingDmTab()) {
    slot.el.classList.remove('bg-inactive');
    try { slot.el.setAudioMuted(Boolean(appState.muted)); } catch {}
  }

  updatePlatformChromeUI();
  updateAccountButtonUI();
  hideError();

  if (slot.ready) {
    hideLoadingSoon(0);
    updateIdlePill();
    await pushSettingsToPage();
    if (!isUsingDmTab()) {
      evalOnView(slot.el, ctrlRef(platform) + ' ? ' + ctrlRef(platform) + '.setPaused(false) : false');
      if (slot.lastHud) applyHudUpdate(slot.lastHud);
      else resetHudForPlatform(platform);
      const freshHud = await pageEval(ctrlRef(platform) + ' ? ' + ctrlRef(platform) + '.status() : null');
      if (freshHud && freshHud.ok) applyHudUpdate(freshHud);
    }
    if (commentsOpen) ensureCommentsOpen(false);
  } else {
    resetHudForPlatform(platform);
    const pName = PLATFORM_META[platform].name;
    showLoading('Загрузка ' + pName, 'Подключаюсь к ' + pName);
    setPillState('Загрузка', 'loading', true);
    clearTimeout(loadingTimer);
    loadingTimer = setTimeout(() => {
      if (currentSlot() === slot && !slot.ready) {
        els.loadingSub.textContent = 'Загрузка занимает дольше обычного. Проверь сеть или нажми «Обновить»';
        setPillState('Медленно', 'loading', true);
      }
    }, 15000);
  }

  // Адаптация формата 16:9 / 9:16 при переключении платформ
  if (appState && appState.autoLandscapeYoutube !== false) {
    const wantLand =
      platform === 'youtube' &&
      Boolean(
        (customUrl && /\/watch\?/.test(customUrl)) ||
        (slot.lastHud && slot.lastHud.isLandscape)
      );
    const targetOrient = wantLand ? 'landscape' : 'portrait';
    if (targetOrient !== currentOrientation) {
      setOrientation(targetOrient, true);
    }
  }

  if (platform === 'youtube' && !ytRecsWarmed) {
    ytRecsWarmed = true;
    window.appApi.warmYtRecs().catch(() => {});
  }
}

async function switchPlatform(platform, opts) {
  if (!PLATFORM_META[platform]) return;
  closeShareSheet();
  closeSettings();
  closeAccountSheet();

  if (loginMode) {
    loginMode = false;
    syncPassthroughMode();
  }

  const samePlat = platform === currentPlatform && !(opts && opts.forceReload);
  if (samePlat && !(opts && opts.url)) return;

  appState.activePlatform = platform;
  await saveState({ activePlatform: platform });
  await activatePlatformSlot(platform, getActiveAccount(platform).id, opts && opts.url ? opts.url : null);
}

/* ─── Переключатель платформ и подрежимов ────────────────────────── */

function bindPlatformSwitcher() {
  els.platformSwitcher.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-platform]');
    if (!btn) return;
    switchPlatform(btn.dataset.platform);
  });

  els.subModeFirst.addEventListener('click', async () => {
    if (currentPlatform === 'instagram') {
      if (appState.instagramSection === 'reels') return;
      appState.instagramSection = 'reels';
      await saveState({ instagramSection: 'reels' });
      updatePlatformChromeUI();
      const slot = currentSlot();
      if (slot) loadUrlOnSlot(slot, PLATFORM_META.instagram.defaultUrl);
    } else if (currentPlatform === 'youtube') {
      appState.youtubeSection = 'shorts';
      await saveState({ youtubeSection: 'shorts' });
      updatePlatformChromeUI();
      if (appState.autoLandscapeYoutube !== false && currentOrientation !== 'portrait') {
        setOrientation('portrait', true);
      }
      const slot = currentSlot();
      if (slot) loadUrlOnSlot(slot, PLATFORM_META.youtube.defaultUrl);
    }
  });

  els.subModeSecond.addEventListener('click', async () => {
    if (currentPlatform === 'instagram') {
      if (appState.instagramSection === 'feed') return;
      appState.instagramSection = 'feed';
      await saveState({ instagramSection: 'feed' });
      updatePlatformChromeUI();
      const slot = currentSlot();
      if (slot) loadUrlOnSlot(slot, PLATFORM_META.instagram.feedUrl);
    } else if (currentPlatform === 'youtube') {
      appState.youtubeSection = 'watch';
      await saveState({ youtubeSection: 'watch' });
      updatePlatformChromeUI();
      if (lastYtWatchUrl) {
        const slot = currentSlot();
        if (slot) loadUrlOnSlot(slot, lastYtWatchUrl);
        if (appState.autoLandscapeYoutube !== false && currentOrientation !== 'landscape') {
          setOrientation('landscape', true);
        }
      }
      if (!ytRecsOpen) {
        await openYtRecsWindow();
      }
    }
  });
}

function updatePlatformChromeUI() {
  for (const btn of els.platformSwitcher.querySelectorAll('[data-platform]')) {
    const active = btn.dataset.platform === currentPlatform;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  }

  const pName = PLATFORM_META[currentPlatform].name;

  // Верхняя левая кнопка контекстной панели
  if (currentPlatform === 'youtube') {
    els.messagesBtnIcon.innerHTML = ICONS.ytRecs;
    els.messagesBtn.title = 'Рекомендации YouTube (R)';
    els.messagesBtn.setAttribute('aria-label', 'Рекомендации YouTube');
    els.messagesBtn.classList.toggle('active', ytRecsOpen);
    els.messagesBtn.setAttribute('aria-pressed', String(ytRecsOpen));
    els.messagesUnreadDot.classList.add('hidden');
  } else if (currentPlatform === 'instagram') {
    els.messagesBtnIcon.innerHTML = ICONS.directPlane;
    els.messagesBtn.title = 'Instagram Direct (D)';
    els.messagesBtn.setAttribute('aria-label', 'Instagram Direct');
    els.messagesBtn.classList.toggle('active', messagesOpen);
    els.messagesBtn.setAttribute('aria-pressed', String(messagesOpen));
    els.messagesUnreadDot.classList.add('hidden');
  } else {
    els.messagesBtnIcon.innerHTML = ICONS.dmBubble;
    els.messagesBtn.title = 'Личные сообщения TikTok (D)';
    els.messagesBtn.setAttribute('aria-label', 'Личные сообщения TikTok');
    els.messagesBtn.classList.toggle('active', messagesOpen);
    els.messagesBtn.setAttribute('aria-pressed', String(messagesOpen));
  }

  // Подрежим (Reels/Лента для Instagram, Shorts/Видео для YouTube)
  if (currentPlatform === 'instagram') {
    els.subModeBar.classList.remove('hidden');
    els.subModeFirst.textContent = 'Reels';
    els.subModeSecond.textContent = 'Лента';
    const isReels = !appState || appState.instagramSection !== 'feed';
    els.subModeFirst.classList.toggle('active', isReels);
    els.subModeSecond.classList.toggle('active', !isReels);
  } else if (currentPlatform === 'youtube') {
    els.subModeBar.classList.remove('hidden');
    els.subModeFirst.textContent = 'Shorts';
    els.subModeSecond.textContent = 'Видео';
    const isWatch = Boolean(
      (currentHud && currentHud.platform === 'youtube' && currentHud.contentType === 'watch') ||
      (appState && appState.youtubeSection === 'watch' && lastYtWatchUrl)
    );
    els.subModeFirst.classList.toggle('active', !isWatch);
    els.subModeSecond.classList.toggle('active', isWatch);
  } else {
    els.subModeBar.classList.add('hidden');
  }

  // Кнопка 16:9 / 9:16 на YouTube
  els.aspectBtn.classList.toggle('hidden', currentPlatform !== 'youtube');
  els.aspectBtn.innerHTML = currentOrientation === 'landscape' ? ICONS.aspectPort : ICONS.aspectLand;
  els.aspectBtn.title = currentOrientation === 'landscape' ? 'Вертикальный режим (9:16)' : 'Широкий режим (16:9)';

  // Нижние контекстные кнопки действий
  if (currentPlatform === 'tiktok') {
    els.hudShareIcon.innerHTML = ICONS.shareSend;
    els.hudShareLabel.textContent = 'В ЛС';
    els.hudShareBtn.title = 'Отправить контактам';
    els.hudRepostIcon.innerHTML = ICONS.repost;
    els.holdRingLabel.textContent = 'Репост';
  } else if (currentPlatform === 'instagram') {
    els.hudShareIcon.innerHTML = ICONS.copyLink;
    els.hudShareLabel.textContent = 'Ссылка';
    els.hudShareBtn.title = 'Скопировать ссылку на Reels';
    const saved = Boolean(currentHud && currentHud.saved);
    els.hudRepostIcon.innerHTML = saved ? ICONS.bookmarkFilled : ICONS.bookmark;
    els.hudRepostLabel.textContent = saved ? 'Сохранено' : 'Сохранить';
    els.holdRingLabel.textContent = 'Сохранить';
  } else {
    els.hudShareIcon.innerHTML = ICONS.copyLink;
    els.hudShareLabel.textContent = 'Ссылка';
    els.hudShareBtn.title = 'Скопировать ссылку на видео';
    const sub = Boolean(currentHud && currentHud.subscribed);
    els.hudRepostIcon.innerHTML = sub ? ICONS.check : ICONS.bell;
    els.hudRepostLabel.textContent = sub ? 'Подписка' : 'Подписаться';
    els.holdRingLabel.textContent = 'Подписаться';
  }

  // Настройки под текущую платформу
  if (els.skipLivesSection) {
    els.skipLivesSection.classList.toggle('hidden', currentPlatform !== 'tiktok');
  }
  if (els.ytLandscapeSection) {
    els.ytLandscapeSection.classList.toggle('hidden', currentPlatform !== 'youtube');
  }
  if (els.qrLoginLabel) {
    els.qrLoginLabel.textContent = currentPlatform === 'tiktok' ? 'Войти по QR-коду' : 'Войти в ' + pName;
  }
  if (els.siteMenuLabel) {
    els.siteMenuLabel.textContent = 'Интерфейс ' + pName;
  }
  if (els.timeDisplay) {
    els.timeDisplay.classList.toggle('hidden', currentPlatform !== 'youtube');
  }
}

/* ─── Единый мультиаккаунт (TikTok · Instagram · YouTube) ─────────── */

function bindAccountSheet() {
  els.accountBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleAccountSheet();
  });

  els.acctPlatTabs.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-plat]');
    if (!btn) return;
    accountsSheetPlat = btn.dataset.plat;
    els.addAccountForm.classList.add('hidden');
    renderAccountSheet();
  });

  els.addAccountBtn.addEventListener('click', () => {
    const show = els.addAccountForm.classList.contains('hidden');
    els.addAccountForm.classList.toggle('hidden', !show);
    if (show) {
      els.addAccountInput.value = '';
      els.addAccountInput.focus();
    }
  });

  const confirmAdd = async () => {
    const label = els.addAccountInput.value.trim();
    const plat = accountsSheetPlat;
    els.addAccountForm.classList.add('hidden');
    const res = await window.appApi.addAccount({ platform: plat, label });
    if (res && res.ok && res.state) {
      appState = { ...appState, ...res.state };
      renderAccountSheet();
      updateAccountButtonUI();
      closeAccountSheet();
      await switchPlatform(plat, { forceReload: true });
      toast('Создан аккаунт: ' + res.account.label);
      setTimeout(() => startLogin(), 550);
    } else if (res && res.reason === 'limit') {
      toast('Достигнут лимит аккаунтов (12)');
    }
  };

  els.addAccountConfirmBtn.addEventListener('click', confirmAdd);
  els.addAccountInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      confirmAdd();
    } else if (e.key === 'Escape') {
      els.addAccountForm.classList.add('hidden');
    }
  });

  els.accountLoginBtn.addEventListener('click', async () => {
    const plat = accountsSheetPlat;
    closeAccountSheet();
    if (plat !== currentPlatform) {
      await switchPlatform(plat);
    }
    startLogin();
  });
}

function toggleAccountSheet() {
  if (accountsOpen) closeAccountSheet();
  else openAccountSheet();
}

function openAccountSheet() {
  if (settingsOpen) closeSettings();
  if (shareOpen) closeShareSheet();
  accountsOpen = true;
  accountsSheetPlat = currentPlatform;
  els.addAccountForm.classList.add('hidden');
  renderAccountSheet();
  els.accountSheet.classList.remove('hidden');
  els.accountBtn.classList.add('active');
  els.accountBtn.setAttribute('aria-expanded', 'true');
  els.bezel.classList.add('chrome-open', 'settings-open');
}

function closeAccountSheet() {
  if (!accountsOpen) return;
  accountsOpen = false;
  els.accountSheet.classList.add('hidden');
  els.accountBtn.classList.remove('active');
  els.accountBtn.setAttribute('aria-expanded', 'false');
  if (!settingsOpen && !shareOpen) {
    els.bezel.classList.remove('chrome-open', 'settings-open');
  }
}

function updateAccountButtonUI() {
  const acc = getActiveAccount(currentPlatform);
  const label = acc.handle ? '@' + acc.handle : acc.label || 'Основной';
  els.accountBtn.title = PLATFORM_META[currentPlatform].name + ' · ' + label + ' (сменить аккаунт)';
  els.accountBtnInitial.textContent = (acc.handle || acc.label || 'А').trim().charAt(0).toUpperCase() || 'А';

  if (acc.avatar) {
    els.accountBtnAvatar.src = acc.avatar;
    els.accountBtnAvatar.classList.remove('hidden');
    els.accountBtnInitial.classList.add('hidden');
  } else {
    els.accountBtnAvatar.classList.add('hidden');
    els.accountBtnInitial.classList.remove('hidden');
  }
}

els.accountBtnAvatar.addEventListener('error', () => {
  els.accountBtnAvatar.classList.add('hidden');
  els.accountBtnInitial.classList.remove('hidden');
});

function renderAccountSheet() {
  if (!appState) return;
  for (const btn of els.acctPlatTabs.querySelectorAll('[data-plat]')) {
    btn.classList.toggle('active', btn.dataset.plat === accountsSheetPlat);
  }
  const pName = PLATFORM_META[accountsSheetPlat].name;
  els.accountLoginLabel.textContent =
    accountsSheetPlat === 'tiktok' ? 'Войти по QR-коду' : 'Войти в ' + pName;

  const list = (appState.accounts && appState.accounts[accountsSheetPlat]) || [];
  const activeId = (appState.activeAccountId && appState.activeAccountId[accountsSheetPlat]) || 'default';

  const frag = document.createDocumentFragment();
  for (const acc of list) {
    const li = document.createElement('li');
    const isAct = acc.id === activeId;
    li.className = 'account-row' + (isAct ? ' active' : '');

    const mainBtn = document.createElement('button');
    mainBtn.type = 'button';
    mainBtn.className = 'account-row-main';

    const ava = document.createElement('div');
    ava.className = 'acct-ava';
    if (acc.avatar) {
      const img = document.createElement('img');
      img.src = acc.avatar;
      img.alt = '';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => {
        img.remove();
        ava.textContent = (acc.handle || acc.label || 'А').charAt(0).toUpperCase();
      });
      ava.appendChild(img);
    } else {
      ava.textContent = (acc.handle || acc.label || 'А').charAt(0).toUpperCase();
    }

    const meta = document.createElement('div');
    meta.className = 'acct-meta';
    const nameEl = document.createElement('span');
    nameEl.className = 'acct-name';
    nameEl.textContent = acc.label || 'Основной';
    const subEl = document.createElement('span');
    subEl.className = 'acct-sub';
    subEl.textContent = acc.handle ? '@' + acc.handle : (isAct ? 'Активный · ' + pName : pName);
    meta.appendChild(nameEl);
    meta.appendChild(subEl);

    mainBtn.appendChild(ava);
    mainBtn.appendChild(meta);
    if (isAct) {
      const dot = document.createElement('span');
      dot.className = 'acct-dot';
      dot.title = 'Активный аккаунт';
      mainBtn.appendChild(dot);
    }

    mainBtn.addEventListener('click', async () => {
      const plat = accountsSheetPlat;
      const res = await window.appApi.switchAccount({ platform: plat, accountId: acc.id });
      if (res && res.ok && res.state) {
        appState = { ...appState, ...res.state };
        closeAccountSheet();
        if (plat === 'tiktok') {
          dmContactsCache = [];
          dialogContactsCache = [];
        }
        await activatePlatformSlot(plat, acc.id, null);
        toast(pName + ': ' + (acc.handle ? '@' + acc.handle : acc.label));
      }
    });

    li.appendChild(mainBtn);

    if (acc.id !== 'default') {
      const actions = document.createElement('div');
      actions.className = 'acct-row-actions';
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'acct-mini-btn danger';
      delBtn.title = 'Удалить аккаунт и очистить сессию';
      delBtn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M5 7h14"></path>
          <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
          <path d="M7 7l1 12a1.5 1.5 0 0 0 1.5 1.5h5A1.5 1.5 0 0 0 16 19l1-12"></path>
        </svg>`;
      delBtn.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        const plat = accountsSheetPlat;
        const deadKey = slotKeyFor(plat, acc.id);
        const deadSlot = webviewPool.get(deadKey);
        if (deadSlot) {
          try { deadSlot.el.remove(); } catch {}
          webviewPool.delete(deadKey);
        }
        const res = await window.appApi.removeAccount({ platform: plat, accountId: acc.id });
        if (res && res.ok && res.state) {
          appState = { ...appState, ...res.state };
          renderAccountSheet();
          updateAccountButtonUI();
          if (plat === currentPlatform && activeSlotKey === deadKey) {
            await activatePlatformSlot(plat, 'default', null);
          }
          toast('Аккаунт удалён');
        }
      });
      actions.appendChild(delBtn);
      li.appendChild(actions);
    }

    frag.appendChild(li);
  }

  els.accountList.innerHTML = '';
  els.accountList.appendChild(frag);
}

/* ─── Управление окном, форматом 16:9 / 9:16 и масштабированием ──── */

function bindWindowControls() {
  els.minBtn.addEventListener('click', () => window.appApi.minimize());
  els.closeBtn.addEventListener('click', () => window.appApi.close());
  els.messagesBtn.addEventListener('click', onContextPanelButtonClick);
  els.aspectBtn.addEventListener('click', () => {
    const next = currentOrientation === 'landscape' ? 'portrait' : 'landscape';
    setOrientation(next, false);
  });
  els.pinBtn.addEventListener('click', togglePin);
  els.sizeBtn.addEventListener('click', cycleSize);
  els.moreBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleSettings();
  });

  document.addEventListener('pointerdown', (e) => {
    if (settingsOpen) {
      if (!els.settingsSheet.contains(e.target) && !els.moreBtn.contains(e.target)) {
        closeSettings();
      }
    }
    if (accountsOpen) {
      if (!els.accountSheet.contains(e.target) && !els.accountBtn.contains(e.target)) {
        closeAccountSheet();
      }
    }
    if (shareOpen) {
      if (!els.shareSheet.contains(e.target) && !els.hudShareBtn.contains(e.target)) {
        closeShareSheet();
      }
    }
  });
}

async function setOrientation(orientation, silent) {
  const res = await window.appApi.setOrientation(orientation);
  if (res) {
    currentOrientation = res.orientation === 'landscape' ? 'landscape' : 'portrait';
    appState.orientation = currentOrientation;
    if (res.presetId) appState.presetId = res.presetId;
    applyResponsiveClasses(res.width || appState.width, res.height || appState.height);
    updatePlatformChromeUI();
    updateSizePresetUI();
    if (!silent) {
      toast(currentOrientation === 'landscape' ? 'Формат 16:9' : 'Формат 9:16');
    }
  }
}

function bindResizeHandles() {
  const zones = document.querySelectorAll('.resize-zone');
  for (const zone of zones) {
    zone.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      activeResizeEdge = zone.dataset.resize;
      lastShiftKey = e.shiftKey;
      els.bezel.classList.add('resizing');
      zone.setPointerCapture(e.pointerId);
      window.appApi.startResize(activeResizeEdge);
    });

    zone.addEventListener('pointermove', (e) => {
      if (!activeResizeEdge) return;
      lastShiftKey = e.shiftKey;
      if (!resizeRaf) {
        resizeRaf = requestAnimationFrame(() => {
          resizeRaf = 0;
          if (activeResizeEdge) window.appApi.updateResize(lastShiftKey);
        });
      }
    });

    const finish = (e) => {
      if (!activeResizeEdge) return;
      activeResizeEdge = null;
      if (resizeRaf) {
        cancelAnimationFrame(resizeRaf);
        resizeRaf = 0;
      }
      els.bezel.classList.remove('resizing');
      try { zone.releasePointerCapture(e.pointerId); } catch {}
      window.appApi.endResize();
    };

    zone.addEventListener('pointerup', finish);
    zone.addEventListener('pointercancel', finish);
  }
}

function applyResponsiveClasses(width, height) {
  const w = Number(width) || 412;
  const h = Number(height) || 720;
  document.body.classList.toggle('compact-mode', w < 316);
  document.body.classList.toggle('landscape-mode', currentOrientation === 'landscape' || (w > h + 40 && h < 540));
}

function handleWindowBounds(info) {
  if (!info || !appState) return;
  appState.width = info.width;
  appState.height = info.height;
  appState.presetId = info.presetId;
  if (info.orientation) currentOrientation = info.orientation;
  applyResponsiveClasses(info.width, info.height);
  updatePlatformChromeUI();
  updateSizePresetUI();
}

async function togglePin() {
  if (!appState) return;
  appState.alwaysOnTop = !appState.alwaysOnTop;
  updatePinUI();
  await saveState({ alwaysOnTop: appState.alwaysOnTop });
  toast(appState.alwaysOnTop ? 'Поверх всех окон' : 'Закрепление снято');
}

async function cycleSize() {
  try {
    const result = await window.appApi.cycleSize();
    if (result) {
      appState.presetId = result.id;
      updateSizePresetUI();
      toast('Размер: ' + result.label);
    }
  } catch (error) {
    console.error(error);
  }
}

async function selectPreset(presetId) {
  try {
    const result = await window.appApi.setPresetSize(presetId);
    if (result) {
      appState.presetId = result.id;
      updateSizePresetUI();
      toast('Размер: ' + result.label);
    }
  } catch (error) {
    console.error(error);
  }
}

function toggleSettings() {
  if (settingsOpen) closeSettings();
  else openSettings();
}

function openSettings() {
  if (shareOpen) closeShareSheet();
  if (accountsOpen) closeAccountSheet();
  settingsOpen = true;
  els.settingsSheet.classList.remove('hidden');
  els.moreBtn.classList.add('active');
  els.moreBtn.setAttribute('aria-expanded', 'true');
  els.bezel.classList.add('chrome-open', 'settings-open');
}

function closeSettings() {
  settingsOpen = false;
  els.settingsSheet.classList.add('hidden');
  els.moreBtn.classList.remove('active');
  els.moreBtn.setAttribute('aria-expanded', 'false');
  els.bezel.classList.remove('settings-open');
  if (!shareOpen && !accountsOpen) els.bezel.classList.remove('chrome-open');
}

function handleExternalState(next) {
  if (!appState || !next) return;
  appState = { ...appState, ...next };
  updatePinUI();
  updateAccountButtonUI();
  updateExtensionsUI();
  if (accountsOpen) renderAccountSheet();
}

/* ─── Вкладки источника TikTok DM / Истории ──────────────────────── */

function bindSourceTabs() {
  els.tabFeedBtn.addEventListener('click', () => switchSourceTab('feed'));
  els.tabChatBtn.addEventListener('click', () => switchSourceTab('chat'));
  els.tabChatCloseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeChatTab();
  });
}

function initDmVideoViewOnce() {
  const wantPart = getActiveAccount('tiktok').partition || '';
  if (dmViewInitialized && dmViewPartition === wantPart) return;

  dmViewInitialized = true;
  dmViewPartition = wantPart;
  if (wantPart) els.dmVideoView.setAttribute('partition', wantPart);
  else els.dmVideoView.removeAttribute('partition');

  if (appState && appState.webviewPreloadUrl) {
    els.dmVideoView.setAttribute('preload', appState.webviewPreloadUrl);
  }
  if (appState && appState.userAgent) {
    try { els.dmVideoView.setAttribute('useragent', appState.userAgent); } catch {}
  }

  if (!els.dmVideoView.dataset.bound) {
    els.dmVideoView.dataset.bound = '1';
    els.dmVideoView.addEventListener('dom-ready', onDmVideoDomReady);
    els.dmVideoView.addEventListener('ipc-message', (ev) => {
      if (isUsingDmTab()) onWebviewIpcMessage(ev, null);
    });
  }
}

async function onDmVideoDomReady() {
  const token = ++dmReadyToken;
  dmViewReady = false;
  dmViewCleanupKey = null;

  const url = (() => {
    try { return els.dmVideoView.getURL(); } catch { return ''; }
  })();
  if (!url || url === 'about:blank') return;

  await delay(100);
  if (token !== dmReadyToken) return;

  if (!appState.menuOpen && TT_INJECT.css) {
    try { dmViewCleanupKey = await els.dmVideoView.insertCSS(TT_INJECT.css); } catch {}
  }
  if (token !== dmReadyToken) return;

  try {
    await els.dmVideoView.executeJavaScript(TT_INJECT.controller, true);
  } catch {}
  if (token !== dmReadyToken) return;

  dmViewReady = true;
  if (pendingFriendsSpaNav) {
    pendingFriendsSpaNav = false;
    setTimeout(() => {
      evalOnView(els.dmVideoView, 'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.openFriendsSpa() : false');
    }, 350);
  }
  if (isUsingDmTab()) {
    await pushSettingsToPage();
    setZoomOnView(els.dmVideoView, appState.zoom);
    hideLoadingSoon(200);
    if (commentsOpen) ensureCommentsOpen(false);
  }
}

async function handleOpenFriendStory(payload) {
  if (currentPlatform !== 'tiktok') {
    await switchPlatform('tiktok');
  }
  if (!payload || payload.isFriendsFeed) {
    pendingFriendsSpaNav = true;
    await handleOpenDmVideo({
      url: 'https://www.tiktok.com/foryou?lang=ru',
      chatName: 'Истории друзей',
      rawTabLabel: true,
      allowScroll: true
    });
    return;
  }
  pendingFriendsSpaNav = false;
  await handleOpenDmVideo({
    url: payload.url,
    chatName: payload.friendName ? 'История: ' + payload.friendName : 'История друга',
    rawTabLabel: true,
    allowScroll: false
  });
}

async function handleOpenDmVideo(payload) {
  if (!payload || !payload.url) return;
  closeShareSheet();
  closeSettings();
  closeAccountSheet();

  // Если прислали ссылку на Instagram Reels из Direct — открываем прямо в Instagram-плеере!
  if (payload.platform === 'instagram' || /instagram\.com/i.test(payload.url)) {
    await switchPlatform('instagram', { url: payload.url });
    toast('Открыто из Instagram Direct');
    return;
  }

  if (currentPlatform !== 'tiktok') {
    await switchPlatform('tiktok');
  }

  initDmVideoViewOnce();
  chatTabName = payload.rawTabLabel
    ? payload.chatName || 'История'
    : payload.chatName
      ? 'Чат: ' + payload.chatName
      : 'Чат';
  chatTabOpen = true;
  dmViewMode = payload.allowScroll ? 'friends' : 'chat';
  els.tabChatBtn.textContent = chatTabName;
  els.sourceTabs.classList.remove('hidden');

  const slot = currentSlot();
  if (slot && slot.ready) {
    try { slot.el.setAudioMuted(true); } catch {}
    evalOnView(slot.el, 'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.setPaused(true) : false');
  }

  activeTab = payload.allowScroll ? 'friends' : 'chat';
  syncTabButtonsUI();
  if (slot) slot.el.classList.add('bg-inactive');
  els.dmVideoView.classList.remove('hidden');
  try { els.dmVideoView.setAudioMuted(Boolean(appState.muted)); } catch {}
  dmViewReady = false;
  showLoading(chatTabName, payload.rawTabLabel ? 'Открываю истории друзей' : 'Открываю ролик из сообщения');

  try {
    const p = els.dmVideoView.loadURL(payload.url);
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch {
    els.dmVideoView.src = payload.url;
  }
}

async function switchSourceTab(nextTab) {
  const normalizedNext = nextTab === 'chat' && dmViewMode === 'friends' ? 'friends' : nextTab;
  if (normalizedNext === activeTab) return;
  if (normalizedNext !== 'feed' && !chatTabOpen) return;

  const slot = currentSlot();
  if (activeTab === 'feed' && slot && slot.ready) {
    try { slot.el.setAudioMuted(true); } catch {}
    await evalOnView(slot.el, 'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.setPaused(true) : false');
  } else if (activeTab !== 'feed' && dmViewReady) {
    try { els.dmVideoView.setAudioMuted(true); } catch {}
    await evalOnView(els.dmVideoView, 'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.setPaused(true) : false');
  }

  activeTab = normalizedNext;
  syncTabButtonsUI();
  if (slot) slot.el.classList.toggle('bg-inactive', activeTab !== 'feed');
  els.dmVideoView.classList.toggle('hidden', activeTab === 'feed');

  if (activeReady()) {
    try { activeView().setAudioMuted(Boolean(appState.muted)); } catch {}
    await evalOnView(activeView(), 'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.setPaused(false) : false');
    const hud = await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.status() : null');
    if (hud && hud.ok) applyHudUpdate(hud);
    if (commentsOpen) ensureCommentsOpen(false);
  }
}

async function closeChatTab() {
  chatTabOpen = false;
  els.sourceTabs.classList.add('hidden');
  if (dmViewReady) {
    await evalOnView(els.dmVideoView, 'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.setPaused(true) : false');
  }
  dmViewReady = false;
  dmViewMode = 'none';
  try { els.dmVideoView.loadURL('about:blank'); } catch { els.dmVideoView.src = 'about:blank'; }
  els.dmVideoView.classList.add('hidden');
  const slot = currentSlot();
  if (slot) slot.el.classList.remove('bg-inactive');
  activeTab = 'feed';
  syncTabButtonsUI();

  if (slot && slot.ready) {
    try { slot.el.setAudioMuted(Boolean(appState.muted)); } catch {}
    await evalOnView(slot.el, 'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.setPaused(false) : false');
    const hud = await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.status() : null');
    if (hud && hud.ok) applyHudUpdate(hud);
    if (commentsOpen) ensureCommentsOpen(false);
  }
}

function syncTabButtonsUI() {
  const isFeed = activeTab === 'feed';
  els.tabFeedBtn.classList.toggle('active', isFeed);
  els.tabFeedBtn.setAttribute('aria-selected', String(isFeed));
  els.tabChatWrap.classList.toggle('active', !isFeed);
  els.tabChatWrap.setAttribute('aria-selected', String(!isFeed));
}

/* ─── IPC сообщения от гостевого <webview> ───────────────────────── */

function onWebviewIpcMessage(event, slot) {
  if (event.channel !== 'ttf:event') return;
  const msg = event.args && event.args[0];
  if (!msg || typeof msg !== 'object') return;

  if (msg.type === 'hud' && msg.data) {
    lastIpcHudAt = Date.now();
    if (slot) slot.lastHud = msg.data;
    applyHudUpdate(msg.data);
  } else if (msg.type === 'comments' && msg.data) {
    if (lastHudVideoId && msg.data.videoId && msg.data.videoId !== lastHudVideoId) {
      return;
    }
    if (!commentsOpening || (msg.data.comments && msg.data.comments.length > 0)) {
      window.appApi.pushCommentsData({ platform: currentPlatform, ...msg.data });
    }
  } else if (msg.type === 'yt-related' && msg.data) {
    if (window.appApi.pushYtRelated) {
      window.appApi.pushYtRelated(msg.data);
    }
  } else if (msg.type === 'auto-next') {
    if (activeTab === 'feed' || activeTab === 'friends') navigate(1);
  } else if (msg.type === 'live-skip') {
    if (
      currentPlatform === 'tiktok' &&
      (activeTab === 'feed' || activeTab === 'friends') &&
      appState &&
      appState.skipLives !== false &&
      !appState.menuOpen
    ) {
      const dir = msg.data && msg.data.direction === -1 ? -1 : lastNavDirection || 1;
      skipLiveCard(dir);
    }
  } else if (msg.type === 'live-blocked') {
    if (currentPlatform === 'tiktok') handleLiveBlocked(msg.data || {});
  } else if (msg.type === 'contacts' && Array.isArray(msg.data)) {
    dialogContactsCache = msg.data;
    if (window.appApi.updateDialogContactsCache) {
      window.appApi.updateDialogContactsCache(dialogContactsCache);
    }
    if (shareOpen) renderShareContacts();
  }
}

function startSyncPoll() {
  clearInterval(syncPollTimer);
  syncPollTimer = setInterval(async () => {
    if (!activeReady()) return;

    if (Date.now() - lastIpcHudAt > 1600) {
      const ref = ctrlRef(currentPlatform);
      const hud = await pageEval(ref + ' ? ' + ref + '.status() : null');
      if (hud && hud.ok) {
        const slot = currentSlot();
        if (slot && !isUsingDmTab()) slot.lastHud = hud;
        applyHudUpdate(hud);
      }
    }

    if (currentPlatform === 'tiktok' && commentsOpen && !actionBusy && !commentsOpening) {
      const sidebarOpen = await pageEval(
        'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.isCommentsSidebarOpen() : false'
      );
      if (!sidebarOpen) {
        ensureCommentsOpen(false);
      }
    }
  }, 1500);
}

async function evalOnView(viewEl, expression) {
  if (!viewEl) return null;
  try {
    return await viewEl.executeJavaScript(expression, true);
  } catch {
    return null;
  }
}

async function pageEval(expression) {
  if (!activeReady()) return null;
  return evalOnView(activeView(), expression);
}

async function trustedClickTarget(kind, arg) {
  if (!activeReady() || currentPlatform !== 'tiktok') return null;
  const prep = await pageEval(
    'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.prepareClickTarget(' +
      JSON.stringify(kind) + ',' + JSON.stringify(arg || null) + ') : null'
  );
  if (!prep || !prep.ok || prep.alreadyOpen) return prep;

  try {
    const wcId = activeGuestId();
    if (prep.hitOk) {
      await window.appApi.trustedClick(prep.x, prep.y, wcId);
    } else {
      await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.directClickPinned() : false');
    }
    await delay(90);
  } finally {
    await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.releaseClickTarget() : null');
  }
  return prep;
}

async function pushSettingsToPage() {
  if (!appState || !activeReady()) return null;
  const config = JSON.stringify({
    auto: activeTab === 'feed' ? appState.auto : false,
    mode: appState.autoMode,
    seconds: appState.autoSeconds,
    muted: appState.muted,
    volume: typeof appState.volume === 'number' ? appState.volume : 1,
    playbackRate: appState.playbackRate || 1,
    skipLives: appState.skipLives !== false,
    menuOpen: Boolean(appState.menuOpen)
  });

  const ref = ctrlRef(currentPlatform);
  const result = await pageEval(ref + ' ? ' + ref + '.configure(' + config + ') : null');
  if (result && result.ok) applyHudUpdate(result);
  return result;
}

async function applyCleanupCss() {
  const slot = currentSlot();
  if (slot && slot.ready && !slot.cleanupKey) {
    const css = PLATFORM_META[slot.platform].inject.css;
    if (css) {
      try { slot.cleanupKey = await slot.el.insertCSS(css); } catch { slot.cleanupKey = null; }
    }
  }
  if (currentPlatform === 'tiktok' && dmViewReady && !dmViewCleanupKey && TT_INJECT.css) {
    try { dmViewCleanupKey = await els.dmVideoView.insertCSS(TT_INJECT.css); } catch { dmViewCleanupKey = null; }
  }
}

async function removeCleanupCss() {
  const slot = currentSlot();
  if (slot && slot.cleanupKey) {
    const key = slot.cleanupKey;
    slot.cleanupKey = null;
    try { await slot.el.removeInsertedCSS(key); } catch {}
  }
  if (dmViewCleanupKey) {
    const key = dmViewCleanupKey;
    dmViewCleanupKey = null;
    try { await els.dmVideoView.removeInsertedCSS(key); } catch {}
  }
}

function setZoomOnView(viewEl, value) {
  const zoom = Number(value);
  if (!Number.isFinite(zoom) || zoom <= 0 || !viewEl) return;
  try { viewEl.setZoomFactor(zoom); } catch {}
}

function setZoom(value) {
  for (const slot of webviewPool.values()) {
    if (slot.ready) setZoomOnView(slot.el, value);
  }
  if (dmViewReady) setZoomOnView(els.dmVideoView, value);
}

/* ─── Синхронизация единого HUD ──────────────────────────────────── */

function resetHudForPlatform(platform) {
  const pName = (PLATFORM_META[platform] && PLATFORM_META[platform].name) || 'Social Float';
  currentHud = null;
  lastHudVideoId = '';
  els.hudHandle.textContent = pName;
  els.hudAvatar.classList.add('hidden');
  els.hudAvatar.removeAttribute('src');
  delete els.hudAvatar.dataset.src;
  els.hudAvatarFallback.textContent = pName.charAt(0).toUpperCase();
  els.hudAvatarFallback.classList.remove('hidden');
  els.hudDesc.textContent = '';
  els.hudMusicRow.classList.add('hidden');
  els.hudLikeBtn.classList.remove('liked');
  els.hudLikeCount.textContent = '0';
  els.hudLikedBadge.classList.add('hidden');
  els.hudCommentCount.textContent = '0';
  els.hudRepostBtn.classList.remove('reposted');
  els.hudRepostBadge.classList.add('hidden');
  els.scrubberFill.style.transform = 'scaleX(0)';
  if (els.timeDisplay) els.timeDisplay.classList.add('hidden');
}

function applyHudUpdate(hud) {
  if (!hud || typeof hud !== 'object') return;
  if (hud.platform && hud.platform !== currentPlatform) return;

  if (hud.videoId && !els.loading.classList.contains('hidden')) {
    hideLoadingSoon(120);
  }

  const prevVideoId = lastHudVideoId;
  currentHud = hud;

  // Авто-обновление реального @username и аватарки в мультиаккаунте
  if (hud.accountHandle || hud.accountAvatar) {
    const acc = getActiveAccount(currentPlatform);
    if (
      (hud.accountHandle && acc.handle !== hud.accountHandle) ||
      (hud.accountAvatar && acc.avatar !== hud.accountAvatar)
    ) {
      window.appApi.updateAccountMeta({
        platform: currentPlatform,
        accountId: acc.id,
        handle: hud.accountHandle || acc.handle,
        avatar: hud.accountAvatar || acc.avatar
      });
    }
  }

  // YouTube: сохраняем последний /watch URL, уведомляем окно рекомендаций и авто-подстраиваем 16:9
  if (currentPlatform === 'youtube') {
    if (hud.contentType === 'watch' && hud.videoUrl && /\/watch\?/.test(hud.videoUrl)) {
      lastYtWatchUrl = hud.videoUrl;
    }
    if (window.appApi.pushYtNowPlaying && hud.videoId) {
      window.appApi.pushYtNowPlaying({
        videoId: hud.videoId,
        title: hud.desc || '',
        channel: hud.authorName || '',
        isShort: Boolean(hud.isShort)
      });
    }
    if (appState && appState.autoLandscapeYoutube !== false && !hud.interactiveModal) {
      if (hud.isLandscape && currentOrientation !== 'landscape') {
        setOrientation('landscape', true);
      } else if (hud.isShort && currentOrientation !== 'portrait') {
        setOrientation('portrait', true);
      }
    }
  }

  if (hud.videoId && hud.videoId !== prevVideoId) {
    lastHudVideoId = hud.videoId;
    commentsSyncToken++;
    clearTimeout(commentsSwitchTimer);
    if (commentsOpen && prevVideoId) {
      window.appApi.pushCommentsData({
        platform: currentPlatform,
        videoId: hud.videoId,
        videoUrl: hud.videoUrl || '',
        authorHandle: hud.authorHandle || '',
        authorName: hud.authorName || PLATFORM_META[currentPlatform].name,
        desc: hud.desc || '',
        totalText: hud.commentsText || '0',
        loading: true,
        hasMore: false,
        comments: []
      });
      const expectedVideoId = hud.videoId;
      commentsSwitchTimer = setTimeout(() => {
        commentsSwitchTimer = null;
        if (commentsOpen && lastHudVideoId === expectedVideoId) {
          ensureCommentsOpen(false);
        }
      }, 340);
    }
  }

  updatePlayUI(Boolean(hud.playing));

  const fallbackName = PLATFORM_META[currentPlatform].name;
  const handle = hud.authorHandle
    ? '@' + String(hud.authorHandle).replace(/^@/, '')
    : hud.authorName || fallbackName;
  els.hudHandle.textContent = handle;
  const initial = (hud.authorName || hud.authorHandle || fallbackName).trim().charAt(0).toUpperCase();
  els.hudAvatarFallback.textContent = initial || 'S';

  if (hud.avatar && els.hudAvatar.dataset.src !== hud.avatar) {
    els.hudAvatar.dataset.src = hud.avatar;
    els.hudAvatar.src = hud.avatar;
    els.hudAvatar.classList.remove('hidden');
    els.hudAvatarFallback.classList.add('hidden');
  } else if (!hud.avatar) {
    els.hudAvatar.classList.add('hidden');
    els.hudAvatarFallback.classList.remove('hidden');
  }

  if (els.hudDesc.textContent !== (hud.desc || '')) {
    els.hudDesc.textContent = hud.desc || '';
    els.hudDesc.classList.remove('expanded');
  }

  if (hud.music) {
    els.hudMusic.textContent = hud.music;
    els.hudMusicRow.classList.remove('hidden');
  } else {
    els.hudMusicRow.classList.add('hidden');
  }

  const isLiked = Boolean(hud.liked);
  els.hudLikeBtn.classList.toggle('liked', isLiked);
  els.hudLikeBtn.setAttribute('aria-pressed', String(isLiked));
  els.hudLikeCount.textContent = hud.likesText || '0';
  els.hudLikedBadge.classList.toggle('hidden', !isLiked);

  els.hudCommentCount.textContent = hud.commentsText || '0';

  const isSecondaryActive = Boolean(hud.reposted || hud.saved || hud.subscribed);
  els.hudRepostBtn.classList.toggle('reposted', isSecondaryActive);
  els.hudRepostBtn.setAttribute('aria-pressed', String(isSecondaryActive));
  els.hudRepostBadge.classList.toggle('hidden', !isSecondaryActive);

  if (currentPlatform === 'tiktok') {
    els.hudRepostBtn.title = isSecondaryActive ? 'Нажми, чтобы убрать репост' : 'Сделать репост';
    els.hudRepostLabel.textContent = isSecondaryActive ? 'В репостах' : 'Репост';
  } else if (currentPlatform === 'instagram') {
    els.hudRepostBtn.title = isSecondaryActive ? 'Убрать из сохранённого' : 'Сохранить Reels';
    els.hudRepostLabel.textContent = isSecondaryActive ? 'Сохранено' : 'Сохранить';
    els.hudRepostIcon.innerHTML = isSecondaryActive ? ICONS.bookmarkFilled : ICONS.bookmark;
  } else {
    els.hudRepostBtn.title = isSecondaryActive ? 'Вы подписаны на канал' : 'Подписаться на канал';
    els.hudRepostLabel.textContent = isSecondaryActive ? 'Подписка' : 'Подписаться';
    els.hudRepostIcon.innerHTML = isSecondaryActive ? ICONS.check : ICONS.bell;
  }

  if (currentPlatform === 'tiktok' && typeof hud.unreadMessages === 'number' && hud.unreadMessages > 0) {
    updateUnreadMessagesUI(hud.unreadMessages);
  }

  const ratio =
    hud.duration > 0 ? Math.min(1, Math.max(0, hud.currentTime / hud.duration)) : 0;
  els.scrubberFill.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
  els.scrubber.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));

  if (els.timeDisplay && currentPlatform === 'youtube') {
    if (hud.duration > 0) {
      els.timeDisplay.textContent = formatDuration(hud.currentTime) + ' / ' + formatDuration(hud.duration);
      els.timeDisplay.classList.remove('hidden');
    } else {
      els.timeDisplay.classList.add('hidden');
    }
  }

  if (activeReady()) updateIdlePill();

  if (
    activeReady() &&
    appState &&
    !appState.onboardingSeen &&
    !onboardingPromptedThisSession &&
    !loginMode &&
    !appState.menuOpen &&
    currentPlatform === 'tiktok' &&
    hud.loggedIn === false
  ) {
    onboardingPromptedThisSession = true;
    showLoginWelcome();
  }

  if (loginMode && hud.loggedIn === true) {
    finishLogin(true);
  }

  const nextModal = Boolean(hud.interactiveModal);
  if (nextModal !== interactiveModal) {
    interactiveModal = nextModal;
    syncPassthroughMode();
  }
}

els.hudAvatar.addEventListener('error', () => {
  els.hudAvatar.classList.add('hidden');
  els.hudAvatarFallback.classList.remove('hidden');
});

function syncPassthroughMode() {
  const pass = Boolean((appState && appState.menuOpen) || loginMode || interactiveModal);
  els.gestureLayer.classList.toggle('passthrough', pass);
  els.bezel.classList.toggle('hud-hidden', pass);
  els.bezel.classList.toggle('force-top', Boolean((appState && appState.menuOpen) || loginMode || interactiveModal));

  const pName = PLATFORM_META[currentPlatform].name;
  if (loginMode) {
    els.modeBannerText.textContent =
      currentPlatform === 'tiktok' ? 'Отсканируй QR-код в TikTok' : 'Вход в ' + pName;
    els.modeDoneBtn.classList.remove('hidden');
    els.modeBanner.classList.remove('hidden');
  } else if (appState && appState.menuOpen) {
    els.modeBannerText.textContent = 'Интерфейс ' + pName;
    els.modeDoneBtn.classList.remove('hidden');
    els.modeBanner.classList.remove('hidden');
  } else if (interactiveModal) {
    els.modeBannerText.textContent = 'Вход / проверка ' + pName;
    els.modeDoneBtn.classList.add('hidden');
    els.modeBanner.classList.remove('hidden');
  } else {
    els.modeBanner.classList.add('hidden');
  }
}

function showLoginWelcome() {
  const pName = PLATFORM_META[currentPlatform].name;
  els.qrWelcomeTitle.textContent = currentPlatform === 'tiktok' ? 'Войди в TikTok по QR-коду' : 'Войди в ' + pName;
  els.welcomeQrBtn.textContent = currentPlatform === 'tiktok' ? 'Войти по QR-коду' : 'Войти в ' + pName;
  els.qrWelcome.classList.remove('hidden');
  els.bezel.classList.add('chrome-open', 'settings-open');
}

function hideLoginWelcome() {
  els.qrWelcome.classList.add('hidden');
  if (!settingsOpen && !shareOpen && !accountsOpen) {
    els.bezel.classList.remove('chrome-open', 'settings-open');
  }
}

async function startLogin() {
  closeSettings();
  closeShareSheet();
  closeAccountSheet();
  hideLoginWelcome();
  if (appState && !appState.onboardingSeen) {
    appState.onboardingSeen = true;
    await saveState({ onboardingSeen: true });
  }

  if (currentPlatform === 'youtube' || currentPlatform === 'instagram') {
    const pName = PLATFORM_META[currentPlatform].name;
    toast('Открываю окно входа в ' + pName);
    await window.appApi.openAuthLogin(currentPlatform);
    return;
  }

  loginMode = true;
  syncPassthroughMode();

  toast('Открываю вход по QR-коду');

  if (activeReady()) {
    await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.openQrLogin() : null');
  }
}

async function finishLogin(loggedInNow) {
  loginMode = false;
  if (appState && appState.menuOpen) {
    appState.menuOpen = false;
    updateMenuUI();
    await saveState({ menuOpen: false });
  }
  await applyCleanupCss();
  await pushSettingsToPage();
  syncPassthroughMode();

  const pName = PLATFORM_META[currentPlatform].name;
  if (loggedInNow) {
    if (currentPlatform === 'tiktok') window.appApi.warmDmEngine().catch(() => {});
    if (currentPlatform === 'youtube') window.appApi.warmYtRecs().catch(() => {});
    toast('Вход в ' + pName + ' выполнен');
  } else {
    toast('Возвращён iOS-интерфейс');
  }
}

/* ─── Контекстная боковая панель (ЛС / Direct / Рекомендации YouTube) ─ */

async function onContextPanelButtonClick() {
  if (currentPlatform === 'youtube') {
    await toggleYtRecsWindow();
  } else {
    await toggleMessagesWindow(currentPlatform);
  }
}

async function toggleYtRecsWindow() {
  const res = await window.appApi.toggleYtRecs();
  ytRecsOpen = Boolean(res && res.open);
  updatePlatformChromeUI();
}

async function openYtRecsWindow() {
  const res = await window.appApi.openYtRecs();
  ytRecsOpen = Boolean(res && res.open);
  updatePlatformChromeUI();
}

function handleYtRecsWindowState(info) {
  if (!info) return;
  ytRecsOpen = Boolean(info.open);
  updatePlatformChromeUI();
}

async function handlePlayYouTubeFromRecs(item) {
  if (!item || !item.url) return;
  const isShort = Boolean(item.isShort || /\/shorts\//.test(item.url));
  if (!isShort) lastYtWatchUrl = item.url;
  appState.youtubeSection = isShort ? 'shorts' : 'watch';
  await saveState({ activePlatform: 'youtube', youtubeSection: appState.youtubeSection });
  await activatePlatformSlot('youtube', getActiveAccount('youtube').id, item.url);
  if (appState.autoLandscapeYoutube !== false) {
    setOrientation(isShort ? 'portrait' : 'landscape', true);
  }
}

async function toggleMessagesWindow(platform) {
  const plat = platform === 'instagram' ? 'instagram' : 'tiktok';
  const res = await window.appApi.toggleMessages(plat);
  messagesOpen = Boolean(res && res.open);
  updatePlatformChromeUI();
}

function handleMessagesWindowState(info) {
  if (!info) return;
  messagesOpen = Boolean(info.open);
  updatePlatformChromeUI();
}

function updateUnreadMessagesUI(count) {
  const hasUnread = currentPlatform === 'tiktok' && Number(count) > 0;
  els.messagesUnreadDot.classList.toggle('hidden', !hasUnread);
}

function handleIncomingDmContacts(contacts) {
  if (!Array.isArray(contacts)) return;
  dmContactsCache = contacts;
  if (shareOpen) renderShareContacts();
}

/* ─── Отправка / Копирование ссылки ──────────────────────────────── */

function bindShareSheet() {
  els.hudShareBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (currentPlatform !== 'tiktok') {
      const ref = ctrlRef(currentPlatform);
      const url =
        (await pageEval(ref + ' ? ' + ref + '.getCurrentVideoUrl() : ""')) ||
        (currentHud && currentHud.videoUrl) ||
        platformUrl(currentPlatform);
      await window.appApi.copyText(url);
      toast('Ссылка скопирована');
      return;
    }
    openShareSheet();
  });

  els.shareCloseBtn.addEventListener('click', closeShareSheet);
  els.shareQrBtn.addEventListener('click', startLogin);
  els.shareSearchInput.addEventListener('input', () => renderShareContacts());
  els.shareSendBtn.addEventListener('click', submitShareToContacts);

  els.shareCopyLinkBtn.addEventListener('click', async () => {
    const url =
      (await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.getCurrentVideoUrl() : ""')) ||
      (currentHud && currentHud.videoUrl) ||
      PLATFORM_META.tiktok.defaultUrl;
    await window.appApi.copyText(url);
    toast('Ссылка скопирована');
    closeShareSheet();
  });

  els.shareOpenMessagesBtn.addEventListener('click', async () => {
    closeShareSheet();
    await window.appApi.openMessages('tiktok');
    messagesOpen = true;
    updatePlatformChromeUI();
  });
}

function getMergedContacts() {
  const out = [];
  const seen = new Set();
  const pushContact = (c, isRecent) => {
    if (!c || typeof c !== 'object') return;
    const handle = String(c.handle || '').replace(/^@/, '').trim();
    const name = String(c.name || handle || '').trim();
    const id = String(c.id || handle || name).trim().toLowerCase();
    if (!id || !name || seen.has(id)) return;
    seen.add(id);
    out.push({ id, name, handle, avatar: c.avatar || '', recent: Boolean(isRecent) });
  };
  const savedRecents = (appState && Array.isArray(appState.recentContacts)) ? appState.recentContacts : [];
  for (const c of savedRecents) pushContact(c, true);
  dialogContactsCache.forEach((c, idx) => pushContact(c, idx < 6));
  for (const c of dmContactsCache) pushContact(c, true);
  return out;
}

function renderShareContacts() {
  const query = els.shareSearchInput.value.trim().toLowerCase();
  const all = getMergedContacts();
  const filtered = query
    ? all.filter((c) => c.name.toLowerCase().includes(query) || c.handle.toLowerCase().includes(query))
    : all;

  const isLoggedOut = currentHud && currentHud.loggedIn === false && all.length === 0;
  els.shareLoginBox.classList.toggle('hidden', !isLoggedOut);
  els.shareEmptyBox.classList.toggle(
    'hidden',
    isLoggedOut || filtered.length > 0 || !els.shareSkeleton.classList.contains('hidden')
  );

  const frag = document.createDocumentFragment();
  for (const contact of filtered) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    const isSelected = shareSelectedIds.has(contact.id);
    btn.className = 'share-contact-row' + (isSelected ? ' selected' : '');
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', String(isSelected));

    const ava = document.createElement('div');
    ava.className = 'share-ava';
    if (contact.avatar) {
      const img = document.createElement('img');
      img.src = contact.avatar;
      img.alt = '';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => {
        img.remove();
        ava.textContent = contact.name.charAt(0).toUpperCase() || 'U';
      });
      ava.appendChild(img);
    } else {
      ava.textContent = contact.name.charAt(0).toUpperCase() || 'U';
    }

    const meta = document.createElement('div');
    meta.className = 'share-contact-meta';
    const nameEl = document.createElement('span');
    nameEl.className = 'share-contact-name';
    nameEl.textContent = contact.name;
    const subEl = document.createElement('span');
    subEl.className = 'share-contact-sub';
    const parts = [];
    if (contact.handle) parts.push('@' + contact.handle);
    if (contact.recent) parts.push('Недавно');
    subEl.textContent = parts.join(' · ') || 'Контакт TikTok';
    meta.appendChild(nameEl);
    meta.appendChild(subEl);

    const check = document.createElement('span');
    check.className = 'share-check';
    check.innerHTML = ICONS.check;

    btn.appendChild(ava);
    btn.appendChild(meta);
    btn.appendChild(check);

    btn.addEventListener('click', () => {
      if (shareSelectedIds.has(contact.id)) shareSelectedIds.delete(contact.id);
      else shareSelectedIds.add(contact.id);
      renderShareContacts();
      updateShareSendButton();
    });

    li.appendChild(btn);
    frag.appendChild(li);
  }

  els.shareContactsList.innerHTML = '';
  els.shareContactsList.appendChild(frag);
  updateShareSendButton();
}

function updateShareSendButton() {
  const count = shareSelectedIds.size;
  els.shareSendBtn.disabled = count === 0 || shareSending;
  els.shareSendBtn.textContent = shareSending
    ? 'Отправка…'
    : count > 1
      ? 'Отправить (' + count + ')'
      : 'Отправить';
}

async function openShareSheet() {
  if (!activeReady()) {
    toast('Лента ещё загружается');
    return;
  }
  closeSettings();
  closeAccountSheet();
  shareOpen = true;
  shareSelectedIds.clear();
  els.shareSearchInput.value = '';
  els.shareNoteInput.value = '';
  els.shareSheet.classList.remove('hidden');
  els.bezel.classList.add('chrome-open', 'share-open');

  window.appApi.warmDmEngine().catch(() => {});

  const initialContacts = getMergedContacts();
  els.shareSkeleton.classList.toggle('hidden', initialContacts.length > 0);
  renderShareContacts();

  if (!actionBusy) {
    actionBusy = true;
    try {
      const sharePrep = await trustedClickTarget('share');
      if (sharePrep && sharePrep.ok) {
        for (let i = 0; i < 10; i++) {
          await delay(180);
          if (!shareOpen) break;
          const scraped = await pageEval(
            'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.scrapeShareDialogContacts() : null'
          );
          if (scraped) {
            if (scraped.loginRequired) {
              els.shareSkeleton.classList.add('hidden');
              els.shareLoginBox.classList.remove('hidden');
              els.shareEmptyBox.classList.add('hidden');
              break;
            }
            if (scraped.contacts && scraped.contacts.length > 0) {
              dialogContactsCache = scraped.contacts;
              if (window.appApi.updateDialogContactsCache) {
                window.appApi.updateDialogContactsCache(dialogContactsCache);
              }
              els.shareSkeleton.classList.add('hidden');
              renderShareContacts();
              break;
            }
          }
        }
      }
    } finally {
      actionBusy = false;
      els.shareSkeleton.classList.add('hidden');
      if (shareOpen) renderShareContacts();
    }
  }
}

async function handleStealthRefreshContacts() {
  if (currentPlatform !== 'tiktok' || !activeReady() || actionBusy || shareOpen) {
    if (dialogContactsCache.length > 0 && window.appApi.updateDialogContactsCache) {
      window.appApi.updateDialogContactsCache(dialogContactsCache);
    }
    return;
  }
  actionBusy = true;
  try {
    const sharePrep = await trustedClickTarget('share');
    if (sharePrep && sharePrep.ok) {
      for (let i = 0; i < 9; i++) {
        await delay(160);
        const scraped = await pageEval(
          'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.scrapeShareDialogContacts() : null'
        );
        if (scraped && scraped.contacts && scraped.contacts.length > 0) {
          dialogContactsCache = scraped.contacts;
          if (window.appApi.updateDialogContactsCache) {
            window.appApi.updateDialogContactsCache(dialogContactsCache);
          }
          break;
        }
      }
    }
  } finally {
    await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.cancelStealthShare() : null');
    actionBusy = false;
  }
}

async function handleStealthSendComment(payload) {
  if (!payload || !payload.reqId) return;
  const finish = (result) => {
    if (window.appApi.sendStealthSendResult) {
      window.appApi.sendStealthSendResult({ reqId: payload.reqId, result });
    }
  };
  if (currentPlatform !== 'tiktok' || !activeReady()) {
    finish({ ok: false });
    return;
  }
  for (let w = 0; w < 20 && actionBusy; w++) await delay(120);
  if (actionBusy) {
    finish({ ok: false });
    return;
  }
  actionBusy = true;
  try {
    let foundDialog = false;
    const preScraped = await pageEval(
      'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.scrapeShareDialogContacts() : null'
    );
    if (preScraped && preScraped.dialogOpen && preScraped.contacts && preScraped.contacts.length > 0) {
      foundDialog = true;
    } else {
      const sharePrep = await trustedClickTarget('share');
      if (!sharePrep || !sharePrep.ok) {
        finish({ ok: false });
        return;
      }
      for (let i = 0; i < 12; i++) {
        await delay(160);
        const scraped = await pageEval(
          'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.scrapeShareDialogContacts() : null'
        );
        if (scraped) {
          if (scraped.loginRequired) {
            finish({ ok: false, loginRequired: true });
            return;
          }
          if (scraped.contacts && scraped.contacts.length > 0) {
            dialogContactsCache = scraped.contacts;
            if (window.appApi.updateDialogContactsCache) {
              window.appApi.updateDialogContactsCache(dialogContactsCache);
            }
            foundDialog = true;
            break;
          }
        }
      }
    }
    if (!foundDialog) {
      finish({ ok: false });
      return;
    }
    const res = await pageEval(
      'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.sendVideoToContactsInDialog(' +
        JSON.stringify(payload.contacts || []) + ',' + JSON.stringify(payload.note || '') + ') : null'
    );
    finish(res || { ok: false });
  } finally {
    await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.cancelStealthShare() : null');
    actionBusy = false;
  }
}

async function closeShareSheet() {
  if (!shareOpen) return;
  shareOpen = false;
  shareSelectedIds.clear();
  els.shareSheet.classList.add('hidden');
  els.bezel.classList.remove('share-open');
  if (!settingsOpen && !accountsOpen) els.bezel.classList.remove('chrome-open');
  if (currentPlatform === 'tiktok' && activeReady()) {
    await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.cancelStealthShare() : null');
  }
}

async function submitShareToContacts() {
  if (shareSending || shareSelectedIds.size === 0 || !activeReady()) return;
  const all = getMergedContacts();
  const chosen = all.filter((c) => shareSelectedIds.has(c.id));
  if (!chosen.length) return;

  shareSending = true;
  updateShareSendButton();

  try {
    const note = els.shareNoteInput.value.trim();
    let res = await pageEval(
      'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.sendVideoToContactsInDialog(' +
        JSON.stringify(chosen) + ',' + JSON.stringify(note) + ') : null'
    );

    if (res && res.loginRequired) {
      els.shareLoginBox.classList.remove('hidden');
      toast('Войди в TikTok по QR-коду');
      return;
    }

    if (!res || !res.ok) {
      const videoUrl =
        (await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.getCurrentVideoUrl() : ""')) ||
        (currentHud && currentHud.videoUrl) ||
        '';
      if (videoUrl) {
        res = await window.appApi.sendVideoViaDm({ contacts: chosen, videoUrl, note });
      }
    }

    if (res && res.ok) {
      const updatedRecents = await window.appApi.recordRecentContacts(chosen);
      if (appState && Array.isArray(updatedRecents)) {
        appState.recentContacts = updatedRecents;
      }
      const label =
        chosen.length === 1
          ? 'Отправлено: ' + chosen[0].name
          : 'Отправлено контактам (' + chosen.length + ')';
      toast(label);
      closeShareSheet();
    } else {
      toast('Не удалось отправить — проверь вход в TikTok');
    }
  } finally {
    shareSending = false;
    updateShareSendButton();
  }
}

/* ─── Жесты: 1 клик = пауза, 2 клика = лайк, удержание = действие ── */

function bindGestures() {
  els.gestureLayer.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (settingsOpen) { closeSettings(); return; }
    if (accountsOpen) { closeAccountSheet(); return; }
    if (shareOpen) { closeShareSheet(); return; }
    startHoldGesture(e, false);
  });

  els.gestureLayer.addEventListener('pointermove', (e) => {
    if (!gesture.down || e.pointerId !== gesture.pointerId) return;
    const dist = Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY);
    if (dist > 12) {
      gesture.moved = true;
      cancelHoldVisual();
    }
  });

  els.gestureLayer.addEventListener('pointerup', (e) => {
    if (!gesture.down || e.pointerId !== gesture.pointerId) return;
    finishSurfaceGesture(e);
  });

  els.gestureLayer.addEventListener('pointercancel', () => {
    cancelHoldVisual();
    gesture.down = false;
  });

  els.stage.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey) {
        e.preventDefault();
        window.appApi.scaleWindow(e.deltaY < 0 ? 1 : -1).catch(() => {});
        return;
      }

      if (
        settingsOpen ||
        accountsOpen ||
        shareOpen ||
        (appState && appState.menuOpen) ||
        loginMode ||
        interactiveModal ||
        isUsingDmTab() ||
        (currentPlatform === 'youtube' && currentHud && currentHud.contentType === 'watch')
      ) {
        return;
      }
      if (Math.abs(e.deltaY) < 16) return;

      e.preventDefault();
      const now = Date.now();
      if (now < gesture.wheelLockUntil) return;
      gesture.wheelLockUntil = now + 380;
      navigate(e.deltaY > 0 ? 1 : -1);
    },
    { passive: false }
  );

  els.hudLikeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const stageRect = els.stage.getBoundingClientRect();
    performDoubleClickLike(stageRect.width / 2, stageRect.height * 0.44);
  });

  els.hudRepostBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    performSecondaryAction();
  });

  // Перемотка по полосе прогресса
  let scrubbing = false;
  const seekAtEvent = (e) => {
    const rect = els.scrubber.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
    els.scrubberFill.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    const ref = ctrlRef(currentPlatform);
    pageEval(ref + ' ? ' + ref + '.seekTo(' + ratio + ') : false');
  };

  els.scrubber.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    scrubbing = true;
    els.scrubber.setPointerCapture(e.pointerId);
    seekAtEvent(e);
  });

  els.scrubber.addEventListener('pointermove', (e) => {
    if (!scrubbing) return;
    seekAtEvent(e);
  });

  const endScrub = (e) => {
    if (!scrubbing) return;
    scrubbing = false;
    try { els.scrubber.releasePointerCapture(e.pointerId); } catch {}
  };
  els.scrubber.addEventListener('pointerup', endScrub);
  els.scrubber.addEventListener('pointercancel', endScrub);

  els.hudDesc.addEventListener('click', (e) => {
    e.stopPropagation();
    els.hudDesc.classList.toggle('expanded');
  });
}

function startHoldGesture(e, fromButton) {
  cancelHoldVisual();
  gesture.down = true;
  gesture.pointerId = e.pointerId;
  gesture.startX = e.clientX;
  gesture.startY = e.clientY;
  gesture.downAt = Date.now();
  gesture.moved = false;
  gesture.holdTriggered = false;

  const stageRect = els.stage.getBoundingClientRect();
  const relX = fromButton
    ? stageRect.width / 2
    : Math.min(stageRect.width - 46, Math.max(46, e.clientX - stageRect.left));
  const relY = fromButton
    ? stageRect.height * 0.45
    : Math.min(stageRect.height - 64, Math.max(64, e.clientY - stageRect.top));

  gesture.holdVisualTimer = setTimeout(() => {
    if (!gesture.down || gesture.moved) return;
    clearTimeout(gesture.singleTapTimer);
    gesture.singleTapTimer = null;

    els.holdRing.style.left = relX + 'px';
    els.holdRing.style.top = relY + 'px';
    els.holdRing.classList.remove('completed');
    els.holdRing.classList.add('active');

    const fillStart = performance.now();
    const fillDuration = HOLD_COMPLETE_MS - (fromButton ? 110 : HOLD_DELAY_MS);

    const tick = (now) => {
      if (!gesture.down || gesture.moved) {
        cancelHoldVisual();
        return;
      }
      const progress = Math.min(1, (now - fillStart) / Math.max(120, fillDuration));
      const offset = RING_CIRCUMFERENCE * (1 - progress);
      els.holdRingProgress.style.strokeDashoffset = String(offset);

      if (progress >= 1) {
        gesture.holdTriggered = true;
        els.holdRing.classList.remove('active');
        els.holdRing.classList.add('completed');
        performSecondaryAction();
        return;
      }
      gesture.holdRaf = requestAnimationFrame(tick);
    };

    gesture.holdRaf = requestAnimationFrame(tick);
  }, fromButton ? 110 : HOLD_DELAY_MS);
}

function cancelHoldVisual() {
  clearTimeout(gesture.holdVisualTimer);
  gesture.holdVisualTimer = null;
  if (gesture.holdRaf) {
    cancelAnimationFrame(gesture.holdRaf);
    gesture.holdRaf = 0;
  }
  els.holdRing.classList.remove('active', 'completed');
  els.holdRingProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
}

function finishSurfaceGesture(e) {
  const heldMs = Date.now() - gesture.downAt;
  const wasHold = gesture.holdTriggered;
  const wasMoved = gesture.moved;

  cancelHoldVisual();
  gesture.down = false;

  if (wasHold || wasMoved || heldMs >= HOLD_DELAY_MS + 40) return;

  const now = Date.now();
  const isDouble =
    now - gesture.lastTapAt <= DOUBLE_CLICK_MS &&
    Math.hypot(e.clientX - gesture.lastTapX, e.clientY - gesture.lastTapY) < 48;

  if (isDouble) {
    clearTimeout(gesture.singleTapTimer);
    gesture.singleTapTimer = null;
    gesture.lastTapAt = 0;
    const stageRect = els.stage.getBoundingClientRect();
    performDoubleClickLike(e.clientX - stageRect.left, e.clientY - stageRect.top);
    return;
  }

  gesture.lastTapAt = now;
  gesture.lastTapX = e.clientX;
  gesture.lastTapY = e.clientY;

  clearTimeout(gesture.singleTapTimer);
  gesture.singleTapTimer = setTimeout(async () => {
    gesture.singleTapTimer = null;
    const playing = await togglePlay();
    if (typeof playing === 'boolean') {
      flashCenterGlyph(playing ? ICONS.play : ICONS.pause);
    }
  }, DOUBLE_CLICK_MS);
}

function spawnHeartBurst(x, y, unliked) {
  const el = document.createElement('div');
  el.className = 'burst-heart' + (unliked ? ' unliked' : '');
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  el.style.setProperty('--rot', (Math.random() * 20 - 10).toFixed(1) + 'deg');
  el.innerHTML = `
    <svg viewBox="0 0 24 24" width="72" height="72" fill="currentColor" aria-hidden="true">
      <path d="M12 20.6l-1.4-1.28C5.4 14.66 2.2 11.74 2.2 8.2A4.9 4.9 0 0 1 7.1 3.3c1.82 0 3.55.86 4.9 2.22C13.35 4.16 15.08 3.3 16.9 3.3a4.9 4.9 0 0 1 4.9 4.9c0 3.54-3.2 6.46-8.4 11.12L12 20.6z"></path>
    </svg>`;
  els.heartLayer.appendChild(el);
  setTimeout(() => el.remove(), 720);
}

function flashCenterGlyph(svgHtml) {
  els.centerGlyph.innerHTML = svgHtml;
  els.centerGlyph.classList.add('visible');
  clearTimeout(centerGlyphTimer);
  centerGlyphTimer = setTimeout(() => {
    els.centerGlyph.classList.remove('visible');
  }, 540);
}

async function performDoubleClickLike(x, y) {
  if (!activeReady()) {
    toast('Лента ещё загружается');
    return;
  }
  if (actionBusy) return;
  actionBusy = true;

  try {
    const wasLiked = Boolean(currentHud && currentHud.liked);
    spawnHeartBurst(x, y, wasLiked);

    if (currentPlatform !== 'tiktok') {
      const res = await pageEval('window.__SF_PLAYER__ ? window.__SF_PLAYER__.toggleLike() : null');
      if (!res || !res.ok) {
        toast(
          res && res.loginRequired
            ? 'Нужен вход в ' + PLATFORM_META[currentPlatform].name
            : 'Не удалось поставить лайк'
        );
        return;
      }
      const liked = Boolean(res.liked);
      if (currentHud) currentHud.liked = liked;
      els.hudLikeBtn.classList.toggle('liked', liked);
      els.hudLikeBtn.setAttribute('aria-pressed', String(liked));
      els.hudLikedBadge.classList.toggle('hidden', !liked);
      if (res.likesText) els.hudLikeCount.textContent = res.likesText;
      toast(liked ? 'Лайк поставлен' : 'Лайк убран');
      return;
    }

    const prep = await trustedClickTarget('like');
    if (!prep || !prep.ok) {
      toast('Не удалось найти кнопку лайка');
      return;
    }

    let res = null;
    for (let i = 0; i < 10; i++) {
      await delay(140);
      res = await pageEval(
        'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.verifyLikeResult(' +
          JSON.stringify(prep.videoId || '') + ',' +
          Boolean(prep.beforeLiked) + ',' +
          JSON.stringify(prep.beforeCount || '') + ') : null'
      );
      if (res && (res.loginRequired || res.ok)) break;
    }

    if (!res) {
      toast('Не удалось поставить лайк');
      return;
    }
    if (res.loginRequired) {
      toast('Нужен вход в TikTok по QR-коду');
      return;
    }
    if (res.ok) {
      const liked = Boolean(res.liked);
      if (currentHud) currentHud.liked = liked;
      els.hudLikeBtn.classList.toggle('liked', liked);
      els.hudLikeBtn.setAttribute('aria-pressed', String(liked));
      els.hudLikedBadge.classList.toggle('hidden', !liked);
      els.hudLikeBtn.classList.remove('like-pop');
      void els.hudLikeBtn.offsetWidth;
      if (liked) els.hudLikeBtn.classList.add('like-pop');
      if (res.likesText) els.hudLikeCount.textContent = res.likesText;
      toast(liked ? 'Лайк поставлен' : 'Лайк убран');
    } else {
      toast('Не удалось подтвердить лайк — проверь вход в аккаунт');
    }
  } finally {
    actionBusy = false;
  }
}

async function performSecondaryAction() {
  if (!activeReady()) {
    toast('Лента ещё загружается');
    return;
  }
  if (currentPlatform !== 'tiktok') {
    if (actionBusy) return;
    actionBusy = true;
    try {
      const res = await pageEval('window.__SF_PLAYER__ ? window.__SF_PLAYER__.toggleSecondaryAction() : null');
      if (!res || !res.ok) {
        toast(
          res && res.loginRequired
            ? 'Нужен вход в ' + PLATFORM_META[currentPlatform].name
            : 'Действие недоступно'
        );
        return;
      }
      if (currentPlatform === 'instagram') {
        const saved = Boolean(res.saved);
        if (currentHud) currentHud.saved = saved;
        updatePlatformChromeUI();
        toast(saved ? 'Сохранено в закладки' : 'Убрано из сохранённого');
      } else {
        const sub = Boolean(res.subscribed);
        if (currentHud) currentHud.subscribed = sub;
        updatePlatformChromeUI();
        toast(sub ? 'Подписка оформлена' : 'Подписка отменена');
      }
    } finally {
      actionBusy = false;
      els.holdRing.classList.remove('completed');
    }
    return;
  }

  // TikTok Repost (существующая логика)
  if (actionBusy) return;
  actionBusy = true;
  let timedOut = false;
  const guard = setTimeout(() => {
    timedOut = true;
    actionBusy = false;
    pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.cancelStealthShare() : null');
    cancelHoldVisual();
    toast('Репост не подтвердился — попробуй ещё раз');
  }, 8500);

  try {
    await performHoldRepostInner(() => timedOut);
  } finally {
    clearTimeout(guard);
    if (!timedOut) actionBusy = false;
    els.holdRing.classList.remove('completed');
  }
}

async function performHoldRepostInner(isAborted) {
  let videoId = (currentHud && currentHud.videoId) || '';
  const wasReposted = Boolean(currentHud && currentHud.reposted);
  let repostPrep = null;

  const directAttempt = await trustedClickTarget('repost-direct');
  if (directAttempt && directAttempt.ok) {
    repostPrep = directAttempt;
    if (directAttempt.videoId) videoId = directAttempt.videoId;
  } else {
    const sharePrep = await trustedClickTarget('share');
    if (sharePrep && sharePrep.ok) {
      if (sharePrep.videoId) videoId = sharePrep.videoId;
      let unavailableTicks = 0;
      for (let i = 0; i < 10; i++) {
        await delay(110);
        if (isAborted()) return;
        const attempt = await trustedClickTarget('repost', { wasReposted });
        if (attempt && attempt.ok) {
          repostPrep = attempt;
          break;
        }
        if (attempt && attempt.dialogHasShareActions) {
          unavailableTicks++;
          if (unavailableTicks >= 3) break;
        }
      }
    }
  }

  if (!repostPrep || !repostPrep.ok) {
    await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.cancelStealthShare() : null');
    toast('Автор или TikTok ограничил репост этого ролика');
    return;
  }

  const effectiveWillRemove = Boolean(repostPrep.willRemove || wasReposted);
  for (let i = 0; i < 8; i++) {
    await delay(140);
    if (isAborted()) return;
    const prog = await pageEval(
      'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.checkRepostProgress(' +
        JSON.stringify(videoId) + ',' + effectiveWillRemove + ') : null'
    );
    if (prog && prog.done) break;
  }

  const res = await pageEval(
    'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.finishRepost(' +
      JSON.stringify(videoId) + ',' + effectiveWillRemove + ',' + Boolean(repostPrep.inModal) + ') : null'
  );

  if (!res) { toast('Не удалось выполнить репост'); return; }
  if (res.loginRequired) { toast('Войди в аккаунт TikTok для репоста'); return; }
  if (isAborted()) return;
  if (res.ok) {
    const reposted = Boolean(res.reposted);
    const stillSame = !currentHud || !currentHud.videoId || currentHud.videoId === videoId;
    if (stillSame) {
      if (currentHud) currentHud.reposted = reposted;
      els.hudRepostBtn.classList.toggle('reposted', reposted);
      els.hudRepostBtn.setAttribute('aria-pressed', String(reposted));
      els.hudRepostBtn.title = reposted ? 'Нажми, чтобы убрать репост' : 'Сделать репост';
      els.hudRepostLabel.textContent = reposted ? 'В репостах' : 'Репост';
      els.hudRepostBadge.classList.toggle('hidden', !reposted);
    }
    toast(reposted ? 'Репост добавлен' : 'Репост убран');
  } else {
    toast('Не удалось подтвердить репост — проверь вход в аккаунт');
  }
}

/* ─── Кнопки управления, скорость, звук и настройки ──────────────── */

function bindPageControls() {
  els.prevBtn.addEventListener('click', () => navigate(-1));
  els.nextBtn.addEventListener('click', () => navigate(1));
  els.playBtn.addEventListener('click', togglePlay);
  els.muteBtn.addEventListener('click', toggleMute);
  els.speedBtn.addEventListener('click', cycleSpeed);
  els.speedBtn.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    setPlaybackSpeed(1);
  });
  els.autoBtn.addEventListener('click', toggleAuto);
  els.hudCommentBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleCommentsWindow();
  });

  els.speedChips.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-speed]');
    if (!btn) return;
    setPlaybackSpeed(Number(btn.dataset.speed));
  });

  els.modeIntervalBtn.addEventListener('click', () => setAutoMode('interval'));
  els.modeEndBtn.addEventListener('click', () => setAutoMode('end'));

  els.intervalChips.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-seconds]');
    if (!btn) return;
    setAutoSeconds(Number(btn.dataset.seconds));
  });

  if (els.skipLivesBtn) els.skipLivesBtn.addEventListener('click', toggleSkipLives);
  if (els.ytLandscapeBtn) els.ytLandscapeBtn.addEventListener('click', toggleAutoLandscapeYoutube);
  if (els.adguardToggleBtn) els.adguardToggleBtn.addEventListener('click', toggleAdGuard);
  if (els.adguardSettingsBtn) {
    els.adguardSettingsBtn.addEventListener('click', () => {
      closeSettings();
      window.appApi.openAdGuardSettings();
    });
  }
  if (els.sponsorBlockToggleBtn) els.sponsorBlockToggleBtn.addEventListener('click', toggleSponsorBlock);
  if (els.sponsorBlockSettingsBtn) {
    els.sponsorBlockSettingsBtn.addEventListener('click', () => {
      closeSettings();
      window.appApi.openSponsorBlockSettings();
    });
  }

  els.presetChips.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-preset]');
    if (!btn) return;
    selectPreset(btn.dataset.preset);
  });

  els.opacityInput.addEventListener('input', changeOpacity);
  els.volumeSlider.addEventListener('input', () => {
    const pct = Number(els.volumeSlider.value);
    if (Number.isFinite(pct)) applyVolumeChange(pct / 100, false);
  });
  bindVolumePopover();
  els.zoomOutBtn.addEventListener('click', () => stepZoom(-1));
  els.zoomInBtn.addEventListener('click', () => stepZoom(1));

  els.qrLoginBtn.addEventListener('click', startLogin);
  els.welcomeQrBtn.addEventListener('click', startLogin);
  els.welcomeSkipBtn.addEventListener('click', async () => {
    hideLoginWelcome();
    if (appState) {
      appState.onboardingSeen = true;
      await saveState({ onboardingSeen: true });
    }
  });

  els.siteMenuBtn.addEventListener('click', () => {
    closeSettings();
    toggleSiteMenu();
  });
  els.modeDoneBtn.addEventListener('click', () => {
    if (loginMode) finishLogin(false);
    else if (appState && appState.menuOpen) toggleSiteMenu();
  });

  els.reloadBtn.addEventListener('click', () => {
    closeSettings();
    reloadFeed();
  });
  els.browserBtn.addEventListener('click', () => {
    closeSettings();
    openInBrowser();
  });
  els.retryBtn.addEventListener('click', reloadFeed);
  els.errorBrowserBtn.addEventListener('click', openInBrowser);
}

function bindKeyboard() {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (shareOpen) closeShareSheet();
      else if (accountsOpen) closeAccountSheet();
      else if (settingsOpen) closeSettings();
      else if (loginMode) finishLogin(false);
      else if (appState && appState.menuOpen) toggleSiteMenu();
      return;
    }

    // Быстрое переключение платформ Alt+1 / Alt+2 / Alt+3 и Ctrl+Tab
    if (e.altKey && !e.ctrlKey && !e.metaKey) {
      if (e.key === '1') { e.preventDefault(); switchPlatform('tiktok'); return; }
      if (e.key === '2') { e.preventDefault(); switchPlatform('instagram'); return; }
      if (e.key === '3') { e.preventDefault(); switchPlatform('youtube'); return; }
    }
    if (e.ctrlKey && e.key === 'Tab') {
      e.preventDefault();
      const idx = PLATFORM_ORDER.indexOf(currentPlatform);
      const next = PLATFORM_ORDER[(idx + (e.shiftKey ? -1 : 1) + PLATFORM_ORDER.length) % PLATFORM_ORDER.length];
      switchPlatform(next);
      return;
    }

    if (shareOpen || accountsOpen) return;
    if ((appState && appState.menuOpen) || loginMode) return;
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.ctrlKey && (e.key === '=' || e.key === '+')) {
      e.preventDefault();
      window.appApi.scaleWindow(1).catch(() => {});
      return;
    }
    if (e.ctrlKey && e.key === '-') {
      e.preventDefault();
      window.appApi.scaleWindow(-1).catch(() => {});
      return;
    }

    const k = e.key.toLowerCase();
    if (e.code === 'Space' || k === 'k') {
      e.preventDefault();
      togglePlay();
    } else if (e.key === 'ArrowDown' || k === 'j') {
      e.preventDefault();
      navigate(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      navigate(-1);
    } else if (k === 'm') {
      e.preventDefault();
      toggleMute();
    } else if (k === 'c') {
      e.preventDefault();
      toggleCommentsWindow();
    } else if (k === 'd') {
      e.preventDefault();
      toggleMessagesWindow(currentPlatform === 'instagram' ? 'instagram' : 'tiktok');
    } else if (k === 'r') {
      e.preventDefault();
      if (currentPlatform !== 'youtube') {
        switchPlatform('youtube').then(() => openYtRecsWindow());
      } else {
        toggleYtRecsWindow();
      }
    } else if (e.key === '2') {
      e.preventDefault();
      setPlaybackSpeed(appState && appState.playbackRate === 2 ? 1 : 2);
    } else if (e.key === '>' || e.key === '.') {
      e.preventDefault();
      stepSpeed(1);
    } else if (e.key === '<' || e.key === ',') {
      e.preventDefault();
      stepSpeed(-1);
    }
  });
}

async function cycleSpeed() {
  if (!appState) return;
  const cur = Number(appState.playbackRate) || 1;
  const idx = SPEED_CYCLE.findIndex((s) => Math.abs(s - cur) < 0.01);
  await setPlaybackSpeed(SPEED_CYCLE[(idx + 1) % SPEED_CYCLE.length]);
}

async function stepSpeed(delta) {
  if (!appState) return;
  const cur = Number(appState.playbackRate) || 1;
  let idx = SPEED_ALL.findIndex((s) => Math.abs(s - cur) < 0.01);
  if (idx < 0) idx = SPEED_ALL.indexOf(1);
  await setPlaybackSpeed(SPEED_ALL[Math.min(SPEED_ALL.length - 1, Math.max(0, idx + delta))]);
}

async function setPlaybackSpeed(rate) {
  if (!appState || !Number.isFinite(rate)) return;
  appState.playbackRate = rate;
  updateSpeedUI();
  await saveState({ playbackRate: rate });
  await pushSettingsToPage();
  toast('Скорость: ' + formatSpeed(rate));
}

async function skipLiveCard(direction) {
  if (currentPlatform !== 'tiktok' || !activeReady() || actionBusy || activeTab === 'chat') return;
  const now = Date.now();
  if (now < liveSkipCooldownUntil) return;
  liveSkipCooldownUntil = now + 850;

  const step = direction < 0 ? -1 : 1;
  const moved = await navigate(step, { isAutoLiveSkip: true });
  if (!moved && step < 0) await navigate(1, { isAutoLiveSkip: true });
  if (Date.now() > liveBlockToastUntil) {
    liveBlockToastUntil = Date.now() + 2200;
    toast('Стрим пропущен');
  }
}

function handleLiveBlocked() {
  if (currentPlatform !== 'tiktok' || (appState && appState.menuOpen)) return;
  const shouldSkip = Boolean(
    (appState ? appState.skipLives !== false : true) &&
      (activeTab === 'feed' || activeTab === 'friends')
  );
  if (shouldSkip) {
    skipLiveCard(lastNavDirection || 1);
    return;
  }
  const now = Date.now();
  if (now > liveBlockToastUntil) {
    liveBlockToastUntil = now + 2400;
    toast('Переход на страницу стрима заблокирован');
  }
}

async function navigate(direction, opts) {
  const isAutoLiveSkip = Boolean(opts && opts.isAutoLiveSkip);
  if (isUsingDmTab() && activeTab === 'chat') {
    if (!isAutoLiveSkip) toast('Переключись на «Рекомендации», чтобы листать');
    return false;
  }
  if (!activeReady()) {
    if (!isAutoLiveSkip) toast('Лента ещё загружается');
    return false;
  }

  const step = direction < 0 ? -1 : 1;
  if (!isAutoLiveSkip) lastNavDirection = step;

  if (currentPlatform !== 'tiktok') {
    const res = await pageEval('window.__SF_PLAYER__ ? window.__SF_PLAYER__.next(' + step + ') : null');
    if (res === 'ok') {
      setTimeout(() => pushSettingsToPage(), 350);
      return true;
    }
    await window.appApi.trustedKey(step > 0 ? 'Down' : 'Up', activeGuestId());
    setTimeout(() => pushSettingsToPage(), 350);
    return true;
  }

  if (!isAutoLiveSkip) {
    pageEval(
      'window.__TIKTOK_FLOAT__ && window.__TIKTOK_FLOAT__.recordNavDirection ? window.__TIKTOK_FLOAT__.recordNavDirection(' +
        step + ') : null'
    ).catch(() => {});
  }

  const before = await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.navSnapshot() : null');
  await window.appApi.trustedKey(step > 0 ? 'Down' : 'Up', activeGuestId());
  await delay(260);

  const after = await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.navSnapshot() : null');
  const movedByKey = Boolean(
    before && after &&
    (after.videoId !== before.videoId || Math.abs((after.scrollTop || 0) - (before.scrollTop || 0)) >= 12)
  );
  if (movedByKey) {
    setTimeout(() => pushSettingsToPage(), 350);
    return true;
  }

  const result = await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.next(' + step + ') : null');
  if (result === 'busy') return false;
  if (!result || result === 'none') {
    if (!isAutoLiveSkip) toast('Не получилось переключить ролик');
    return false;
  }
  return true;
}

async function togglePlay() {
  if (!activeReady()) {
    toast('Лента ещё загружается');
    return null;
  }
  window.appApi.activateFeed(activeGuestId()).catch(() => {});
  const ref = ctrlRef(currentPlatform);
  const result = await pageEval(ref + ' ? ' + ref + '.togglePlay() : null');
  if (typeof result === 'boolean') updatePlayUI(result);
  return result;
}

function bindVolumePopover() {
  let dragging = false;
  const setFromPointer = (e) => {
    const rect = els.volumeTrack.getBoundingClientRect();
    if (!rect.height) return;
    const clamped = Math.min(1, Math.max(0, 1 - (e.clientY - rect.top) / rect.height));
    applyVolumeChange(Math.round(clamped * 100) / 100, false);
  };

  els.volumeTrack.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    dragging = true;
    els.volumeControl.classList.add('dragging');
    els.bezel.classList.add('chrome-open');
    try { els.volumeTrack.setPointerCapture(e.pointerId); } catch {}
    setFromPointer(e);
  });

  els.volumeTrack.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    e.stopPropagation();
    setFromPointer(e);
  });

  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    els.volumeControl.classList.remove('dragging');
    if (!settingsOpen && !shareOpen && !accountsOpen) els.bezel.classList.remove('chrome-open');
    try { els.volumeTrack.releasePointerCapture(e.pointerId); } catch {}
  };
  els.volumeTrack.addEventListener('pointerup', endDrag);
  els.volumeTrack.addEventListener('pointercancel', endDrag);

  els.volumeTrack.addEventListener('keydown', (e) => {
    if (!appState) return;
    const cur = appState.muted ? 0 : (typeof appState.volume === 'number' ? appState.volume : 1);
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      applyVolumeChange(Math.min(1, Math.round((cur + 0.05) * 100) / 100), false);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      applyVolumeChange(Math.max(0, Math.round((cur - 0.05) * 100) / 100), false);
    }
  });

  els.volumeControl.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || !appState) return;
      e.preventDefault();
      e.stopPropagation();
      const cur = appState.muted ? 0 : (typeof appState.volume === 'number' ? appState.volume : 1);
      const step = e.deltaY < 0 ? 0.05 : -0.05;
      applyVolumeChange(Math.min(1, Math.max(0, Math.round((cur + step) * 100) / 100)), false);
    },
    { passive: false }
  );
}

function pushVolumeToActive(vol, muted) {
  const v = activeView();
  if (v) {
    try { v.setAudioMuted(Boolean(muted)); } catch {}
  }
  const ref = ctrlRef(currentPlatform);
  const expr = 'if (' + ref + ') { ' + ref + '.setVolume(' + Number(vol) + '); ' + ref + '.setMuted(' + Boolean(muted) + '); }';
  if (activeReady()) evalOnView(v, expr);
}

function applyVolumeChange(rawVol, immediateSave) {
  if (!appState) return;
  const vol = Math.min(1, Math.max(0, Math.round((Number(rawVol) || 0) * 100) / 100));
  if (vol > 0.01) lastNonZeroVolume = vol;

  appState.volume = vol;
  appState.muted = vol <= 0.001;
  updateMuteUI();
  pushVolumeToActive(appState.volume, appState.muted);

  clearTimeout(volumeSaveTimer);
  if (immediateSave) {
    saveState({ volume: appState.volume, muted: appState.muted });
  } else {
    volumeSaveTimer = setTimeout(() => {
      window.appApi.setState({ volume: appState.volume, muted: appState.muted }).catch(() => {});
    }, 60);
  }
}

async function toggleMute() {
  if (!appState) return;
  const curVol = typeof appState.volume === 'number' ? appState.volume : 1;
  if (appState.muted || curVol <= 0.001) {
    appState.muted = false;
    if (curVol <= 0.01) appState.volume = lastNonZeroVolume > 0.05 ? lastNonZeroVolume : 0.7;
  } else {
    lastNonZeroVolume = curVol;
    appState.muted = true;
  }
  updateMuteUI();
  pushVolumeToActive(appState.volume, appState.muted);
  await saveState({ muted: appState.muted, volume: appState.volume });
  toast(appState.muted ? 'Звук выключен' : 'Громкость: ' + Math.round(appState.volume * 100) + '%');
}

async function toggleAuto() {
  if (!appState) return;
  appState.auto = !appState.auto;
  updateAutoUI();
  await saveState({ auto: appState.auto });
  await pushSettingsToPage();
  toast(
    appState.auto
      ? appState.autoMode === 'end'
        ? 'Автопросмотр включён'
        : 'Автопросмотр: каждые ' + appState.autoSeconds + ' с'
      : 'Автопросмотр выключен'
  );
}

async function setAutoMode(mode) {
  if (!appState) return;
  appState.autoMode = mode === 'end' ? 'end' : 'interval';
  updateAutoUI();
  await saveState({ autoMode: appState.autoMode });
  await pushSettingsToPage();
}

async function setAutoSeconds(seconds) {
  if (!appState || !Number.isFinite(seconds)) return;
  appState.autoMode = 'interval';
  appState.autoSeconds = seconds;
  updateAutoUI();
  await saveState({ autoMode: 'interval', autoSeconds: seconds });
  await pushSettingsToPage();
}

async function toggleSkipLives() {
  if (!appState) return;
  appState.skipLives = !(appState.skipLives !== false);
  updateSkipLivesUI();
  await saveState({ skipLives: appState.skipLives });
  await pushSettingsToPage();
  toast(appState.skipLives ? 'Стримы скрыты в ленте' : 'Стримы снова видны в ленте');
  if (appState.skipLives && currentPlatform === 'tiktok' && currentHud && currentHud.isLive && !isUsingDmTab()) {
    skipLiveCard(1);
  }
}

async function toggleAutoLandscapeYoutube() {
  if (!appState) return;
  appState.autoLandscapeYoutube = !(appState.autoLandscapeYoutube !== false);
  updateYtLandscapeUI();
  await saveState({ autoLandscapeYoutube: appState.autoLandscapeYoutube });
  toast(appState.autoLandscapeYoutube ? 'Автоформат 16:9 включён' : 'Автоформат 16:9 выключен');
}

async function toggleSiteMenu() {
  if (!appState) return;
  appState.menuOpen = !appState.menuOpen;
  updateMenuUI();
  syncPassthroughMode();

  const pName = PLATFORM_META[currentPlatform].name;
  if (appState.menuOpen) {
    await removeCleanupCss();
    toast('Открыт интерфейс ' + pName);
  } else {
    await applyCleanupCss();
    toast('Возвращён iOS-интерфейс');
  }
  await saveState({ menuOpen: appState.menuOpen });
  await pushSettingsToPage();
}

async function stepZoom(delta) {
  if (!appState) return;
  let idx = ZOOM_STEPS.findIndex((z) => Math.abs(z - appState.zoom) < 0.01);
  if (idx < 0) idx = ZOOM_STEPS.indexOf(1);
  const nextZoom = ZOOM_STEPS[Math.min(ZOOM_STEPS.length - 1, Math.max(0, idx + delta))];
  appState.zoom = nextZoom;
  setZoom(nextZoom);
  updateZoomUI();
  await saveState({ zoom: nextZoom });
}

function changeOpacity() {
  if (!appState) return;
  const percent = Number(els.opacityInput.value);
  if (!Number.isFinite(percent)) return;
  els.opacityVal.textContent = percent + '%';
  appState.opacity = percent / 100;
  clearTimeout(opacityTimer);
  opacityTimer = setTimeout(() => {
    window.appApi.setState({ opacity: appState.opacity }).catch(() => {});
  }, 25);
}

async function reloadFeed() {
  if (!appState) return;
  if (isUsingDmTab()) {
    try { els.dmVideoView.reload(); } catch {}
    return;
  }
  const slot = currentSlot();
  if (!slot) return;
  hideError();
  const pName = PLATFORM_META[slot.platform].name;
  showLoading('Обновление ленты', 'Подключаюсь к ' + pName);
  setPillState('Загрузка', 'loading', true);
  slot.ready = false;
  try {
    slot.el.reload();
  } catch {
    loadUrlOnSlot(slot, platformUrl(slot.platform));
  }
}

function openInBrowser() {
  let url = platformUrl(currentPlatform);
  try {
    const v = activeView();
    if (v) url = v.getURL() || url;
  } catch {}
  window.appApi.openExternal(url);
}

/* ─── Единое окно комментариев (TikTok + Instagram + YouTube) ─────── */

function pushCommentsIfCurrent(data) {
  if (!data || typeof data !== 'object') return;
  if (lastHudVideoId && data.videoId && data.videoId !== lastHudVideoId) return;
  window.appApi.pushCommentsData({ platform: currentPlatform, ...data });
}

async function ensureCommentsOpen(forceReopen) {
  if (!activeReady()) return null;
  clearTimeout(commentsSwitchTimer);
  commentsSwitchTimer = null;
  const myToken = ++commentsSyncToken;
  const targetVideoId = (currentHud && currentHud.videoId) || lastHudVideoId || '';
  const targetPlatform = currentPlatform;
  commentsOpening = true;

  const isStillMine = () =>
    myToken === commentsSyncToken &&
    commentsOpen &&
    currentPlatform === targetPlatform &&
    (!targetVideoId || !lastHudVideoId || lastHudVideoId === targetVideoId);

  try {
    if (currentPlatform !== 'tiktok') {
      await pageEval('window.__SF_PLAYER__ ? window.__SF_PLAYER__.setCommentsTracking(true) : null');
      if (!isStillMine()) return null;
      for (let i = 0; i < 10; i++) {
        await delay(280);
        if (!isStillMine()) return null;
        const data = await pageEval('window.__SF_PLAYER__ ? window.__SF_PLAYER__.getComments() : null');
        if (!isStillMine()) return null;
        if (data && data.comments && data.comments.length > 0) {
          pushCommentsIfCurrent(data);
          return data;
        }
        if (data && !data.loading && i >= 3) {
          pushCommentsIfCurrent(data);
          return data;
        }
      }
      const finalData = await pageEval('window.__SF_PLAYER__ ? window.__SF_PLAYER__.getComments() : null');
      if (isStillMine() && finalData) pushCommentsIfCurrent({ ...finalData, loading: false });
      return finalData;
    }

    // TikTok: проверенный алгоритм с защитой от утечки комментариев между роликами
    await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.setCommentsTracking(true) : null');
    if (!isStillMine()) return null;

    if (!forceReopen) {
      const instant = await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.getComments(false) : null');
      if (!isStillMine()) return null;
      if (instant && instant.comments && instant.comments.length > 0 && (!targetVideoId || instant.videoId === targetVideoId)) {
        pushCommentsIfCurrent(instant);
        return instant;
      }
    }

    let prep = await trustedClickTarget('comment', forceReopen ? { forceClick: true } : null);
    if (!isStillMine()) return null;

    if (prep && prep.alreadyOpen && prep.sidebarStale && !forceReopen) {
      for (let w = 0; w < 4; w++) {
        await delay(260);
        if (!isStillMine()) return null;
        const data = await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.getComments(false) : null');
        if (!isStillMine()) return null;
        if (data && !data.staleDom && (data.comments.length > 0 || !data.loading)) {
          pushCommentsIfCurrent(data);
          return data;
        }
      }
      await trustedClickTarget('comment', { forceClick: true });
      await delay(240);
      if (!isStillMine()) return null;
      prep = await trustedClickTarget('comment', { forceClick: true });
      if (!isStillMine()) return null;
    }

    if (prep && (!prep.alreadyOpen || forceReopen || prep.sidebarStale)) {
      for (let i = 0; i < 16; i++) {
        await delay(280);
        if (!isStillMine()) return null;
        const data = await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.getComments(false) : null');
        if (!isStillMine()) return null;
        if (data && ((data.comments && data.comments.length > 0) || (!data.loading && !data.staleDom))) {
          pushCommentsIfCurrent(data);
          return data;
        }
      }
    }

    const finalData = await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.getComments(true) : null');
    if (!isStillMine()) return null;
    if (finalData) pushCommentsIfCurrent(finalData);
    return finalData;
  } finally {
    if (myToken === commentsSyncToken) commentsOpening = false;
  }
}

async function toggleCommentsWindow() {
  if (!activeReady()) {
    toast('Лента ещё загружается');
    return;
  }

  const initialPayload = {
    platform: currentPlatform,
    videoId: (currentHud && currentHud.videoId) || '',
    videoUrl: (currentHud && currentHud.videoUrl) || '',
    authorHandle: (currentHud && currentHud.authorHandle) || '',
    authorName: (currentHud && currentHud.authorName) || PLATFORM_META[currentPlatform].name,
    desc: (currentHud && currentHud.desc) || '',
    totalText: (currentHud && currentHud.commentsText) || '0',
    loading: true,
    hasMore: false,
    comments: []
  };

  const res = await window.appApi.toggleComments(initialPayload);
  commentsOpen = Boolean(res && res.open);
  updateCommentsButtonUI();

  if (commentsOpen) {
    await ensureCommentsOpen(false);
  } else {
    const ref = ctrlRef(currentPlatform);
    await pageEval(ref + ' ? ' + ref + '.setCommentsTracking(false) : null');
  }
}

function handleCommentsWindowState(info) {
  if (!info) return;
  const wasOpen = commentsOpen;
  commentsOpen = Boolean(info.open);
  updateCommentsButtonUI();
  if (wasOpen && !commentsOpen && activeReady()) {
    const ref = ctrlRef(currentPlatform);
    pageEval(ref + ' ? ' + ref + '.setCommentsTracking(false) : null');
  }
}

async function handleCommentsAction(action) {
  if (!action || typeof action !== 'object') return;
  if (action.type === 'openLogin') {
    await startLogin();
    return;
  }
  if (!activeReady()) return;

  if (currentPlatform !== 'tiktok') {
    if (action.type === 'refresh') {
      await ensureCommentsOpen(true);
    } else if (action.type === 'loadMore') {
      const data = await pageEval('window.__SF_PLAYER__ ? window.__SF_PLAYER__.loadMoreComments() : null');
      if (data) pushCommentsIfCurrent(data);
    } else if (action.type === 'expandReplies') {
      await pageEval('window.__SF_PLAYER__ ? window.__SF_PLAYER__.expandReplies(' + JSON.stringify(action) + ') : null');
      await delay(750);
      const data = await pageEval('window.__SF_PLAYER__ ? window.__SF_PLAYER__.getComments() : null');
      if (data) pushCommentsIfCurrent(data);
    } else if (action.type === 'like') {
      await pageEval('window.__SF_PLAYER__ ? window.__SF_PLAYER__.likeComment(' + JSON.stringify(action) + ') : null');
      await delay(420);
      const data = await pageEval('window.__SF_PLAYER__ ? window.__SF_PLAYER__.getComments() : null');
      if (data) pushCommentsIfCurrent(data);
    } else if (action.type === 'post') {
      const res = await pageEval(
        'window.__SF_PLAYER__ ? window.__SF_PLAYER__.postComment(' +
          JSON.stringify(action.text || '') + ',' + JSON.stringify(action.replyTo || null) + ') : null'
      );
      window.appApi.pushCommentsData({
        platform: currentPlatform,
        postResult: res || { ok: false }
      });
      if (res && res.ok) {
        await delay(950);
        const data = await pageEval('window.__SF_PLAYER__ ? window.__SF_PLAYER__.getComments() : null');
        if (data) pushCommentsIfCurrent(data);
      }
    }
    return;
  }

  // TikTok
  if (action.type === 'refresh') {
    await pageEval('window.__TIKTOK_FLOAT__ && window.__TIKTOK_FLOAT__.clearDomCommentsForCurrent ? window.__TIKTOK_FLOAT__.clearDomCommentsForCurrent() : null');
    await ensureCommentsOpen(false);
    return;
  }
  if (action.type === 'loadMore') {
    const data = await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.loadMoreComments() : null');
    if (data) pushCommentsIfCurrent(data);
    return;
  }
  if (action.type === 'expandReplies') {
    const prep = await trustedClickTarget('comment-more-replies', action);
    if (prep && prep.ok) {
      await delay(750);
      const data = await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.getComments(true) : null');
      if (data) pushCommentsIfCurrent(data);
    }
    return;
  }
  if (action.type === 'like') {
    const prep = await trustedClickTarget('comment-like', action);
    if (prep && prep.ok) {
      await delay(420);
      const data = await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.getComments(true) : null');
      if (data) pushCommentsIfCurrent(data);
    }
    return;
  }
  if (action.type === 'post') {
    await ensureCommentsOpen(false);
    if (action.replyTo) {
      await trustedClickTarget('comment-reply', action.replyTo);
      await delay(180);
    }
    const filled = await pageEval(
      'window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.fillCommentEditor(' + JSON.stringify(action.text || '') + ') : null'
    );
    if (!filled || !filled.ok) {
      window.appApi.pushCommentsData({ platform: 'tiktok', postResult: filled || { ok: false, loginRequired: true } });
      return;
    }
    const postPrep = await trustedClickTarget('comment-post');
    if (!postPrep || !postPrep.ok) {
      window.appApi.pushCommentsData({ platform: 'tiktok', postResult: { ok: false } });
      return;
    }
    await delay(650);
    const data = await pageEval('window.__TIKTOK_FLOAT__ ? window.__TIKTOK_FLOAT__.getComments(true) : null');
    window.appApi.pushCommentsData({ platform: 'tiktok', postResult: { ok: true } });
    if (data) window.appApi.pushCommentsData({ platform: 'tiktok', ...data });
  }
}

/* ─── Обновление состояния интерфейса ────────────────────────────── */

function applyStateToUI() {
  const percent = Math.round(appState.opacity * 100);
  els.opacityInput.value = String(percent);
  els.opacityVal.textContent = percent + '%';

  updatePinUI();
  updateSpeedUI();
  updateAutoUI();
  updateSkipLivesUI();
  updateYtLandscapeUI();
  updateExtensionsUI();
  updateMuteUI();
  updateMenuUI();
  updateZoomUI();
  updateSizePresetUI();
  updateCommentsButtonUI();
  updatePlatformChromeUI();
  updateAccountButtonUI();
}

function updatePinUI() {
  if (!appState) return;
  els.pinBtn.classList.toggle('active', appState.alwaysOnTop);
  els.pinBtn.setAttribute('aria-pressed', String(appState.alwaysOnTop));
  els.pinBtn.title = appState.alwaysOnTop
    ? 'Поверх всех окон · нажми, чтобы открепить'
    : 'Закрепить поверх всех окон';
}

function updateSpeedUI() {
  if (!appState) return;
  const rate = Number(appState.playbackRate) || 1;
  const label = formatSpeed(rate);
  els.speedBtn.textContent = label;
  els.speedBtn.classList.toggle('active', Math.abs(rate - 1) > 0.01);
  els.speedMeta.textContent = label;
  for (const btn of els.speedChips.querySelectorAll('[data-speed]')) {
    btn.classList.toggle('active', Math.abs(Number(btn.dataset.speed) - rate) < 0.01);
  }
}

function updateAutoUI() {
  if (!appState) return;
  els.autoBtn.classList.toggle('active', appState.auto);
  els.autoBtn.setAttribute('aria-pressed', String(appState.auto));
  els.autoLabel.textContent = 'Авто';
  els.modeIntervalBtn.classList.toggle('active', appState.autoMode === 'interval');
  els.modeEndBtn.classList.toggle('active', appState.autoMode === 'end');
  els.intervalChips.classList.toggle('hidden', appState.autoMode === 'end');
  for (const btn of els.intervalChips.querySelectorAll('[data-seconds]')) {
    btn.classList.toggle('active', Number(btn.dataset.seconds) === appState.autoSeconds);
  }
  els.autoStatusMeta.textContent = appState.auto
    ? appState.autoMode === 'end'
      ? 'До конца видео'
      : 'Каждые ' + appState.autoSeconds + ' с'
    : 'Выключен';
  if (activeReady()) updateIdlePill();
}

function updateSkipLivesUI() {
  if (!appState || !els.skipLivesBtn) return;
  const enabled = appState.skipLives !== false;
  els.skipLivesBtn.setAttribute('aria-checked', String(enabled));
  if (els.skipLivesMeta) {
    els.skipLivesMeta.textContent = enabled
      ? 'Убирает LIVE из ленты и блокирует переход'
      : 'Стримы видны, редирект на LIVE заблокирован';
  }
}

function updateYtLandscapeUI() {
  if (!appState || !els.ytLandscapeBtn) return;
  els.ytLandscapeBtn.setAttribute('aria-checked', String(appState.autoLandscapeYoutube !== false));
}

function updateExtensionsUI() {
  const ext = (appState && appState.extensions) || {};
  const agOn = ext.adguardEnabled !== false;
  const sbOn = ext.sponsorBlockEnabled !== false;

  if (els.adguardToggleBtn) {
    els.adguardToggleBtn.setAttribute('aria-checked', String(agOn));
  }
  if (els.adguardIcon) {
    els.adguardIcon.classList.toggle('active', agOn);
  }
  if (els.adguardMeta) {
    const blocked = Number(ext.adguardSessionBlocked || 0);
    els.adguardMeta.textContent = agOn
      ? (blocked > 0 ? `Забл.: ${blocked.toLocaleString('ru-RU')}` : 'Фильтры активны')
      : 'Выключен';
  }

  if (els.sponsorBlockToggleBtn) {
    els.sponsorBlockToggleBtn.setAttribute('aria-checked', String(sbOn));
  }
  if (els.sponsorBlockIcon) {
    els.sponsorBlockIcon.classList.toggle('active', sbOn);
  }
  if (els.sponsorBlockMeta) {
    els.sponsorBlockMeta.textContent = sbOn ? 'YouTube · активен' : 'Выключен';
  }
}

async function toggleAdGuard() {
  if (!appState) return;
  const ext = appState.extensions || {};
  const next = !(ext.adguardEnabled !== false);
  await window.appApi.setAdGuardEnabled(next);
  toast(next ? 'AdGuard включён' : 'AdGuard выключен');
}

async function toggleSponsorBlock() {
  if (!appState) return;
  const ext = appState.extensions || {};
  const next = !(ext.sponsorBlockEnabled !== false);
  const updated = await window.appApi.setSponsorBlockEnabled(next);
  if (updated) {
    appState = updated;
    updateExtensionsUI();
  }
  // Обновляем открытые YouTube-вкладки в пуле, чтобы расширение применилось сразу
  for (const slot of webviewPool.values()) {
    if (slot && slot.platform === 'youtube' && slot.wv && slot.ready) {
      try { slot.wv.reload(); } catch {}
    }
  }
  toast(next ? 'SponsorBlock включён' : 'SponsorBlock выключен');
}

function updateMuteUI() {
  if (!appState) return;
  const rawVol = typeof appState.volume === 'number' ? appState.volume : 1;
  if (rawVol > 0.01) lastNonZeroVolume = rawVol;
  const pct = Math.round((appState.muted ? 0 : rawVol) * 100);

  const icon = els.muteBtn.querySelector('.icon');
  if (icon) icon.innerHTML = pct <= 0 ? ICONS.muted : pct <= 50 ? ICONS.volumeLow : ICONS.volume;
  const label = pct <= 0 ? 'Включить звук' : 'Громкость ' + pct + '%';
  els.muteBtn.title = label;
  els.muteBtn.setAttribute('aria-label', label);

  if (els.volumeControl) els.volumeControl.classList.toggle('is-muted', pct <= 0);
  if (els.volumePopoverVal) els.volumePopoverVal.textContent = pct + '%';
  if (els.volumeFill) els.volumeFill.style.height = pct + '%';
  if (els.volumeThumb) els.volumeThumb.style.bottom = 'calc(' + pct + '% - 6.5px)';
  if (els.volumeTrack) els.volumeTrack.setAttribute('aria-valuenow', String(pct));
  if (els.volumeSlider && Number(els.volumeSlider.value) !== pct) els.volumeSlider.value = String(pct);
  if (els.volumeSettingsVal) els.volumeSettingsVal.textContent = pct + '%';
}

function updateMenuUI() {
  if (!appState) return;
  els.siteMenuBtn.classList.toggle('active', appState.menuOpen);
}

function updateZoomUI() {
  if (!appState) return;
  els.zoomVal.textContent = Math.round(appState.zoom * 100) + '%';
}

function updateSizePresetUI() {
  if (!appState) return;
  const names = { mini: 'Мини', compact: 'Компакт', standard: 'Стандарт', large: 'Большой', custom: 'Свой' };
  els.sizeMeta.textContent = names[appState.presetId] || 'Свой';
  for (const btn of els.presetChips.querySelectorAll('[data-preset]')) {
    btn.classList.toggle('active', btn.dataset.preset === appState.presetId);
  }
}

function updateCommentsButtonUI() {
  els.hudCommentBtn.classList.toggle('open', commentsOpen);
  els.hudCommentBtn.setAttribute('aria-pressed', String(commentsOpen));
}

function updatePlayUI(playing) {
  if (playing === lastPlaying) return;
  lastPlaying = playing;
  const icon = els.playBtn.querySelector('.icon');
  if (icon) icon.innerHTML = playing ? ICONS.pause : ICONS.play;
  const label = playing ? 'Пауза' : 'Воспроизвести';
  els.playBtn.title = label;
  els.playBtn.setAttribute('aria-label', label);
}

function setPillState(text, kind, showBadge) {
  els.statusText.textContent = text;
  els.statusDot.className = 'status-dot' + (kind ? ' ' + kind : '');
  els.dragPill.classList.toggle('has-badge', Boolean(showBadge));
}

function updateIdlePill() {
  setPillState('', 'online', false);
}

function showLoading(title, subtitle) {
  clearTimeout(loadingTimer);
  els.loadingTitle.textContent = title || 'Загрузка ленты';
  els.loadingSub.textContent = subtitle || '';
  els.loading.classList.remove('hidden');
}

function hideLoadingSoon(ms) {
  clearTimeout(loadingTimer);
  loadingTimer = setTimeout(() => {
    els.loading.classList.add('hidden');
  }, ms || 0);
}

function showError(message) {
  els.loading.classList.add('hidden');
  els.errorText.textContent = message || 'Проверь соединение с интернетом и попробуй снова';
  els.errorPanel.classList.remove('hidden');
  setPillState('Ошибка', 'error', true);
}

function hideError() {
  els.errorPanel.classList.add('hidden');
}

function toast(message) {
  if (!message) return;
  els.toast.textContent = message;
  els.toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.remove('visible');
  }, 2200);
}

async function saveState(patch) {
  try {
    const next = await window.appApi.setState(patch);
    if (next) appState = { ...appState, ...next };
    return next;
  } catch (error) {
    console.error('Не удалось сохранить настройки:', error);
    return null;
  }
}
