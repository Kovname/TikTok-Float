'use strict';

/**
 * Контроллер и чистый iOS PiP-скин для YouTube (обычные видео /watch и Shorts /shorts).
 * Подключается в renderer.js как window.SF_YOUTUBE_INJECT = { css, controller }.
 */
(function () {
  const CSS = `
    html, body, ytd-app {
      background: #0c0c0e !important;
      color-scheme: dark !important;
    }

    /* Убираем шапку, боковое меню, промо и стандартный сайдбар рекомендаций (они вынесены в отдельное окно!) */
    html:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #masthead-container,
    html:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-masthead,
    html:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-mini-guide-renderer,
    html:not(.sf-yt-auth-page):not(.sf-yt-menu-open) tp-yt-app-drawer#guide,
    html:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-mealbar-promo-renderer,
    html:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #secondary,
    html:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #secondary-inner,
    html:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #related,
    html:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #panels,
    html:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-watch-next-secondary-results-renderer,
    html:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .navigation-container.ytd-shorts {
      opacity: 0.001 !important;
      pointer-events: none !important;
      position: fixed !important;
      left: -3800px !important;
      top: 0 !important;
      z-index: -1 !important;
    }

    html:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-page-manager#page-manager {
      margin-top: 0 !important;
      margin-left: 0 !important;
      padding: 0 !important;
    }

    /* ─── Обычное видео (/watch): чистый полноэкранный плеер без хрома и рамок YouTube ─── */
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open),
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) body,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open),
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) body {
      overflow: hidden !important;
      width: 100% !important;
      height: 100% !important;
      margin: 0 !important;
      padding: 0 !important;
      background: #0c0c0e !important;
    }

    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-watch-flexy {
      --ytd-watch-flexy-max-player-width: 100% !important;
      --ytd-watch-flexy-min-player-height: 100% !important;
      margin: 0 !important;
      padding: 0 !important;
    }

    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-watch-flexy #columns,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-watch-flexy #primary,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-watch-flexy #primary-inner,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-watch-flexy #player {
      margin: 0 !important;
      padding: 0 !important;
      max-width: 100% !important;
      width: 100% !important;
    }

    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #movie_player,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-watch-flexy #player-container-outer,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-watch-flexy #player-container-inner,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-watch-flexy #player-container,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-watch-flexy #ytd-player {
      position: fixed !important;
      inset: 0 !important;
      width: 100% !important;
      height: 100% !important;
      max-width: 100% !important;
      max-height: 100% !important;
      min-height: 100% !important;
      margin: 0 !important;
      padding: 0 !important;
      border-radius: 0 !important;
      background: #0c0c0e !important;
      z-index: 900 !important;
      transform: none !important;
      contain: none !important;
      overflow: hidden !important;
    }

    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #movie_player .html5-video-container {
      position: fixed !important;
      inset: 0 !important;
      width: 100% !important;
      height: 100% !important;
      transform: none !important;
      z-index: 905 !important;
    }

    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #movie_player video.html5-main-video {
      position: fixed !important;
      inset: 0 !important;
      top: 0 !important;
      left: 0 !important;
      width: 100% !important;
      height: 100% !important;
      object-fit: contain !important;
      background: #0c0c0e !important;
      display: block !important;
      visibility: visible !important;
      opacity: 1 !important;
      z-index: 910 !important;
    }

    /* Скрываем стандартные контролы плеера YouTube (управляем через единый iOS HUD) */
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .ytp-chrome-top,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .ytp-chrome-bottom,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .ytp-gradient-top,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .ytp-gradient-bottom,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .ytp-bezel,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .ytp-bezel-text-wrapper,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .ytp-watermark,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .ytp-ce-element,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .ytp-cards-button,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .ytp-cards-teaser,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .ytp-suggested-action,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .ytp-pause-overlay,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .ytp-paid-content-overlay {
      opacity: 0 !important;
      pointer-events: none !important;
    }

    /* Уведомления SponsorBlock (пропуск спонсора / кнопка Отменить) аккуратно поверх нашего HUD */
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .sponsorSkipNotice,
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .sponsorBlockNotice,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .sponsorSkipNotice,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .sponsorBlockNotice {
      bottom: 84px !important;
      right: 14px !important;
      z-index: 2147483640 !important;
      opacity: 1 !important;
      pointer-events: auto !important;
    }

    /* Держим #below (комментарии и метаданные) живым за пределами экрана, чтобы YouTube грузил комменты */
    html.sf-yt-watch:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-watch-flexy #below {
      position: fixed !important;
      left: -3200px !important;
      top: 0 !important;
      width: 680px !important;
      height: 1200px !important;
      overflow-y: auto !important;
      opacity: 0.001 !important;
      pointer-events: none !important;
      z-index: 1 !important;
    }

    /* ─── YouTube Shorts (/shorts): чистый вертикальный full-bleed (учитывает DOM YouTube 2026 #shorts-player вне [is-active]) ─── */
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #shorts-container,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-shorts {
      padding: 0 !important;
      margin: 0 !important;
      width: 100% !important;
      height: 100% !important;
      background: #0c0c0e !important;
      z-index: 1 !important;
    }

    /* Убираем contain:size layout на #carousel-player-slide (YouTube Shorts 2026), который запирал position:fixed в карточке 341x606! */
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #carousel-player-slide,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .reel-video-in-sequence-new,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .ytdShortsCarouselPlayerSlot,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-reel-video-renderer-cow,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #reel-overlay-container,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #player-container,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .ytdReelVideoRendererPlayerContainer {
      contain: none !important;
      transform: none !important;
      border-radius: 0 !important;
      overflow: visible !important;
    }

    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) body > #player.shorts,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #player-wrap,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #player-api,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #shorts-player,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-reel-video-renderer[is-active] #player-container,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-reel-video-renderer[is-active] .player-container,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-reel-video-renderer[is-active] #short-video-container,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-reel-video-renderer[is-active] #player,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-reel-video-renderer[is-active] #container.ytd-player {
      position: fixed !important;
      inset: 0 !important;
      top: 0 !important;
      left: 0 !important;
      width: 100% !important;
      height: 100% !important;
      max-width: 100% !important;
      max-height: 100% !important;
      margin: 0 !important;
      padding: 0 !important;
      border-radius: 0 !important;
      background: #0c0c0e !important;
      transform: none !important;
      overflow: hidden !important;
      z-index: 900 !important;
    }

    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #shorts-player .html5-video-container {
      position: fixed !important;
      inset: 0 !important;
      width: 100% !important;
      height: 100% !important;
      transform: none !important;
      z-index: 905 !important;
    }

    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #shorts-player video.html5-main-video,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-reel-video-renderer[is-active] video.html5-main-video {
      position: fixed !important;
      inset: 0 !important;
      top: 0 !important;
      left: 0 !important;
      width: 100% !important;
      height: 100% !important;
      max-width: 100% !important;
      max-height: 100% !important;
      object-fit: cover !important;
      background: #0c0c0e !important;
      display: block !important;
      visibility: visible !important;
      opacity: 1 !important;
      z-index: 910 !important;
    }

    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #shorts-player video.html5-main-video.sf-yt-wide,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-reel-video-renderer[is-active] video.sf-yt-wide {
      object-fit: contain !important;
    }

    /* Постер первого кадра Shorts никогда не перекрывает живое воспроизведение */
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #shorts-player .ytp-cued-thumbnail-overlay,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #shorts-player .ytp-cued-thumbnail-overlay-image,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #shorts-player .ytp-chrome-top,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #shorts-player .ytp-chrome-bottom,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #shorts-player .ytp-gradient-top,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #shorts-player .ytp-gradient-bottom,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #shorts-player .ytp-bezel,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #shorts-player .ytp-spinner {
      z-index: 1 !important;
      opacity: 0 !important;
      pointer-events: none !important;
    }

    /* Прячем нативные накладки Shorts 2025/2026 (оставляем их в DOM для кликов лайка/подписки/комментов) */
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-shorts-player-controls,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #experiment-overlay,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-reel-player-overlay-renderer-cow,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) yt-reel-player-overlay-view-model,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) yt-reel-metapanel-view-model,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) reel-action-bar-view-model,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #shorts-cinematic-container,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #cinematic-container,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-reel-player-overlay-renderer #actions,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-reel-player-overlay-renderer .overlay,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-reel-player-overlay-renderer #overlay,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-reel-player-overlay-renderer .metadata-container,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .ytp-shorts-title-channel,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #scrubber.ytd-reel-video-renderer,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-reel-player-header-renderer,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) .ytd-reel-player-overlay-renderer[id="metapanel"],
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) #anchored-panel,
    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-engagement-panel-section-list-renderer {
      opacity: 0.001 !important;
      pointer-events: none !important;
      position: fixed !important;
      left: -3000px !important;
      top: 0 !important;
      width: 440px !important;
      height: 820px !important;
      z-index: -1 !important;
    }

    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-reel-video-renderer:not([is-active]) {
      opacity: 0 !important;
      visibility: hidden !important;
      pointer-events: none !important;
    }

    html.sf-yt-shorts:not(.sf-yt-auth-page):not(.sf-yt-menu-open) ytd-reel-video-renderer[is-active] {
      width: 100% !important;
      height: 100% !important;
      max-width: 100% !important;
      max-height: 100% !important;
      margin: 0 !important;
      padding: 0 !important;
      transform: none !important;
    }

    ::-webkit-scrollbar,
    ::-webkit-scrollbar-button {
      width: 0 !important;
      height: 0 !important;
      display: none !important;
    }
  `;

  const CONTROLLER = `(() => {
    const KEY = '__SF_PLAYER__';
    if (window[KEY] && window[KEY].platform === 'youtube' && window[KEY].version === 3) {
      return window[KEY].status();
    }

    const NET = (window.__SF_YT_STORE__ = window.__SF_YT_STORE__ || {
      commentsByVideo: new Map(),
      relatedByVideo: new Map(),
      listeners: []
    });

    const S = {
      auto: false,
      mode: 'end',
      seconds: 10,
      muted: false,
      volume: 1,
      playbackRate: 1,
      userPaused: false,
      menuOpen: false,
      commentsOpen: false,
      commentsLoading: false,
      lastHudEmit: 0,
      lastCommentsHash: '',
      lastRelatedVideoId: '',
      lastVideoId: '',
      trackedVideoKey: '',
      trackedVideo: null,
      trackedMaxTime: 0,
      autoLockUntil: 0,
      intervalTimer: null
    };

    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

    function bridgeEmit(type, data) {
      try {
        window.postMessage({ __ttfBridge: true, payload: { type, data } }, '*');
      } catch {}
    }

    function cleanText(s) {
      return String(s || '').replace(/\\s+/g, ' ').trim();
    }

    function isAuthPage() {
      const h = (location.hostname || '').toLowerCase();
      return (
        h.includes('accounts.google.com') ||
        h.includes('consent.google.com') ||
        h.includes('consent.youtube.com') ||
        h.includes('myaccount.google.com')
      );
    }

    function isShortsPage() {
      return /^\\/shorts(?:\\/|$)/i.test(location.pathname || '');
    }

    function isWatchPage() {
      return /^\\/watch(?:\\/|$)/i.test(location.pathname || '') && new URLSearchParams(location.search).has('v');
    }

    function currentVideoId() {
      const sm = (location.pathname || '').match(/\\/shorts\\/([a-zA-Z0-9_-]{11})/);
      if (sm) return sm[1];
      const v = new URLSearchParams(location.search).get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      return '';
    }

    function activeShortsRenderer() {
      return (
        document.querySelector('ytd-reel-video-renderer[is-active]') ||
        document.querySelector('#carousel-player-slide ytd-reel-video-renderer-cow') ||
        document.querySelector('ytd-reel-video-renderer-cow') ||
        document.querySelector('ytd-reel-video-renderer')
      );
    }

    function activeVideo() {
      if (isShortsPage()) {
        const spVid = document.querySelector('#shorts-player video.html5-main-video, #shorts-player video');
        if (spVid) return spVid;
        const activeReel = activeShortsRenderer();
        if (activeReel) {
          const v = activeReel.querySelector('video.html5-main-video, video');
          if (v) return v;
        }
      }
      const watchVid = document.querySelector('#movie_player video.html5-main-video, ytd-watch-flexy video.html5-main-video');
      if (watchVid) return watchVid;
      const all = Array.from(document.querySelectorAll('video')).filter((v) => v.readyState >= 1 || v.src);
      return all.find((v) => !v.paused) || all[0] || null;
    }

    function detectLoggedIn() {
      if (isAuthPage()) return false;
      if (document.querySelector('#avatar-btn, button#avatar-btn, ytd-topbar-menu-button-renderer img[src*="ggpht"], ytd-topbar-menu-button-renderer img[src*="googleusercontent"]')) {
        return true;
      }
      if (document.querySelector('ytd-masthead a[href*="ServiceLogin"], #buttons a[href*="accounts.google.com"]')) {
        return false;
      }
      return null;
    }

    function detectAccountMeta() {
      let handle = '';
      let avatar = '';
      try {
        const cfg = window.ytcfg && window.ytcfg.data_;
        if (cfg) {
          if (cfg.ACTIVE_ACCOUNT_NAME) handle = String(cfg.ACTIVE_ACCOUNT_NAME);
        }
      } catch {}
      const avaImg = document.querySelector('#avatar-btn img, ytd-topbar-menu-button-renderer #img[src*="ggpht"], ytd-topbar-menu-button-renderer #img[src*="googleusercontent"]');
      if (avaImg) {
        avatar = avaImg.currentSrc || avaImg.src || '';
        if (!handle && avaImg.alt && !/аватар|avatar/i.test(avaImg.alt)) {
          handle = cleanText(avaImg.alt);
        }
      }
      return { handle, avatar };
    }

    function isInteractiveModalVisible() {
      if (isAuthPage()) return true;
      const consent = document.querySelector('ytd-consent-bump-v2-lightbox, tp-yt-paper-dialog[aria-modal="true"]');
      if (consent) {
        const r = consent.getBoundingClientRect();
        if (r.width > 160 && r.height > 140) {
          const txt = (consent.innerText || '').toLowerCase();
          if (/cookies|соглас|войти|sign in|подтверд|verify|confirm/i.test(txt)) return true;
        }
      }
      return false;
    }

    function updateLayoutClasses(video) {
      const auth = isAuthPage();
      const shorts = isShortsPage();
      const watch = isWatchPage();
      try {
        document.documentElement.classList.toggle('sf-yt-auth-page', auth);
        document.documentElement.classList.toggle('sf-yt-menu-open', Boolean(S.menuOpen));
        document.documentElement.classList.toggle('sf-yt-shorts', shorts && !auth && !S.menuOpen);
        document.documentElement.classList.toggle('sf-yt-watch', watch && !auth && !S.menuOpen);
      } catch {}
      if ((watch || shorts) && video && !S.menuOpen && !auth) {
        // Принудительно перекрываем инлайн-размеры и сдвиг YouTube (например top: -606px в Shorts)
        video.style.setProperty('width', '100%', 'important');
        video.style.setProperty('height', '100%', 'important');
        video.style.setProperty('left', '0px', 'important');
        video.style.setProperty('top', '0px', 'important');
        if (shorts && video.paused && !S.userPaused && video.readyState >= 2) {
          video.play().catch(() => {});
        }
      }
      if (watch) {
        const below = document.querySelector('ytd-watch-flexy #below');
        if (below && S.commentsOpen && !below.dataset.sfScrolled) {
          below.dataset.sfScrolled = '1';
          below.scrollTop = 580;
          below.dispatchEvent(new Event('scroll', { bubbles: true }));
        }
      }
      if (video && video.videoWidth && video.videoHeight) {
        video.classList.toggle('sf-yt-wide', video.videoWidth / video.videoHeight > 1.15);
      }
    }

    function handleAdsIfAny() {
      const player = document.querySelector('#movie_player');
      if (!player || !player.classList.contains('ad-showing')) return;
      const skip = player.querySelector('.ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern, button[class*="skip-ad"]');
      if (skip) {
        try { skip.click(); } catch {}
      }
    }

    function findLikeButton() {
      if (isShortsPage()) {
        const reel = activeShortsRenderer();
        if (!reel) return null;
        return reel.querySelector(
          '#like-button button, like-button-view-model button, button[aria-label*="нравится" i], button[aria-label*="like" i]'
        );
      }
      return document.querySelector(
        'ytd-watch-metadata like-button-view-model button, #segmented-like-button button, ytd-watch-metadata segmented-like-dislike-button-view-model button:first-of-type'
      );
    }

    function findSubscribeButton() {
      if (isShortsPage()) {
        const reel = activeShortsRenderer();
        if (!reel) return null;
        return reel.querySelector('ytd-subscribe-button-renderer button, yt-subscribe-button-view-model button, #subscribe-button button');
      }
      return document.querySelector('ytd-watch-metadata ytd-subscribe-button-renderer button, ytd-watch-metadata yt-subscribe-button-view-model button, ytd-watch-metadata #subscribe-button button');
    }

    function parseLikeCountFromButton(btn) {
      if (!btn) return '';
      const txt = cleanText(btn.textContent);
      if (txt && /\\d/.test(txt) && txt.length <= 16) return txt;
      const parent = btn.closest('#like-button, like-button-view-model, ytd-toggle-button-renderer');
      if (parent) {
        const sp = parent.querySelector('#text, .yt-spec-button-shape-with-label__label, span[role="text"]');
        const t = cleanText(sp && sp.textContent);
        if (t && /\\d/.test(t)) return t;
      }
      const aria = String(btn.getAttribute('aria-label') || '');
      const m = aria.match(/(\\d[\\d\\s,.]*(?:тыс\\.?|млн\\.?|[kKmM])?)/i);
      return m ? cleanText(m[1]) : '';
    }

    function rememberTotalText(vid, raw) {
      if (!vid || !raw) return '';
      const clean = cleanText(raw);
      if (!clean || !/\\d/.test(clean) || clean === '0') return ytBestTotalTextByVideo.get(vid) || '';
      const prev = ytBestTotalTextByVideo.get(vid) || '';
      if (!prev) {
        ytBestTotalTextByVideo.set(vid, clean);
        return clean;
      }
      const prevNum = parseYtLikeNum(prev);
      const nextNum = parseYtLikeNum(clean);
      // Никогда не затираем реальный общий счётчик (напр. "2,9 тыс.") маленьким числом подгруженных ("20")
      if (nextNum >= prevNum) {
        ytBestTotalTextByVideo.set(vid, clean);
        return clean;
      }
      return prev;
    }

    function readCommentCount() {
      const vid = currentVideoId();
      if (isShortsPage()) {
        const reel = activeShortsRenderer();
        if (reel) {
          const btn = reel.querySelector(
            '#comments-button button, #comments-button, reel-action-bar-view-model button[aria-label*="комент" i], reel-action-bar-view-model button[aria-label*="коммент" i], reel-action-bar-view-model button[aria-label*="comment" i]'
          );
          if (btn) {
            const label = btn.querySelector('.yt-spec-button-shape-with-label__label, span[role="text"], #text') || btn.closest('button-view-model');
            const t = cleanText(label && label.textContent);
            const m = t.match(/(\\d[\\d\\s,.]*(?:тыс\\.?|тис\\.?|млн\\.?|[kKmM])?)/i);
            if (m) return rememberTotalText(vid, m[1]);
          }
        }
      }
      const hdr = document.querySelector('ytd-comments-header-renderer #count .count-text, ytd-comments-header-renderer #count, ytd-comments-entry-point-header-renderer #comment-count');
      if (hdr) {
        const m = cleanText(hdr.textContent).match(/(\\d[\\d\\s,.]*(?:тыс\\.?|тис\\.?|млн\\.?|[kKmM])?)/i);
        if (m) return rememberTotalText(vid, m[1]);
      }
      const bestSaved = vid && ytBestTotalTextByVideo.get(vid);
      if (bestSaved) return bestSaved;
      const cached = vid && NET.commentsByVideo.get(vid);
      if (cached && cached.totalText) return rememberTotalText(vid, cached.totalText);
      if (cached && cached.items.length > 0) return String(cached.total || cached.items.length);
      return '0';
    }

    function scrapeRelatedFromDom() {
      if (!isWatchPage()) return [];
      const out = [];
      const seen = new Set();
      const curId = currentVideoId();
      const nodes = document.querySelectorAll('#secondary ytd-compact-video-renderer, #secondary yt-lockup-view-model, #related ytd-compact-video-renderer, #related yt-lockup-view-model');
      for (const card of nodes) {
        const link = card.querySelector('a#thumbnail[href], a[href*="/watch?v="], a[href*="/shorts/"]');
        if (!link) continue;
        const href = link.getAttribute('href') || '';
        const vm = href.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
        const sm = href.match(/\\/shorts\\/([a-zA-Z0-9_-]{11})/);
        const id = vm ? vm[1] : sm ? sm[1] : '';
        if (!id || id === curId || seen.has(id)) continue;
        seen.add(id);

        const titleEl = card.querySelector('#video-title, .yt-lockup-metadata-view-model__title, h3');
        const title = cleanText((titleEl && (titleEl.getAttribute('title') || titleEl.textContent)) || '');
        if (!title) continue;
        const chanEl = card.querySelector('ytd-channel-name #text, #channel-name #text, .yt-content-metadata-view-model__metadata-row span');
        const channel = cleanText(chanEl && chanEl.textContent);
        const durEl = card.querySelector('ytd-thumbnail-overlay-time-status-renderer #text, badge-shape .badge-shape-wiz__text, .yt-badge-shape__text');
        const img = card.querySelector('img[src*="ytimg.com"], img');
        const metaSpans = Array.from(card.querySelectorAll('#metadata-line span, .inline-metadata-item'))
          .map((s) => cleanText(s.textContent))
          .filter((s) => s && s !== '•' && s !== channel);

        out.push({
          id,
          url: sm ? 'https://www.youtube.com/shorts/' + id : 'https://www.youtube.com/watch?v=' + id,
          title: title.slice(0, 140),
          channel: channel.slice(0, 64),
          avatar: '',
          thumbnail: (img && img.src && !img.src.startsWith('data:')) ? img.src : ('https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'),
          duration: cleanText(durEl && durEl.textContent) || (sm ? 'Shorts' : ''),
          meta: metaSpans.slice(0, 2).join(' · '),
          isShort: Boolean(sm),
          isLive: false
        });
        if (out.length >= 30) break;
      }
      return out;
    }

    function maybeEmitRelated(videoId) {
      if (!videoId || !isWatchPage()) return;
      const domItems = scrapeRelatedFromDom();
      const apiItems = NET.relatedByVideo.get(videoId) || [];
      const items = domItems.length >= apiItems.length ? domItems : apiItems;
      if (items.length > 0 && S.lastRelatedVideoId !== videoId + ':' + items.length) {
        S.lastRelatedVideoId = videoId + ':' + items.length;
        bridgeEmit('yt-related', { videoId, items });
      }
    }

    function collectHud() {
      const video = activeVideo();
      updateLayoutClasses(video);
      handleAdsIfAny();

      const shorts = isShortsPage();
      const watch = isWatchPage();
      const videoId = currentVideoId();

      if (videoId && videoId !== S.lastVideoId) {
        S.lastVideoId = videoId;
        S.lastCommentsHash = '';
        if (S.commentsOpen) {
          S.commentsLoading = !NET.commentsByVideo.has(videoId);
          setTimeout(() => triggerCommentsLoad(), 300);
        }
      }

      let authorHandle = '';
      let authorName = '';
      let avatar = '';
      let desc = '';
      let music = '';

      if (shorts) {
        const reel = activeShortsRenderer();
        if (reel) {
          const chanLink = reel.querySelector(
            'ytd-channel-name a, a.yt-core-attributed-string__link[href^="/@"], a[href^="/@"]'
          );
          if (chanLink) {
            const href = chanLink.getAttribute('href') || '';
            const hm = href.match(/\\/@([^/?#]+)/);
            let rawH = hm ? hm[1] : cleanText(chanLink.textContent).replace(/^@/, '');
            try { rawH = decodeURIComponent(rawH); } catch {}
            authorHandle = rawH;
            authorName = cleanText(chanLink.textContent) || authorHandle;
          }
          const titleEl = reel.querySelector('h2.title, yt-formatted-string.title, .ytShortsVideoTitleViewModelShortsVideoTitle, h2');
          desc = cleanText(titleEl && titleEl.textContent);
          const ava = reel.querySelector('#channel-thumbnail img, yt-decorated-avatar-view-model img, img[src*="ggpht"]');
          if (ava) avatar = ava.currentSrc || ava.src || '';
          const soundEl = reel.querySelector('reel-sound-metadata-view-model, a[href*="/source/"]');
          if (soundEl) music = cleanText(soundEl.textContent).slice(0, 80);
        }
      } else if (watch) {
        const titleEl = document.querySelector('ytd-watch-metadata h1 yt-formatted-string, h1.ytd-watch-metadata');
        desc = cleanText(titleEl && titleEl.textContent) || cleanText(document.title.replace(/\\s*-\\s*YouTube$/i, ''));
        const chanEl = document.querySelector('ytd-watch-metadata ytd-channel-name a, ytd-video-owner-renderer ytd-channel-name a');
        if (chanEl) {
          authorName = cleanText(chanEl.textContent);
          const hm = (chanEl.getAttribute('href') || '').match(/\\/@([^/?#]+)/);
          let rawH = hm ? hm[1] : '';
          try { rawH = decodeURIComponent(rawH); } catch {}
          authorHandle = rawH;
        }
        const ava = document.querySelector('ytd-video-owner-renderer #avatar img, ytd-watch-metadata #avatar img');
        if (ava) avatar = ava.currentSrc || ava.src || '';
      }

      const likeBtn = findLikeButton();
      const liked = Boolean(likeBtn && likeBtn.getAttribute('aria-pressed') === 'true');
      const likesText = parseLikeCountFromButton(likeBtn) || '0';

      const subBtn = findSubscribeButton();
      const subText = cleanText(subBtn && subBtn.textContent).toLowerCase();
      const subRenderer = subBtn && subBtn.closest('ytd-subscribe-button-renderer');
      const subscribed = Boolean(
        (subRenderer && subRenderer.hasAttribute('subscribed')) ||
        /подписаны|subscribed|отписаться|unsubscribe/.test(subText)
      );

      const acct = detectAccountMeta();
      const isLandscape = Boolean(
        watch && (!video || !video.videoWidth || !video.videoHeight || video.videoWidth >= video.videoHeight * 0.92)
      );

      if (watch && videoId) maybeEmitRelated(videoId);

      return {
        ok: true,
        platform: 'youtube',
        contentType: shorts ? 'shorts' : watch ? 'watch' : 'browse',
        isShort: shorts,
        isLandscape,
        videoId,
        videoUrl: videoId
          ? shorts
            ? 'https://www.youtube.com/shorts/' + videoId
            : 'https://www.youtube.com/watch?v=' + videoId
          : location.href,
        authorHandle,
        authorName: authorName || authorHandle || 'YouTube',
        avatar,
        desc,
        music,
        likesText,
        liked,
        commentsText: readCommentCount(),
        reposted: subscribed,
        subscribed,
        playing: Boolean(video && !video.paused && !video.ended),
        currentTime: video ? Number(video.currentTime || 0) : 0,
        duration: video && Number.isFinite(video.duration) ? Number(video.duration) : 0,
        loggedIn: detectLoggedIn(),
        accountHandle: acct.handle,
        accountAvatar: acct.avatar,
        interactiveModal: isInteractiveModalVisible()
      };
    }

    function emitHud(force) {
      const now = Date.now();
      if (!force && now - S.lastHudEmit < 260) return;
      S.lastHudEmit = now;
      bridgeEmit('hud', collectHud());
    }

    function applyVolume() {
      const targetVol = clamp(Number(S.volume), 0, 1);
      const shouldMute = S.muted || targetVol <= 0.001;
      const active = activeVideo();
      for (const v of document.querySelectorAll('video')) {
        const isAct = v === active;
        const wantMute = !isAct || shouldMute;
        if (Math.abs(v.volume - targetVol) > 0.015) {
          try { v.volume = targetVol; } catch {}
        }
        if (v.muted !== wantMute) {
          try { v.muted = wantMute; } catch {}
        }
      }
    }

    function applyPlaybackRate() {
      const rate = clamp(Number(S.playbackRate) || 1, 0.25, 4);
      const v = activeVideo();
      if (v && Math.abs(v.playbackRate - rate) > 0.01) {
        try { v.playbackRate = rate; } catch {}
      }
    }

    function togglePlay() {
      const v = activeVideo();
      if (!v) return null;
      if (v.paused) {
        S.userPaused = false;
        applyVolume();
        v.play().catch(() => {});
        emitHud(true);
        return true;
      }
      S.userPaused = true;
      v.pause();
      emitHud(true);
      return false;
    }

    function setPaused(paused) {
      S.userPaused = Boolean(paused);
      const vids = document.querySelectorAll('video');
      if (paused) {
        for (const v of vids) {
          try { v.pause(); } catch {}
        }
      } else {
        const v = activeVideo();
        if (v) {
          applyVolume();
          v.play().catch(() => {});
        }
      }
      emitHud(true);
      return true;
    }

    function seekTo(ratio) {
      const v = activeVideo();
      if (!v || !Number.isFinite(v.duration) || v.duration <= 0) return false;
      v.currentTime = clamp(Number(ratio) || 0, 0, 1) * v.duration;
      emitHud(true);
      return true;
    }

    function navSnapshot() {
      return {
        videoId: currentVideoId(),
        scrollTop: Math.round(window.scrollY || 0)
      };
    }

    function go(step) {
      const dir = step < 0 ? -1 : 1;
      if (isShortsPage()) {
        S.userPaused = false;
        const btn = document.querySelector(
          dir > 0
            ? '#navigation-button-down button, button[aria-label*="Следующее" i], button[aria-label*="Наступне" i], button[aria-label*="Next" i]'
            : '#navigation-button-up button, button[aria-label*="Предыдущее" i], button[aria-label*="Попереднє" i], button[aria-label*="Previous" i]'
        );
        if (btn) {
          try { btn.click(); } catch {}
          setTimeout(() => { applyVolume(); emitHud(true); }, 320);
          return 'ok';
        }
        try {
          const key = dir > 0 ? 'ArrowDown' : 'ArrowUp';
          const code = dir > 0 ? 40 : 38;
          document.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, keyCode: code, which: code, bubbles: true }));
        } catch {}
        const scroller = document.querySelector('ytd-shorts-carousel, #shorts-inner-container, ytd-shorts');
        if (scroller) {
          scroller.scrollBy({ top: dir * window.innerHeight, behavior: 'smooth' });
          setTimeout(() => { applyVolume(); emitHud(true); }, 350);
          return 'ok';
        }
        return 'none';
      }

      if (isWatchPage()) {
        if (dir < 0) {
          history.back();
          return 'ok';
        }
        const nextBtn = document.querySelector('.ytp-next-button');
        if (nextBtn && nextBtn.href) {
          location.href = nextBtn.href;
          return 'ok';
        }
        const rel = scrapeRelatedFromDom();
        if (rel.length > 0) {
          location.href = rel[0].url;
          return 'ok';
        }
      }
      return 'none';
    }

    function toggleLike() {
      const btn = findLikeButton();
      if (!btn) return { ok: false, loginRequired: detectLoggedIn() === false };
      if (detectLoggedIn() === false) return { ok: false, loginRequired: true };
      const before = btn.getAttribute('aria-pressed') === 'true';
      try { btn.click(); } catch {}
      setTimeout(() => emitHud(true), 240);
      return { ok: true, liked: !before, likesText: parseLikeCountFromButton(btn) };
    }

    function toggleSubscribe() {
      const btn = findSubscribeButton();
      if (!btn) return { ok: false, loginRequired: detectLoggedIn() === false };
      if (detectLoggedIn() === false) return { ok: false, loginRequired: true };
      const before = collectHud().subscribed;
      try { btn.click(); } catch {}
      setTimeout(() => emitHud(true), 280);
      return { ok: true, subscribed: !before, reposted: !before };
    }

    /* ─── Комментарии YouTube: прямой Innertube /youtubei/v1/next + DOM ─── */

    const ytContinuationByVideo = new Map();
    const ytBestTotalTextByVideo = new Map();
    const ytRepliesTokenByCid = new Map();
    const ytRepliesByCid = new Map();
    let ytCommentFetchInFlight = '';

    function getInnertubeCreds() {
      try {
        const cfg = window.ytcfg && (window.ytcfg.data_ || (typeof window.ytcfg.get === 'function' ? {
          INNERTUBE_API_KEY: window.ytcfg.get('INNERTUBE_API_KEY'),
          INNERTUBE_CONTEXT: window.ytcfg.get('INNERTUBE_CONTEXT')
        } : null));
        if (cfg && cfg.INNERTUBE_API_KEY && cfg.INNERTUBE_CONTEXT) {
          return { apiKey: cfg.INNERTUBE_API_KEY, context: cfg.INNERTUBE_CONTEXT };
        }
      } catch {}
      return null;
    }

    function readRuns(obj) {
      if (!obj) return '';
      if (typeof obj === 'string') return obj;
      if (obj.simpleText) return String(obj.simpleText);
      if (obj.content) return String(obj.content);
      if (Array.isArray(obj.runs)) return obj.runs.map((r) => (r && r.text) || '').join('');
      return '';
    }

    function parseYtLikeNum(txt) {
      const s = String(txt || '').trim().toLowerCase().replace(/\\s+/g, '');
      if (!s) return 0;
      const m = s.match(/([\\d.,]+)(тыс|тис|k|млн|m)?/);
      if (!m) return 0;
      const n = parseFloat(m[1].replace(',', '.'));
      if (!Number.isFinite(n)) return 0;
      if (m[2] === 'тыс' || m[2] === 'тис' || m[2] === 'k') return Math.round(n * 1000);
      if (m[2] === 'млн' || m[2] === 'm') return Math.round(n * 1000000);
      return Math.round(n);
    }

    function findCommentsContinuationToken(root) {
      if (!root || typeof root !== 'object') return { token: '', totalText: '' };
      let token = '';
      let totalText = '';
      const stack = [root];
      let steps = 0;
      while (stack.length && steps < 11000) {
        const cur = stack.pop();
        steps++;
        if (!cur || typeof cur !== 'object') continue;

        if (cur.commentsEntryPointHeaderRenderer && cur.commentsEntryPointHeaderRenderer.commentCount) {
          const c = cleanText(readRuns(cur.commentsEntryPointHeaderRenderer.commentCount));
          if (c && /\\d/.test(c)) totalText = c;
        }
        if (cur.commentsHeaderRenderer) {
          const rawC = readRuns(cur.commentsHeaderRenderer.countText || cur.commentsHeaderRenderer.commentsCount);
          const m = cleanText(rawC).match(/(\\d[\\d\\s,.]*(?:тыс\\.?|тис\\.?|млн\\.?|[kKmM])?)/i);
          if (m) totalText = cleanText(m[1]);
        }
        if (cur.engagementPanelTitleHeaderRenderer && cur.engagementPanelTitleHeaderRenderer.contextualInfo) {
          const ci = cleanText(readRuns(cur.engagementPanelTitleHeaderRenderer.contextualInfo));
          if (ci && /\\d/.test(ci) && !totalText) totalText = ci;
        }
        if (!token && cur.itemSectionRenderer && cur.itemSectionRenderer.sectionIdentifier === 'comment-item-section') {
          const conts = cur.itemSectionRenderer.contents || [];
          for (const c of conts) {
            const t = c && c.continuationItemRenderer && c.continuationItemRenderer.continuationEndpoint &&
              c.continuationItemRenderer.continuationEndpoint.continuationCommand &&
              c.continuationItemRenderer.continuationEndpoint.continuationCommand.token;
            if (t) { token = t; break; }
          }
        }
        if (cur.engagementPanelSectionListRenderer && cur.engagementPanelSectionListRenderer.panelIdentifier === 'engagement-panel-comments-section') {
          const hdr = cur.engagementPanelSectionListRenderer.header && cur.engagementPanelSectionListRenderer.header.engagementPanelTitleHeaderRenderer;
          if (hdr && hdr.contextualInfo) {
            const ci = cleanText(readRuns(hdr.contextualInfo));
            if (ci && /\\d/.test(ci)) totalText = ci;
          }
          if (!token) {
            const sub = [cur.engagementPanelSectionListRenderer.content];
            while (sub.length) {
              const x = sub.pop();
              if (!x || typeof x !== 'object') continue;
              if (x.continuationCommand && x.continuationCommand.token) {
                token = x.continuationCommand.token;
                break;
              }
              if (Array.isArray(x)) for (const e of x) sub.push(e);
              else for (const k of Object.keys(x)) if (x[k] && typeof x[k] === 'object') sub.push(x[k]);
            }
          }
        }

        if (token && totalText) return { token, totalText };

        if (Array.isArray(cur)) {
          for (let i = cur.length - 1; i >= 0; i--) stack.push(cur[i]);
        } else {
          for (const k of Object.keys(cur)) {
            if (k === 'responseContext' || k === 'trackingParams') continue;
            if (cur[k] && typeof cur[k] === 'object') stack.push(cur[k]);
          }
        }
      }
      return { token, totalText };
    }

    function parseInnertubeCommentsResponse(data, vid, isRepliesForCid) {
      if (!data || typeof data !== 'object') return { items: [], nextToken: '', totalText: '' };
      const items = [];
      let nextToken = '';
      let totalText = '';

      // 1) Токен следующей страницы ВСЕГДА берём только с верхнего уровня continuationItems (НЕ из replies!)
      const endpoints = Array.isArray(data.onResponseReceivedEndpoints) ? data.onResponseReceivedEndpoints : [];
      for (const ep of endpoints) {
        const list =
          (ep && ep.reloadContinuationItemsCommand && ep.reloadContinuationItemsCommand.continuationItems) ||
          (ep && ep.appendContinuationItemsAction && ep.appendContinuationItemsAction.continuationItems) ||
          [];
        for (const entry of list) {
          if (entry && entry.commentsHeaderRenderer) {
            const rawC = readRuns(entry.commentsHeaderRenderer.countText || entry.commentsHeaderRenderer.commentsCount);
            const m = cleanText(rawC).match(/(\\d[\\d\\s,.]*(?:тыс\\.?|тис\\.?|млн\\.?|[kKmM])?)/i);
            if (m) totalText = cleanText(m[1]);
          }
          if (entry && entry.continuationItemRenderer) {
            const cEp = entry.continuationItemRenderer.continuationEndpoint ||
              (entry.continuationItemRenderer.button && entry.continuationItemRenderer.button.buttonRenderer && entry.continuationItemRenderer.button.buttonRenderer.command);
            const tok = cEp && cEp.continuationCommand && cEp.continuationCommand.token;
            if (tok) nextToken = String(tok);
          }
        }
      }

      // 2) Собираем reply tokens из commentThreadRenderer и классические commentRenderer
      const replyTokensByCid = new Map();
      const stack = [data];
      let steps = 0;
      while (stack.length && steps < 9000) {
        const cur = stack.pop();
        steps++;
        if (!cur || typeof cur !== 'object') continue;

        if (!totalText && cur.commentsHeaderRenderer) {
          const rawC = readRuns(cur.commentsHeaderRenderer.countText || cur.commentsHeaderRenderer.commentsCount);
          const m = cleanText(rawC).match(/(\\d[\\d\\s,.]*(?:тыс\\.?|тис\\.?|млн\\.?|[kKmM])?)/i);
          if (m) totalText = cleanText(m[1]);
        }
        if (cur.commentThreadRenderer) {
          const th = cur.commentThreadRenderer;
          const cid =
            (th.commentViewModel && th.commentViewModel.commentViewModel && th.commentViewModel.commentViewModel.commentId) ||
            (th.comment && th.comment.commentRenderer && th.comment.commentRenderer.commentId) || '';
          const repCont = th.replies && th.replies.commentRepliesRenderer && Array.isArray(th.replies.commentRepliesRenderer.contents)
            ? th.replies.commentRepliesRenderer.contents[0]
            : null;
          const repTok = repCont && repCont.continuationItemRenderer &&
            repCont.continuationItemRenderer.continuationEndpoint &&
            repCont.continuationItemRenderer.continuationEndpoint.continuationCommand &&
            repCont.continuationItemRenderer.continuationEndpoint.continuationCommand.token;
          if (cid && repTok) replyTokensByCid.set(String(cid), String(repTok));
        }
        if (cur.commentRenderer && cur.commentRenderer.commentId) {
          const c = cur.commentRenderer;
          const cid = String(c.commentId);
          const text = readRuns(c.contentText).trim();
          if (text) {
            const authName = readRuns(c.authorText).replace(/^@/, '').trim();
            const thumbs = c.authorThumbnail && Array.isArray(c.authorThumbnail.thumbnails) ? c.authorThumbnail.thumbnails : [];
            const likeTxt = readRuns(c.voteCount);
            items.push({
              cid,
              awemeId: vid,
              text,
              timeText: readRuns(c.publishedTimeText),
              createTime: 0,
              diggCount: parseYtLikeNum(likeTxt),
              diggText: likeTxt,
              userDigged: Boolean(c.isLiked),
              replyCount: Number(c.replyCount || 0),
              hasMoreReplies: Boolean(replyTokensByCid.get(cid) || c.replyCount > 0),
              isAuthorDigged: Boolean(c.actionButtons && c.actionButtons.commentActionButtonsRenderer && c.actionButtons.commentActionButtonsRenderer.creatorHeart),
              labelText: c.authorIsChannelOwner ? 'Автор' : (c.pinnedCommentBadge ? 'Закреплён' : ''),
              authorName: authName || 'Пользователь',
              authorHandle: authName,
              avatar: thumbs.length ? thumbs[thumbs.length - 1].url : '',
              images: [],
              sticker: null,
              source: 'api'
            });
          }
          continue;
        }
        if (Array.isArray(cur)) {
          for (let i = cur.length - 1; i >= 0; i--) stack.push(cur[i]);
        } else {
          for (const k of Object.keys(cur)) {
            if (k === 'responseContext' || k === 'trackingParams') continue;
            if (cur[k] && typeof cur[k] === 'object') stack.push(cur[k]);
          }
        }
      }

      // Современный YouTube 2025/2026: commentEntityPayload
      const mutations =
        data.frameworkUpdates &&
        data.frameworkUpdates.entityBatchUpdate &&
        Array.isArray(data.frameworkUpdates.entityBatchUpdate.mutations)
          ? data.frameworkUpdates.entityBatchUpdate.mutations
          : [];
      for (const mut of mutations) {
        const p = mut && mut.payload && mut.payload.commentEntityPayload;
        if (!p || !p.properties) continue;
        const cid = String(p.properties.commentId || mut.entityKey || '');
        const text = String((p.properties.content && p.properties.content.content) || '').trim();
        if (!cid || !text) continue;
        const auth = p.author || {};
        const tb = p.toolbar || {};
        const handle = String(auth.displayName || '').replace(/^@/, '').trim();
        const repTok = replyTokensByCid.get(cid);
        if (repTok) ytRepliesTokenByCid.set(cid, repTok);
        const repCnt = parseYtLikeNum(tb.replyCount || '');
        items.push({
          cid,
          awemeId: vid,
          text,
          timeText: String(p.properties.publishedTime || ''),
          createTime: 0,
          diggCount: parseYtLikeNum(tb.likeCountNotliked || tb.likeCountLiked || ''),
          diggText: String(tb.likeCountNotliked || '').trim(),
          userDigged: false,
          replyCount: repCnt,
          hasMoreReplies: Boolean(repTok || repCnt > 0),
          isAuthorDigged: Boolean(tb.heartActiveTooltip),
          labelText: auth.isCreator ? 'Автор' : '',
          authorName: handle || 'Пользователь',
          authorHandle: handle,
          avatar: String(auth.avatarThumbnailUrl || ''),
          images: [],
          sticker: null,
          source: 'api'
        });
      }

      if (isRepliesForCid) {
        if (items.length) ytRepliesByCid.set(isRepliesForCid, items);
        return { items, nextToken, totalText };
      }

      if (vid && totalText) {
        totalText = rememberTotalText(vid, totalText);
      }
      if (vid && items.length > 0) {
        const prev = NET.commentsByVideo.get(vid) || { items: [], hasMore: false, total: 0, totalText: '', loaded: false };
        const map = new Map(prev.items.map((x) => [x.cid, x]));
        for (const c of items) {
          const old = map.get(c.cid);
          map.set(c.cid, old ? { ...old, ...c } : c);
        }
        const bestTotal = rememberTotalText(vid, totalText || prev.totalText || '');
        NET.commentsByVideo.set(vid, {
          items: Array.from(map.values()),
          hasMore: Boolean(nextToken),
          total: Math.max(prev.total || 0, map.size),
          totalText: bestTotal,
          loaded: true
        });
      }
      if (vid) {
        if (nextToken) ytContinuationByVideo.set(vid, nextToken);
        else ytContinuationByVideo.delete(vid);
      }
      return { items, nextToken, totalText };
    }

    async function fetchCommentsViaInnertube(vid, continuationToken) {
      if (!vid) return false;
      const creds = getInnertubeCreds();
      if (!creds) return false;
      const reqKey = vid + ':' + (continuationToken || 'init');
      if (ytCommentFetchInFlight === reqKey) return false;
      ytCommentFetchInFlight = reqKey;
      try {
        let token = continuationToken || '';
        let totalText = '';

        if (!token) {
          // 1) Пробуем сначала из window.ytInitialData (если видео совпадает)
          const initData = window.ytInitialData;
          if (initData && JSON.stringify(initData.currentVideoEndpoint || '').includes(vid)) {
            const found = findCommentsContinuationToken(initData);
            token = found.token;
            totalText = found.totalText;
          }
          // 2) Иначе запрашиваем свежий /youtubei/v1/next для этого videoId (работает и на SPA-переходах и на Shorts!)
          if (!token) {
            const nextRes = await fetch('/youtubei/v1/next?key=' + encodeURIComponent(creds.apiKey), {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ context: creds.context, videoId: vid })
            });
            if (nextRes && nextRes.ok) {
              const nextJson = await nextRes.json();
              const found = findCommentsContinuationToken(nextJson);
              token = found.token;
              totalText = found.totalText;
            }
          }
        }

        if (!token) {
          S.commentsLoading = false;
          emitComments(true);
          return false;
        }

        const comRes = await fetch('/youtubei/v1/next?key=' + encodeURIComponent(creds.apiKey), {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ context: creds.context, continuation: token })
        });
        if (!comRes || !comRes.ok) return false;
        const comJson = await comRes.json();
        const parsed = parseInnertubeCommentsResponse(comJson, vid, null);
        if (totalText) {
          const best = rememberTotalText(vid, totalText);
          if (NET.commentsByVideo.has(vid)) {
            NET.commentsByVideo.get(vid).totalText = best;
          }
        }
        S.commentsLoading = false;
        emitComments(true);
        emitHud(true);
        return parsed.items.length > 0;
      } catch {
        S.commentsLoading = false;
        return false;
      } finally {
        if (ytCommentFetchInFlight === reqKey) ytCommentFetchInFlight = '';
      }
    }

    function getCommentsRoot() {
      if (isShortsPage()) {
        return document.querySelector('ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-comments-section"], ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"]');
      }
      return document.querySelector('ytd-comments#comments');
    }

    function triggerCommentsLoad() {
      const vid = currentVideoId();
      if (vid) {
        fetchCommentsViaInnertube(vid, '').catch(() => {});
      }
      if (isShortsPage()) {
        const panel = getCommentsRoot();
        const expanded = panel && panel.getAttribute('visibility') === 'ENGAGEMENT_PANEL_VISIBILITY_EXPANDED';
        if (!expanded) {
          const reel = activeShortsRenderer();
          const btn = reel && reel.querySelector(
            '#comments-button button, reel-action-bar-view-model button[aria-label*="комент" i], reel-action-bar-view-model button[aria-label*="коммент" i], reel-action-bar-view-model button[aria-label*="comment" i]'
          );
          if (btn) try { btn.click(); } catch {}
        }
        return true;
      }
      return true;
    }

    function scrapeCommentsFromDom(vid) {
      const root = getCommentsRoot() || document;
      const threads = root.querySelectorAll('ytd-comment-thread-renderer');
      const out = [];
      threads.forEach((th, idx) => {
        const main = th.querySelector('#comment, ytd-comment-view-model, ytd-comment-renderer');
        if (!main) return;
        const textEl = main.querySelector('#content-text');
        const text = cleanText(textEl && textEl.textContent);
        if (!text) return;

        const authEl = main.querySelector('#author-text, a#author-text');
        const authorRaw = cleanText(authEl && authEl.textContent);
        const authorHandle = authorRaw.replace(/^@/, '');
        const avaImg = main.querySelector('#author-thumbnail img, yt-img-shadow img, img[src*="ggpht"]');
        const timeEl = main.querySelector('#published-time-text a, .published-time-text a, #published-time-text');
        const likeCountEl = main.querySelector('#vote-count-middle');
        const likeBtn = main.querySelector('#like-button button');
        const liked = Boolean(likeBtn && likeBtn.getAttribute('aria-pressed') === 'true');
        const diggText = cleanText(likeCountEl && likeCountEl.textContent);
        const creatorHeart = Boolean(main.querySelector('#creator-heart-button, ytd-creator-heart-renderer'));
        const isPinned = Boolean(main.querySelector('#pinned-comment-badge'));
        const isAuthor = Boolean(main.querySelector('ytd-author-comment-badge-renderer[creator]'));

        const moreRepBtn = th.querySelector('#more-replies button, #more-replies-sub-thread button');
        let replyCount = 0;
        if (moreRepBtn) {
          const m = cleanText(moreRepBtn.textContent).match(/(\\d+)/);
          if (m) replyCount = Number(m[1]) || 1;
        }

        const replyModels = th.querySelectorAll('#replies ytd-comment-view-model, #replies ytd-comment-renderer');
        const replies = [];
        replyModels.forEach((rm, rIdx) => {
          const rt = cleanText(rm.querySelector('#content-text') && rm.querySelector('#content-text').textContent);
          if (!rt) return;
          const ra = cleanText(rm.querySelector('#author-text') && rm.querySelector('#author-text').textContent).replace(/^@/, '');
          const rAva = rm.querySelector('#author-thumbnail img, img[src*="ggpht"]');
          const rTime = rm.querySelector('#published-time-text a, .published-time-text a');
          replies.push({
            cid: 'ytr_' + idx + '_' + rIdx,
            authorName: ra || 'Пользователь',
            authorHandle: ra,
            avatar: rAva ? rAva.currentSrc || rAva.src || '' : '',
            text: rt,
            timeText: cleanText(rTime && rTime.textContent),
            createTime: 0,
            images: [],
            sticker: null
          });
        });

        out.push({
          cid: 'ytdom_' + vid + '_' + idx + '_' + authorHandle.slice(0, 12),
          awemeId: vid,
          domIndex: idx,
          text,
          timeText: cleanText(timeEl && timeEl.textContent),
          createTime: 0,
          diggCount: parseInt(diggText.replace(/[^\\d]/g, ''), 10) || 0,
          diggText,
          userDigged: liked,
          replyCount: Math.max(replyCount, replies.length),
          hasMoreReplies: Boolean(moreRepBtn && replies.length === 0),
          replies,
          isAuthorDigged: creatorHeart,
          labelText: isPinned ? 'Закреплён' : isAuthor ? 'Автор' : '',
          authorName: authorHandle || 'Пользователь',
          authorHandle,
          avatar: avaImg ? avaImg.currentSrc || avaImg.src || '' : '',
          images: [],
          sticker: null,
          source: 'dom'
        });
      });
      return out;
    }

    function getComments() {
      const hud = collectHud();
      const vid = hud.videoId;
      const domItems = scrapeCommentsFromDom(vid);
      const apiPack = vid ? NET.commentsByVideo.get(vid) : null;
      const apiItems = apiPack && Array.isArray(apiPack.items) ? apiPack.items : [];

      const merged = [];
      const seen = new Set();
      for (const c of [...apiItems, ...domItems]) {
        const fp = ((c.authorHandle || c.authorName || '') + '|' + (c.text || '').slice(0, 64)).toLowerCase();
        if (seen.has(fp)) continue;
        seen.add(fp);
        const extraReplies = (c.cid && ytRepliesByCid.get(c.cid)) || c.replies || [];
        merged.push({ ...c, replies: extraReplies });
      }

      const hasMoreTok = Boolean(vid && ytContinuationByVideo.get(vid));
      const hasContinuation = Boolean(
        hasMoreTok || (getCommentsRoot() || document).querySelector('ytd-continuation-item-renderer')
      );

      return {
        platform: 'youtube',
        videoId: vid,
        videoUrl: hud.videoUrl,
        authorHandle: hud.authorHandle,
        authorName: hud.authorName,
        desc: hud.desc,
        totalText: hud.commentsText && hud.commentsText !== '0' ? hud.commentsText : String(merged.length),
        loggedIn: hud.loggedIn,
        canComment: hud.loggedIn !== false,
        loading: S.commentsLoading && merged.length === 0,
        hasMore: hasContinuation,
        comments: merged
      };
    }

    function emitComments(force) {
      if (!S.commentsOpen && !force) return;
      const data = getComments();
      const hash = data.videoId + '|' + data.comments.length + '|' + data.loading + '|' +
        data.comments.slice(0, 15).map((c) => c.cid + ':' + c.userDigged + ':' + (c.replies ? c.replies.length : 0)).join(',');
      if (!force && hash === S.lastCommentsHash) return;
      S.lastCommentsHash = hash;
      bridgeEmit('comments', data);
    }

    function setCommentsTracking(open) {
      S.commentsOpen = Boolean(open);
      if (S.commentsOpen) {
        S.commentsLoading = true;
        triggerCommentsLoad();
      }
      return true;
    }

    async function loadMoreComments() {
      const vid = currentVideoId();
      const tok = vid && ytContinuationByVideo.get(vid);
      if (vid && tok) {
        ytContinuationByVideo.delete(vid);
        await fetchCommentsViaInnertube(vid, tok);
        return getComments();
      }
      const root = getCommentsRoot();
      if (isShortsPage() && root) {
        const sc = root.querySelector('#contents, ytd-item-section-renderer #contents') || root;
        sc.scrollTop = sc.scrollHeight;
      }
      setTimeout(() => emitComments(true), 800);
      return getComments();
    }

    function findThread(action) {
      const root = getCommentsRoot() || document;
      const threads = root.querySelectorAll('ytd-comment-thread-renderer');
      if (!action) return null;
      const want = cleanText(action.text || '').toLowerCase().slice(0, 48);
      for (let i = 0; i < threads.length; i++) {
        const txt = cleanText(threads[i].querySelector('#content-text') && threads[i].querySelector('#content-text').textContent).toLowerCase();
        if (want && txt.includes(want)) return threads[i];
      }
      if (Number.isInteger(action.index) && threads[action.index]) return threads[action.index];
      return null;
    }

    function likeComment(action) {
      const th = findThread(action);
      if (!th) return { ok: false };
      const btn = th.querySelector('#comment #like-button button, ytd-comment-view-model #like-button button');
      if (!btn) return { ok: false };
      try { btn.click(); } catch {}
      setTimeout(() => emitComments(true), 360);
      return { ok: true };
    }

    async function expandReplies(action) {
      const cid = action && action.cid ? String(action.cid) : '';
      const repTok = cid && ytRepliesTokenByCid.get(cid);
      const creds = getInnertubeCreds();
      if (cid && repTok && creds) {
        try {
          const res = await fetch('/youtubei/v1/next?key=' + encodeURIComponent(creds.apiKey), {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ context: creds.context, continuation: repTok })
          });
          if (res && res.ok) {
            const json = await res.json();
            parseInnertubeCommentsResponse(json, currentVideoId(), cid);
            emitComments(true);
            return { ok: true };
          }
        } catch {}
      }
      const th = findThread(action);
      if (!th) return { ok: false };
      const btn = th.querySelector('#more-replies button, #more-replies-sub-thread button');
      if (!btn) return { ok: false };
      try { btn.click(); } catch {}
      setTimeout(() => emitComments(true), 800);
      return { ok: true };
    }

    async function postComment(text, replyTo) {
      if (detectLoggedIn() === false) return { ok: false, loginRequired: true };
      triggerCommentsLoad();
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      await sleep(220);

      let scope = getCommentsRoot() || document;
      if (replyTo) {
        const th = findThread(replyTo);
        if (th) {
          const repBtn = th.querySelector('#reply-button-end button');
          if (repBtn) {
            try { repBtn.click(); } catch {}
            await sleep(240);
          }
          scope = th;
        }
      } else {
        const ph = scope.querySelector('#simplebox-placeholder, ytd-comment-simplebox-renderer #placeholder-area');
        if (ph) {
          try { ph.click(); } catch {}
          await sleep(240);
        }
      }

      const editor = scope.querySelector('#contenteditable-root[contenteditable="true"], #contenteditable-root');
      if (!editor) return { ok: false, loginRequired: detectLoggedIn() === false };

      try {
        editor.focus();
        editor.textContent = text;
        editor.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
      } catch {}

      await sleep(220);
      const submit = scope.querySelector('#submit-button button, ytd-button-renderer#submit-button button');
      if (!submit || submit.disabled) return { ok: false };
      try { submit.click(); } catch {}
      setTimeout(() => emitComments(true), 950);
      return { ok: true };
    }

    function openLogin() {
      location.href = 'https://accounts.google.com/ServiceLogin?service=youtube&hl=ru&continue=' + encodeURIComponent(location.href);
      return true;
    }

    function startIntervalAuto() {
      clearInterval(S.intervalTimer);
      S.intervalTimer = null;
      if (S.auto && S.mode === 'interval') {
        S.intervalTimer = setInterval(() => {
          if (!S.menuOpen && !isInteractiveModalVisible()) bridgeEmit('auto-next', { reason: 'interval' });
        }, clamp(S.seconds, 3, 120) * 1000);
      }
    }

    function checkAutoEnd() {
      if (!S.auto || S.mode !== 'end' || S.menuOpen || isInteractiveModalVisible()) return;
      const v = activeVideo();
      if (!v || v.paused || !Number.isFinite(v.duration) || v.duration < 1.2) return;
      const key = currentVideoId();
      if (key !== S.trackedVideoKey || v !== S.trackedVideo) {
        S.trackedVideoKey = key;
        S.trackedVideo = v;
        S.trackedMaxTime = 0;
        return;
      }
      const cur = v.currentTime;
      const dur = v.duration;
      if (S.trackedMaxTime >= dur - 1.0 && cur < 0.7 && Date.now() > S.autoLockUntil) {
        S.autoLockUntil = Date.now() + 2000;
        bridgeEmit('auto-next', { reason: 'loop' });
        return;
      }
      if (cur > S.trackedMaxTime) S.trackedMaxTime = cur;
      if (dur - cur <= 0.35 && S.trackedMaxTime > 0.8 && Date.now() > S.autoLockUntil) {
        S.autoLockUntil = Date.now() + 2000;
        bridgeEmit('auto-next', { reason: 'end' });
      }
    }

    function configure(cfg) {
      if (cfg && typeof cfg === 'object') {
        if (typeof cfg.auto === 'boolean') S.auto = cfg.auto;
        if (cfg.mode === 'end' || cfg.mode === 'interval') S.mode = cfg.mode;
        if (cfg.seconds != null && Number.isFinite(Number(cfg.seconds))) S.seconds = clamp(Number(cfg.seconds), 3, 120);
        if (typeof cfg.muted === 'boolean') S.muted = cfg.muted;
        if (cfg.volume != null && Number.isFinite(Number(cfg.volume))) S.volume = clamp(Number(cfg.volume), 0, 1);
        if (cfg.playbackRate != null && Number.isFinite(Number(cfg.playbackRate))) S.playbackRate = clamp(Number(cfg.playbackRate), 0.25, 4);
        if (typeof cfg.menuOpen === 'boolean') S.menuOpen = cfg.menuOpen;
      }
      startIntervalAuto();
      applyVolume();
      applyPlaybackRate();
      emitHud(true);
      return collectHud();
    }

    NET.listeners.push((kind, payload) => {
      if (kind === 'comments') {
        S.commentsLoading = false;
        emitComments(false);
      } else if (kind === 'related' && payload && payload.items) {
        bridgeEmit('yt-related', payload);
      }
    });

    const onMedia = (ev) => {
      const v = ev.target;
      if (!(v instanceof HTMLVideoElement)) return;
      applyVolume();
      applyPlaybackRate();
      if (ev.type === 'timeupdate') {
        emitHud(false);
        checkAutoEnd();
      } else if (ev.type === 'ended') {
        if (S.auto && S.mode === 'end' && v === activeVideo() && Date.now() > S.autoLockUntil) {
          S.autoLockUntil = Date.now() + 2000;
          bridgeEmit('auto-next', { reason: 'ended' });
        }
      } else if (ev.type !== 'volumechange') {
        emitHud(true);
      }
    };

    ['timeupdate', 'ended', 'play', 'playing', 'pause', 'loadedmetadata', 'ratechange', 'volumechange'].forEach((t) =>
      window.addEventListener(t, onMedia, true)
    );

    window.addEventListener('yt-navigate-finish', () => {
      S.lastCommentsHash = '';
      S.lastRelatedVideoId = '';
      setTimeout(() => {
        applyVolume();
        applyPlaybackRate();
        emitHud(true);
        if (S.commentsOpen) triggerCommentsLoad();
      }, 360);
    });

    setInterval(() => {
      handleAdsIfAny();
      applyVolume();
      applyPlaybackRate();
      emitHud(false);
      if (S.commentsOpen) emitComments(false);
    }, 650);

    window[KEY] = {
      platform: 'youtube',
      version: 3,
      configure,
      status: collectHud,
      togglePlay,
      setPaused,
      seekTo,
      setMuted: (m) => { S.muted = Boolean(m); applyVolume(); emitHud(true); return S.muted; },
      setVolume: (v) => { S.volume = clamp(Number(v), 0, 1); applyVolume(); emitHud(true); return S.volume; },
      setPlaybackRate: (r) => { S.playbackRate = clamp(Number(r) || 1, 0.25, 4); applyPlaybackRate(); emitHud(true); return S.playbackRate; },
      navSnapshot,
      getCurrentVideoUrl: () => collectHud().videoUrl,
      next: go,
      toggleLike,
      toggleSecondaryAction: toggleSubscribe,
      setCommentsTracking,
      getComments,
      loadMoreComments,
      likeComment,
      expandReplies,
      postComment,
      openLogin
    };

    emitHud(true);
    return collectHud();
  })();`;

  window.SF_YOUTUBE_INJECT = {
    css: CSS,
    controller: CONTROLLER
  };
})();
