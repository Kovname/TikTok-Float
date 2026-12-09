'use strict';

/**
 * Контроллер и чистый iOS PiP-скин для Instagram (Reels и Лента).
 * Поддерживает RU / UK / EN локали Instagram, full-bleed видео, лайки, сохранения и комментарии.
 */
(function () {
  const CSS = `
    html, body {
      background: #0c0c0e !important;
      color-scheme: dark !important;
      overflow-x: hidden !important;
      margin: 0 !important;
      padding: 0 !important;
    }

    /* Убираем боковую навигацию, футер и верхние плашки входа Instagram (не трогаем /accounts/login!) */
    html:not(.sf-ig-login-page) nav,
    html:not(.sf-ig-login-page) [role="navigation"],
    html:not(.sf-ig-login-page) footer,
    html:not(.sf-ig-login-page) header:not(article header),
    html:not(.sf-ig-login-page) [data-sf-ig-hide="1"] {
      opacity: 0 !important;
      pointer-events: none !important;
      position: fixed !important;
      left: -9999px !important;
      top: -9999px !important;
      width: 0 !important;
      height: 0 !important;
      overflow: hidden !important;
    }

    html:not(.sf-ig-login-page) main,
    html:not(.sf-ig-login-page) section > main {
      margin: 0 !important;
      padding: 0 !important;
      width: 100vw !important;
      max-width: 100vw !important;
      background: #0c0c0e !important;
    }

    /* Full-bleed для Reels: активное видео занимает всё окно, а все сиблинги-оверлеи и соседние карточки скрыты */
    html.sf-ig-reels-mode:not(.sf-ig-login-page):not(.sf-ig-modal-open) [data-sf-ig-bg="1"] {
      opacity: 0 !important;
      pointer-events: none !important;
    }

    html.sf-ig-reels-mode:not(.sf-ig-login-page):not(.sf-ig-modal-open) video[data-sf-ig-active="1"] {
      position: fixed !important;
      inset: 0 !important;
      top: 0 !important;
      left: 0 !important;
      width: 100vw !important;
      height: 100vh !important;
      max-width: 100vw !important;
      max-height: 100vh !important;
      object-fit: cover !important;
      border-radius: 0 !important;
      background: #0c0c0e !important;
      z-index: 2147483000 !important;
    }

    html.sf-ig-reels-mode:not(.sf-ig-login-page):not(.sf-ig-modal-open) video[data-sf-ig-active="1"].sf-ig-wide {
      object-fit: contain !important;
    }

    /* Скрытый диалог комментариев Instagram (открывается в фоне для чтения и отправки) */
    [data-sf-ig-stealth-comments="1"] {
      opacity: 0.001 !important;
      pointer-events: none !important;
      position: fixed !important;
      left: -2400px !important;
      top: 0 !important;
      z-index: -1 !important;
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
    if (window[KEY] && window[KEY].platform === 'instagram' && window[KEY].version === 5) {
      return window[KEY].status();
    }

    const NET = (window.__SF_IG_STORE__ = window.__SF_IG_STORE__ || {
      mediaByCode: new Map(),
      mediaById: new Map(),
      commentsByMedia: new Map(),
      repliesByComment: new Map(),
      viewer: null,
      lastCommentMediaId: '',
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
      lastActiveVideo: null,
      menuOpen: false,
      commentsOpen: false,
      commentsLoading: false,
      lastHudEmit: 0,
      lastCommentsHash: '',
      trackedVideoKey: '',
      trackedVideo: null,
      trackedMaxTime: 0,
      autoLockUntil: 0,
      intervalTimer: null,
      domCommentsByMedia: new Map()
    };

    // Многоязычные подписи Instagram (EN / RU / UK)
    const LABELS = {
      like: ['like', 'нравится', 'подобається'],
      unlike: ['unlike', 'не нравится', 'не подобається'],
      comment: ['comment', 'комментир', 'комментар', 'коментув', 'коментар'],
      save: ['save', 'сохранить', 'зберегти'],
      unsave: ['remove', 'удалить', 'видалити'],
      close: ['close', 'закрыть', 'закрити']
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

    function formatShortNum(n) {
      const v = Number(n);
      if (!Number.isFinite(v) || v <= 0) return '0';
      if (v >= 1000000) return (v / 1000000).toFixed(v >= 10000000 ? 0 : 1).replace('.', ',') + 'M';
      if (v >= 1000) return (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace('.', ',') + 'K';
      return String(Math.round(v));
    }

    function normalizeCountText(raw) {
      const t = cleanText(raw);
      if (!t) return '';
      // Пример: "167 000,0" или "1 028"
      const pure = t.replace(/\\s+/g, '');
      if (/^\\d+(?:[.,]\\d+)?$/.test(pure)) {
        const num = parseFloat(pure.replace(',', '.'));
        if (Number.isFinite(num) && num >= 1000) return formatShortNum(num);
        if (Number.isFinite(num)) return String(Math.round(num));
      }
      return t;
    }

    function isLoginPage() {
      const p = (location.pathname || '').toLowerCase();
      if (p.startsWith('/accounts/login') || p.startsWith('/accounts/emailsignup') || p.startsWith('/challenge') || p.startsWith('/consent')) {
        return true;
      }
      if (document.querySelector('form#loginForm, input[name="username"][type="text"], input[name="password"][type="password"]')) {
        return true;
      }
      return false;
    }

    function detectLoggedIn() {
      if (isLoginPage()) return false;
      if (NET.viewer && NET.viewer.handle) return true;
      if (/(?:^|;\\s*)ds_user_id=\\d+/.test(document.cookie || '')) return true;
      if (document.querySelector('a[href*="/direct/inbox"], svg[aria-label="Direct"], svg[aria-label="Messenger"], svg[aria-label="Сообщения"], svg[aria-label="Повідомлення"]')) {
        return true;
      }
      if (document.querySelector('a[href*="/accounts/login"]')) return false;
      return null;
    }

    function detectAccountMeta() {
      if (NET.viewer && NET.viewer.handle) {
        return { handle: NET.viewer.handle, avatar: NET.viewer.avatar || '' };
      }
      const links = document.querySelectorAll('nav a[href^="/"], [role="navigation"] a[href^="/"]');
      for (const a of links) {
        const href = a.getAttribute('href') || '';
        const m = href.match(/^\\/([a-zA-Z0-9._]{2,32})\\/$/);
        if (!m) continue;
        const slug = m[1].toLowerCase();
        if (['explore', 'reels', 'direct', 'accounts', 'stories', 'notifications', 'create'].includes(slug)) continue;
        const img = a.querySelector('img[src]');
        if (img) return { handle: m[1], avatar: img.currentSrc || img.src || '' };
      }
      return { handle: '', avatar: '' };
    }

    function isInteractiveModalVisible() {
      if (isLoginPage()) return true;
      const dialogs = document.querySelectorAll('[role="dialog"]');
      for (const d of dialogs) {
        if (d.getAttribute('data-sf-ig-stealth-comments') === '1') continue;
        const r = d.getBoundingClientRect();
        if (r.width < 120 || r.height < 120) continue;
        const txt = (d.innerText || '').toLowerCase();
        if (
          d.querySelector('input[name="username"], input[name="password"], form#loginForm') ||
          /log in|войти|увійти|sign up|зареєстр|зарегистрир|allow all cookies|разрешить|дозволити|verify|подтверд|підтверд/i.test(txt)
        ) {
          return true;
        }
      }
      return false;
    }

    function layoutRect(v) {
      if (!v) return { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 };
      // Активное <video> закреплено через position:fixed, поэтому для скролла и выбора ролика
      // всегда измеряем его родительский контейнер в нормальном потоке документа!
      const p = v.parentElement;
      if (p) {
        const pr = p.getBoundingClientRect();
        if (pr.width > 60 && pr.height > 60) return pr;
      }
      return v.getBoundingClientRect();
    }

    function allVideos() {
      return Array.from(document.querySelectorAll('video')).filter((v) => {
        const r = layoutRect(v);
        return r.width > 90 && r.height > 90;
      });
    }

    function activeVideo() {
      const vids = allVideos();
      if (!vids.length) return null;
      const vh = window.innerHeight || 720;
      const vw = window.innerWidth || 400;
      let best = null;
      let bestScore = -999;
      for (const v of vids) {
        const r = layoutRect(v);
        const visH = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
        const visW = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0));
        const visRatio = (visH * visW) / Math.max(1, r.width * r.height);
        const centerDist = Math.abs((r.top + r.bottom) / 2 - vh / 2);
        const onScreen = visH > Math.min(120, r.height * 0.35);
        const playingBonus = onScreen && !v.paused && v.readyState >= 2 ? 0.35 : 0;
        const score = visRatio - centerDist / Math.max(1, vh * 1.4) + playingBonus;
        if (score > bestScore) {
          bestScore = score;
          best = v;
        }
      }
      return best;
    }

    function findActionSvg(scope, labelList) {
      if (!scope) return null;
      const svgs = scope.querySelectorAll('svg[aria-label]');
      for (const svg of svgs) {
        const lbl = String(svg.getAttribute('aria-label') || '').toLowerCase();
        if (labelList.some((w) => lbl === w || lbl.includes(w))) return svg;
      }
      return null;
    }

    function clickableForSvg(svg) {
      if (!svg) return null;
      return svg.closest('button, [role="button"], a') || svg.parentElement;
    }

    function activeContainer(video) {
      if (!video) return document.querySelector('article, main');
      const art = video.closest('article');
      if (art) return art;
      let el = video.parentElement;
      const vh = window.innerHeight || 720;
      while (el && el !== document.body && el !== document.documentElement) {
        const r = el.getBoundingClientRect();
        const hasLike = Boolean(findActionSvg(el, [...LABELS.unlike, ...LABELS.like]));
        const videoCount = el.querySelectorAll('video').length;
        if (hasLike && videoCount === 1 && r.height >= vh * 0.45 && r.height <= vh * 1.45) {
          return el;
        }
        el = el.parentElement;
      }
      return video.parentElement || document.body;
    }

    function extractShortcode(container) {
      const mUrl = (location.pathname || '').match(/\\/(?:reel|reels|p|tv)\\/([A-Za-z0-9_-]{6,})/);
      if (mUrl) return mUrl[1];
      if (container) {
        const link = container.querySelector('a[href*="/reel/"], a[href*="/p/"], a[href*="/reels/"]');
        if (link) {
          const m = (link.getAttribute('href') || '').match(/\\/(?:reel|reels|p|tv)\\/([A-Za-z0-9_-]{6,})/);
          if (m) return m[1];
        }
      }
      return '';
    }

    function hideLoggedOutTopBanner() {
      if (isLoginPage() || S.menuOpen) return;
      const targets = document.querySelectorAll('svg[aria-label="Instagram"], a[href*="/accounts/login"]');
      for (const el of targets) {
        if (el.closest('[role="dialog"]')) continue;
        let cur = el;
        for (let up = 0; up < 7 && cur && cur !== document.body; up++) {
          const r = cur.getBoundingClientRect();
          if (r.top <= 16 && r.height >= 36 && r.height <= 96 && r.width >= window.innerWidth * 0.7) {
            cur.setAttribute('data-sf-ig-hide', '1');
            break;
          }
          cur = cur.parentElement;
        }
      }
    }

    function updateLayoutClasses(video) {
      const isLogin = isLoginPage();
      const modalOpen = isInteractiveModalVisible();
      const isReels = /\\/reels?(?:\\/|$)/i.test(location.pathname || '');
      try {
        document.documentElement.classList.toggle('sf-ig-login-page', isLogin || S.menuOpen);
        document.documentElement.classList.toggle('sf-ig-modal-open', modalOpen);
        document.documentElement.classList.toggle('sf-ig-reels-mode', isReels && !S.menuOpen && !isLogin);
      } catch {}

      const switched = Boolean(video && video !== S.lastActiveVideo);
      if (switched) {
        S.lastActiveVideo = video;
        S.userPaused = false;
      }

      for (const v of document.querySelectorAll('video')) {
        if (v === video) {
          v.setAttribute('data-sf-ig-active', '1');
          if (v.videoWidth && v.videoHeight) {
            v.classList.toggle('sf-ig-wide', v.videoWidth / v.videoHeight > 1.15);
          }
          if (switched && !S.userPaused) {
            try { v.play().catch(() => {}); } catch {}
          }
        } else {
          if (v.hasAttribute('data-sf-ig-active')) v.removeAttribute('data-sf-ig-active');
          if (switched && !v.paused) {
            try { v.pause(); } catch {}
          }
        }
      }

      if (isReels && !S.menuOpen && !isLogin && !modalOpen && video) {
        hideLoggedOutTopBanner();
        // Снимаем старые метки и скрываем только не-предковые сиблинги вокруг активного <video>
        for (const old of document.querySelectorAll('[data-sf-ig-bg="1"]')) {
          old.removeAttribute('data-sf-ig-bg');
        }
        const stopAt = document.querySelector('main') || document.body;
        let cur = video;
        while (cur && cur !== stopAt && cur.parentElement) {
          const parent = cur.parentElement;
          for (const sib of Array.from(parent.children)) {
            if (sib === cur) continue;
            if (sib.getAttribute('role') === 'dialog' || sib.querySelector('[role="dialog"]')) continue;
            sib.setAttribute('data-sf-ig-bg', '1');
          }
          cur = parent;
        }
      } else {
        for (const old of document.querySelectorAll('[data-sf-ig-bg="1"]')) {
          old.removeAttribute('data-sf-ig-bg');
        }
      }
    }

    function readCountNear(btn) {
      if (!btn) return '';
      const scopes = [btn, btn.parentElement, btn.parentElement && btn.parentElement.parentElement].filter(Boolean);
      for (const sc of scopes) {
        const spans = sc.querySelectorAll('span, div');
        for (const sp of spans) {
          if (sp.children.length > 0) continue;
          const t = cleanText(sp.textContent);
          if (/^[\\d.,\\s]+(?:[kKmM]|тыс\\.?|тис\\.?|млн\\.?)?$/.test(t) && /\\d/.test(t) && t.length <= 16) {
            return normalizeCountText(t);
          }
        }
      }
      return '';
    }

    function collectHud() {
      const video = activeVideo();
      const container = activeContainer(video);
      updateLayoutClasses(video);

      const code = extractShortcode(container);
      const apiMeta = code ? NET.mediaByCode.get(code) : null;

      let authorHandle = (apiMeta && apiMeta.authorHandle) || '';
      let authorName = (apiMeta && apiMeta.authorName) || '';
      let avatar = (apiMeta && apiMeta.avatar) || '';
      let desc = (apiMeta && apiMeta.desc) || '';
      let music = (apiMeta && apiMeta.music) || '';

      if (container) {
        if (!authorHandle) {
          const links = container.querySelectorAll('a[href^="/"]');
          for (const a of links) {
            const h = a.getAttribute('href') || '';
            const m = h.match(/^\\/([a-zA-Z0-9._]{2,32})(?:\\/reels)?\\/?$/);
            if (!m) continue;
            const slug = m[1].toLowerCase();
            if (['reels', 'reel', 'explore', 'direct', 'accounts', 'audio', 'p', 'legal'].includes(slug)) continue;
            authorHandle = m[1];
            const txt = cleanText(a.textContent);
            if (txt && txt.length <= 40) authorName = txt;
            break;
          }
        }
        if (!avatar) {
          const imgs = container.querySelectorAll('img[src]');
          for (const img of imgs) {
            const r = img.getBoundingClientRect();
            const alt = String(img.alt || '').toLowerCase();
            if (alt.includes('profile') || alt.includes('профил') || alt.includes('профіл') || (r.width >= 20 && r.width <= 72 && Math.abs(r.width - r.height) < 12)) {
              avatar = img.currentSrc || img.src || '';
              break;
            }
          }
        }
        if (!desc) {
          const spans = container.querySelectorAll('h1, span[dir="auto"], span');
          for (const sp of spans) {
            if (sp.closest('a, button, [role="button"]')) continue;
            const txt = cleanText(sp.textContent);
            if (!txt || txt.length < 4 || txt === authorHandle) continue;
            if (/^[\\d.,\\s]+(?:[kKmM]|тыс|тис|млн)?$/.test(txt)) continue;
            if (/^(?:Follow|Following|Стежити|Подписаться|Вы подписаны|Ещё|більше|more|Оригинальный звук|Original audio)$/i.test(txt)) continue;
            desc = txt.slice(0, 260);
            break;
          }
        }
        if (!music) {
          const audioLink = container.querySelector('a[href*="/reels/audio/"], a[href*="/audio/"]');
          if (audioLink) music = cleanText(audioLink.textContent).slice(0, 90);
        }
      }

      const likeSvg = findActionSvg(container, [...LABELS.unlike, ...LABELS.like]);
      const likeLbl = likeSvg ? String(likeSvg.getAttribute('aria-label') || '').toLowerCase() : '';
      const likeFill = likeSvg ? String(likeSvg.getAttribute('fill') || getComputedStyle(likeSvg).color || '').toLowerCase() : '';
      const domLiked = Boolean(
        LABELS.unlike.some((w) => likeLbl.includes(w)) ||
        likeFill.includes('255, 48, 64') ||
        likeFill.includes('#ff3040')
      );
      const liked = likeSvg ? domLiked : Boolean(apiMeta && apiMeta.liked);

      const saveSvg = findActionSvg(container, [...LABELS.unsave, ...LABELS.save]);
      const saveLbl = saveSvg ? String(saveSvg.getAttribute('aria-label') || '').toLowerCase() : '';
      const domSaved = Boolean(LABELS.unsave.some((w) => saveLbl.includes(w)));
      const saved = saveSvg ? domSaved : Boolean(apiMeta && apiMeta.saved);

      const commentSvg = findActionSvg(container, LABELS.comment);

      const likesText =
        readCountNear(clickableForSvg(likeSvg)) ||
        (apiMeta && apiMeta.likes ? formatShortNum(apiMeta.likes) : '0');
      const commentsText =
        readCountNear(clickableForSvg(commentSvg)) ||
        (apiMeta && apiMeta.comments ? formatShortNum(apiMeta.comments) : '0');

      const videoId = code || (apiMeta && apiMeta.id) || (authorHandle ? 'ig_' + authorHandle + '_' + desc.slice(0, 20) : '');
      const videoUrl = code ? 'https://www.instagram.com/reel/' + code + '/' : location.href;
      const acct = detectAccountMeta();

      return {
        ok: true,
        platform: 'instagram',
        videoId,
        mediaId: (apiMeta && apiMeta.id) || '',
        videoUrl,
        authorHandle,
        authorName: authorName || authorHandle || 'Instagram',
        avatar,
        desc,
        music,
        likesText,
        liked,
        commentsText,
        reposted: saved,
        saved,
        playing: Boolean(video && !video.paused && !video.ended),
        currentTime: video ? Number(video.currentTime || 0) : 0,
        duration: video && Number.isFinite(video.duration) ? Number(video.duration) : 0,
        loggedIn: detectLoggedIn(),
        accountHandle: acct.handle,
        accountAvatar: acct.avatar,
        interactiveModal: isInteractiveModalVisible(),
        isLandscape: false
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
      for (const v of document.querySelectorAll('video')) {
        if (Math.abs(v.playbackRate - rate) > 0.01) {
          try { v.playbackRate = rate; } catch {}
        }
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

    function findScrollHost(el) {
      let cur = (el && el.parentElement) || el;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        const cs = getComputedStyle(cur);
        if (/(auto|scroll)/.test(cs.overflowY) && cur.scrollHeight > cur.clientHeight + 40) {
          return cur;
        }
        cur = cur.parentElement;
      }
      // Фолбэк: ищем контейнер Reels со scroll-snap-type: y
      const divs = document.querySelectorAll('main div, section div');
      for (const d of divs) {
        const cs = getComputedStyle(d);
        if (/(auto|scroll)/.test(cs.overflowY) && d.scrollHeight > d.clientHeight + 80) {
          if (cs.scrollSnapType && cs.scrollSnapType.includes('y')) return d;
        }
      }
      for (const d of divs) {
        const cs = getComputedStyle(d);
        if (/(auto|scroll)/.test(cs.overflowY) && d.scrollHeight > d.clientHeight + 120) {
          return d;
        }
      }
      return document.scrollingElement || document.documentElement;
    }

    function navSnapshot() {
      const hud = collectHud();
      const v = activeVideo();
      const host = findScrollHost(v);
      return {
        videoId: hud.videoId,
        scrollTop: host ? Math.round(host.scrollTop) : Math.round(window.scrollY)
      };
    }

    function go(step) {
      const dir = step < 0 ? -1 : 1;
      S.userPaused = false;
      const v = activeVideo();
      const vids = allVideos().sort((a, b) => layoutRect(a).top - layoutRect(b).top);
      const idx = vids.indexOf(v);
      const host = findScrollHost(v);
      const isCustomHost = Boolean(host && host !== document.documentElement && host !== document.body);

      if (idx >= 0 && vids[idx + dir]) {
        const target = vids[idx + dir];
        const tr = layoutRect(target);
        const delta = Math.round((tr.top + tr.height / 2) - (window.innerHeight / 2));
        try {
          if (isCustomHost && Math.abs(delta) > 20) {
            host.scrollBy({ top: delta, behavior: 'smooth' });
          } else {
            (target.parentElement || target).scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        } catch {
          if (isCustomHost) host.scrollTop += delta;
          else window.scrollBy(0, delta);
        }
        setTimeout(() => { updateLayoutClasses(activeVideo()); applyVolume(); emitHud(true); }, 240);
        setTimeout(() => { updateLayoutClasses(activeVideo()); applyVolume(); emitHud(true); }, 560);
        return 'ok';
      }

      const delta = Math.round((host && host.clientHeight ? host.clientHeight : window.innerHeight) * 0.88) * dir;
      try {
        if (isCustomHost) {
          host.scrollBy({ top: delta, behavior: 'smooth' });
        } else {
          window.scrollBy({ top: delta, behavior: 'smooth' });
        }
      } catch {
        if (isCustomHost) host.scrollTop += delta;
        else window.scrollBy(0, delta);
      }
      setTimeout(() => { updateLayoutClasses(activeVideo()); applyVolume(); emitHud(true); }, 260);
      setTimeout(() => { updateLayoutClasses(activeVideo()); applyVolume(); emitHud(true); }, 580);
      return 'ok';
    }

    function clickLike() {
      if (detectLoggedIn() === false) return { ok: false, loginRequired: true };
      const video = activeVideo();
      const container = activeContainer(video);
      const svg = findActionSvg(container, [...LABELS.unlike, ...LABELS.like]);
      const btn = clickableForSvg(svg);
      if (!btn) return { ok: false, loginRequired: false };
      const before = collectHud().liked;
      try { btn.click(); } catch {}
      setTimeout(() => emitHud(true), 220);
      return { ok: true, beforeLiked: before, liked: !before };
    }

    function clickSave() {
      if (detectLoggedIn() === false) return { ok: false, loginRequired: true };
      const video = activeVideo();
      const container = activeContainer(video);
      const svg = findActionSvg(container, [...LABELS.unsave, ...LABELS.save]);
      const btn = clickableForSvg(svg);
      if (!btn) return { ok: false, loginRequired: false };
      const before = collectHud().saved;
      try { btn.click(); } catch {}
      setTimeout(() => emitHud(true), 220);
      return { ok: true, saved: !before, reposted: !before };
    }

    /* ─── Комментарии Instagram ─────────────────────────────────────── */

    function findCommentsContainer() {
      const dialogs = Array.from(document.querySelectorAll('[role="dialog"]')).reverse();
      for (const d of dialogs) {
        if (d.querySelector('textarea, input[placeholder*="коммент" i], input[placeholder*="комент" i], input[placeholder*="comment" i], [aria-label*="Комментар" i], [aria-label*="Коментар" i], [aria-label*="Comment" i]')) {
          return d;
        }
      }
      const inputs = document.querySelectorAll('textarea[placeholder*="коммент" i], textarea[placeholder*="комент" i], textarea[placeholder*="comment" i], input[placeholder*="коммент" i], input[placeholder*="комент" i], input[placeholder*="comment" i]');
      for (const inp of inputs) {
        const panel = inp.closest('[role="dialog"], section, div[style*="height"]');
        if (panel) return panel;
      }
      return null;
    }

    function markStealthCommentsDialog() {
      if (!S.commentsOpen || S.menuOpen) return;
      const box = findCommentsContainer();
      if (box && box.getAttribute('role') === 'dialog') {
        box.setAttribute('data-sf-ig-stealth-comments', '1');
      }
    }

    function openNativeComments() {
      const existing = findCommentsContainer();
      if (existing) {
        markStealthCommentsDialog();
        return { ok: true, alreadyOpen: true };
      }
      const video = activeVideo();
      const container = activeContainer(video);
      const svg = findActionSvg(container, LABELS.comment);
      const btn = clickableForSvg(svg);
      if (!btn) return { ok: false };
      try { btn.click(); } catch {}
      setTimeout(markStealthCommentsDialog, 120);
      setTimeout(markStealthCommentsDialog, 380);
      return { ok: true, alreadyOpen: false };
    }

    function scrapeCommentsFromDom(mediaKey) {
      const box = findCommentsContainer();
      if (!box) return [];
      const out = [];
      const seen = new Set();
      const timeEls = box.querySelectorAll('time');
      timeEls.forEach((timeEl, idx) => {
        let row = timeEl.parentElement;
        for (let up = 0; up < 5 && row && row !== box; up++) {
          if (row.querySelector('img') && row.querySelector('a[href^="/"]')) break;
          row = row.parentElement;
        }
        if (!row || row === box) return;
        const authLink = row.querySelector('a[href^="/"]');
        const href = authLink ? authLink.getAttribute('href') || '' : '';
        const handleMatch = href.match(/^\\/([a-zA-Z0-9._]{1,32})\\/?$/);
        const authorHandle = handleMatch ? handleMatch[1] : cleanText(authLink && authLink.textContent).replace(/^@/, '');
        if (!authorHandle) return;

        const spans = Array.from(row.querySelectorAll('span[dir="auto"], span'));
        let bestText = '';
        for (const sp of spans) {
          if (sp.closest('a, button, time')) continue;
          const t = cleanText(sp.textContent);
          if (!t || t === authorHandle || t.length < 1) continue;
          if (/^(?:Ответить|Відповісти|Reply|Нравится|Подобається|Like|Посмотреть ответы|Переглянути відповіді|View replies|\\d+\\s*(?:отмет|вподоб|like|нрав|нед|тиж|дн|ч|год|мин|хв|w|d|h|m))$/i.test(t)) continue;
          if (t.length > bestText.length) bestText = t;
        }
        if (!bestText) return;

        const key = (authorHandle + '|' + bestText.slice(0, 60)).toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);

        const img = row.querySelector('img[src]');
        const likeSvg = findActionSvg(row, [...LABELS.unlike, ...LABELS.like]);
        const likeLbl = likeSvg ? String(likeSvg.getAttribute('aria-label') || '').toLowerCase() : '';
        const liked = LABELS.unlike.some((w) => likeLbl.includes(w));

        let diggText = '';
        let replyCount = 0;
        const rowBtns = row.querySelectorAll('button, [role="button"], span');
        for (const b of rowBtns) {
          const bt = cleanText(b.textContent);
          const lm = bt.match(/(\\d[\\d\\s,.]*)\\s*(?:отмет|вподоб|нрав|like)/i);
          if (lm && !diggText) diggText = lm[1].trim();
          const rm = bt.match(/(?:ответ|відповід|repl)[^\\d]*(\\d+)/i) || bt.match(/(\\d+)\\s*(?:ответ|відповід|repl)/i);
          if (rm && !replyCount) replyCount = Number(rm[1]) || 0;
        }

        out.push({
          cid: 'igdom_' + idx + '_' + authorHandle,
          awemeId: mediaKey,
          domIndex: idx,
          text: bestText,
          timeText: cleanText(timeEl.textContent),
          createTime: 0,
          diggCount: parseInt(diggText.replace(/[^\\d]/g, ''), 10) || 0,
          diggText,
          userDigged: liked,
          replyCount,
          hasMoreReplies: replyCount > 0,
          isAuthorDigged: false,
          labelText: '',
          authorName: authorHandle,
          authorHandle,
          avatar: img ? img.currentSrc || img.src || '' : '',
          images: [],
          sticker: null,
          source: 'dom'
        });
      });
      return out;
    }

    function getComments() {
      const hud = collectHud();
      const mediaKey = hud.mediaId || hud.videoId;
      const apiPack =
        (hud.mediaId && NET.commentsByMedia.get(hud.mediaId)) ||
        (hud.videoId && NET.commentsByMedia.get(hud.videoId)) ||
        null;
      const domItems = scrapeCommentsFromDom(mediaKey);
      if (domItems.length > 0 && mediaKey) {
        S.domCommentsByMedia.set(mediaKey, domItems);
      }

      const apiItems = apiPack && Array.isArray(apiPack.items) ? apiPack.items : [];
      const merged = [];
      const seen = new Set();
      for (const c of [...apiItems, ...domItems]) {
        const fp = ((c.authorHandle || c.authorName || '') + '|' + (c.text || '').slice(0, 60)).toLowerCase();
        if (seen.has(fp)) continue;
        seen.add(fp);
        const replies = (c.cid && NET.repliesByComment.get(c.cid)) || [];
        merged.push({ ...c, replies });
      }

      const totalText =
        hud.commentsText && hud.commentsText !== '0'
          ? hud.commentsText
          : apiPack && apiPack.total
            ? formatShortNum(apiPack.total)
            : String(merged.length);

      return {
        platform: 'instagram',
        videoId: hud.videoId,
        videoUrl: hud.videoUrl,
        authorHandle: hud.authorHandle,
        authorName: hud.authorName,
        desc: hud.desc,
        totalText,
        loggedIn: hud.loggedIn,
        canComment: hud.loggedIn !== false,
        loading: S.commentsLoading && merged.length === 0,
        hasMore: Boolean((apiPack && apiPack.hasMore) || merged.length >= 10),
        comments: merged
      };
    }

    function emitComments(force) {
      if (!S.commentsOpen && !force) return;
      markStealthCommentsDialog();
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
        openNativeComments();
        setTimeout(() => { S.commentsLoading = false; emitComments(true); }, 950);
      } else {
        const box = findCommentsContainer();
        if (box && box.getAttribute('data-sf-ig-stealth-comments') === '1') {
          const closeSvg = findActionSvg(box, LABELS.close);
          const closeBtn = clickableForSvg(closeSvg);
          if (closeBtn) try { closeBtn.click(); } catch {}
        }
      }
      return true;
    }

    function loadMoreComments() {
      const box = findCommentsContainer();
      if (!box) return getComments();
      const scrollables = Array.from(box.querySelectorAll('div, ul')).filter((el) => el.scrollHeight > el.clientHeight + 40);
      for (const sc of scrollables) sc.scrollTop = sc.scrollHeight;
      const moreBtn = box.querySelector('svg[aria-label*="more" i], svg[aria-label*="ещё" i], svg[aria-label*="ще" i], svg[aria-label*="Загрузить" i], svg[aria-label*="Завантажити" i]');
      if (moreBtn) {
        const b = clickableForSvg(moreBtn);
        if (b) try { b.click(); } catch {}
      }
      setTimeout(() => emitComments(true), 850);
      return getComments();
    }

    function findCommentRow(action) {
      const box = findCommentsContainer();
      if (!box || !action) return null;
      const wantText = cleanText(action.text || '').toLowerCase().slice(0, 48);
      const timeEls = box.querySelectorAll('time');
      for (let i = 0; i < timeEls.length; i++) {
        let row = timeEls[i].parentElement;
        for (let up = 0; up < 5 && row && row !== box; up++) {
          if (row.querySelector('img') && row.querySelector('a[href^="/"]')) break;
          row = row.parentElement;
        }
        if (!row) continue;
        if (wantText && cleanText(row.innerText).toLowerCase().includes(wantText)) return row;
        if (Number.isInteger(action.index) && i === action.index) return row;
      }
      return null;
    }

    function likeComment(action) {
      const row = findCommentRow(action);
      if (!row) return { ok: false };
      const svg = findActionSvg(row, [...LABELS.unlike, ...LABELS.like]);
      const btn = clickableForSvg(svg);
      if (!btn) return { ok: false };
      try { btn.click(); } catch {}
      setTimeout(() => emitComments(true), 350);
      return { ok: true };
    }

    function expandReplies(action) {
      const row = findCommentRow(action);
      if (!row) return { ok: false };
      const parent = row.parentElement || row;
      const btns = parent.querySelectorAll('button, [role="button"], span');
      for (const b of btns) {
        const t = cleanText(b.textContent).toLowerCase();
        if (/посмотреть ответ|переглянути відповід|view repl|показать ответ/.test(t)) {
          try { b.click(); } catch {}
          setTimeout(() => emitComments(true), 700);
          return { ok: true };
        }
      }
      return { ok: false };
    }

    function preparePostComment(text, replyTo) {
      if (detectLoggedIn() === false) return { ok: false, loginRequired: true };
      const box = findCommentsContainer();
      if (!box) return { ok: false, loginRequired: false };
      if (replyTo) {
        const row = findCommentRow(replyTo);
        if (row) {
          const btns = row.querySelectorAll('button, [role="button"]');
          for (const b of btns) {
            if (/^(?:ответить|відповісти|reply)$/i.test(cleanText(b.textContent))) {
              try { b.click(); } catch {}
              break;
            }
          }
        }
      }
      const input = box.querySelector('textarea, input[placeholder*="коммент" i], input[placeholder*="комент" i], input[placeholder*="comment" i], [contenteditable="true"]');
      if (!input) return { ok: false, loginRequired: detectLoggedIn() === false };

      try {
        input.focus();
        const proto = input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value');
        const nextVal = replyTo && input.value && input.value.startsWith('@')
          ? input.value.trim() + ' ' + text
          : text;
        if (setter && setter.set) {
          setter.set.call(input, nextVal);
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        } else {
          input.textContent = nextVal;
          input.dispatchEvent(new InputEvent('input', { bubbles: true, data: nextVal }));
        }
      } catch {}

      const postBtn = Array.from(box.querySelectorAll('button, [role="button"]')).find((b) =>
        /^(?:опубликовать|опублікувати|отправить|надіслати|post)$/i.test(cleanText(b.textContent))
      );
      if (postBtn) {
        setTimeout(() => {
          try { postBtn.click(); } catch {}
          setTimeout(() => emitComments(true), 900);
        }, 120);
        return { ok: true };
      }
      const form = input.closest('form');
      if (form) {
        setTimeout(() => {
          try { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); } catch {}
          setTimeout(() => emitComments(true), 900);
        }, 120);
        return { ok: true };
      }
      return { ok: false };
    }

    function openLogin() {
      if (!isLoginPage()) location.href = 'https://www.instagram.com/accounts/login/';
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
      const key = collectHud().videoId;
      if (key !== S.trackedVideoKey || v !== S.trackedVideo) {
        S.trackedVideoKey = key;
        S.trackedVideo = v;
        S.trackedMaxTime = 0;
        return;
      }
      const cur = v.currentTime;
      const dur = v.duration;
      if (S.trackedMaxTime >= dur - 1.0 && cur < 0.7 && Date.now() > S.autoLockUntil) {
        S.autoLockUntil = Date.now() + 1800;
        bridgeEmit('auto-next', { reason: 'loop' });
        return;
      }
      if (cur > S.trackedMaxTime) S.trackedMaxTime = cur;
      if (dur - cur <= 0.3 && S.trackedMaxTime > 0.8 && Date.now() > S.autoLockUntil) {
        S.autoLockUntil = Date.now() + 1800;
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

    NET.listeners.push((kind) => {
      if (kind === 'comments' || kind === 'replies') {
        S.commentsLoading = false;
        emitComments(false);
      } else if (kind === 'feed' || kind === 'viewer') {
        emitHud(true);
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
          S.autoLockUntil = Date.now() + 1800;
          bridgeEmit('auto-next', { reason: 'ended' });
        }
      } else if (ev.type !== 'volumechange') {
        emitHud(true);
      }
    };

    ['timeupdate', 'ended', 'play', 'playing', 'pause', 'loadedmetadata', 'ratechange', 'volumechange'].forEach((t) =>
      window.addEventListener(t, onMedia, true)
    );

    let scrollSyncTimer = null;
    window.addEventListener(
      'scroll',
      () => {
        clearTimeout(scrollSyncTimer);
        scrollSyncTimer = setTimeout(() => {
          updateLayoutClasses(activeVideo());
          applyVolume();
          emitHud(true);
        }, 120);
      },
      true
    );

    setInterval(() => {
      applyVolume();
      applyPlaybackRate();
      markStealthCommentsDialog();
      emitHud(false);
      if (S.commentsOpen) emitComments(false);
    }, 650);

    window[KEY] = {
      platform: 'instagram',
      version: 5,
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
      toggleLike: clickLike,
      toggleSecondaryAction: clickSave,
      setCommentsTracking,
      getComments,
      loadMoreComments,
      likeComment,
      expandReplies,
      postComment: preparePostComment,
      openLogin
    };

    emitHud(true);
    return collectHud();
  })();`;

  window.SF_INSTAGRAM_INJECT = {
    css: CSS,
    controller: CONTROLLER
  };
})();
