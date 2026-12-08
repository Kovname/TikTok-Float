'use strict';

/**
 * Фоновый контроллер рекомендаций YouTube (внедряется в скрытый ytRecsEngineWin).
 * Извлекает персонализированную ленту Главной, Подписок, Shorts и Поиска
 * из DOM + ytInitialData без прерывания текущего видео в основном плеере.
 */
const YT_RECS_CONTROLLER = `(() => {
  if (window.__SF_YT_RECS__) {
    window.__SF_YT_RECS__.emit(true);
    return window.__SF_YT_RECS__.snapshot();
  }

  let emitTimer = null;
  let lastSig = '';
  let cachedChips = [];
  let cachedItems = [];
  let activeChipLabel = '';

  function cleanText(s) {
    return String(s || '').replace(/\\s+/g, ' ').trim();
  }

  function extractVideoId(href) {
    const u = String(href || '');
    let m = u.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
    if (m) return { id: m[1], isShort: false };
    m = u.match(/\\/shorts\\/([a-zA-Z0-9_-]{11})/);
    if (m) return { id: m[1], isShort: true };
    m = u.match(/youtu\\.be\\/([a-zA-Z0-9_-]{11})/);
    if (m) return { id: m[1], isShort: false };
    return null;
  }

  function thumbFor(id, imgSrc, isShort) {
    if (imgSrc && /^https?:\\/\\//i.test(imgSrc) && !imgSrc.includes('data:image')) {
      return imgSrc;
    }
    if (!id) return '';
    return isShort
      ? 'https://i.ytimg.com/vi/' + id + '/oar2.jpg'
      : 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg';
  }

  function isLoggedIn() {
    if (document.querySelector('#avatar-btn, button#avatar-btn, ytd-topbar-menu-button-renderer #img[src*="ggpht"], ytd-topbar-menu-button-renderer #img[src*="googleusercontent"]')) {
      return true;
    }
    const signIn = document.querySelector('ytd-masthead a[href*="ServiceLogin"], #buttons a[href*="accounts.google.com"]');
    if (signIn) return false;
    return null;
  }

  function detectTab() {
    const p = location.pathname || '/';
    if (p.startsWith('/results')) return 'search';
    if (p.startsWith('/feed/subscriptions')) return 'subscriptions';
    if (p.startsWith('/shorts')) return 'shorts';
    return 'home';
  }

  function isAnonymousEmptyHome() {
    if ((location.pathname || '/') !== '/') return false;
    return Boolean(
      document.querySelector('ytd-feed-nudge-renderer, ytd-feed-nudge-renderer #title') ||
      (document.readyState === 'complete' && document.querySelectorAll('ytd-rich-item-renderer, yt-lockup-view-model').length === 0)
    );
  }

  function readChipsFromDom() {
    const out = [];
    const seen = new Set();
    const nodes = document.querySelectorAll(
      'yt-chip-cloud-chip-renderer, iron-selector#chips yt-chip-cloud-chip-renderer, #chips-wrapper yt-chip-cloud-chip-renderer'
    );
    nodes.forEach((el, idx) => {
      const label = cleanText(el.textContent);
      if (!label || label.length > 42 || seen.has(label.toLowerCase())) return;
      seen.add(label.toLowerCase());
      const selected =
        el.hasAttribute('selected') ||
        el.getAttribute('aria-selected') === 'true' ||
        Boolean(el.querySelector('[aria-selected="true"], .iron-selected'));
      if (selected) activeChipLabel = label;
      out.push({ index: idx, label, selected });
    });
    if (out.length) cachedChips = out.slice(0, 20);
    return cachedChips;
  }

  function parseMetaLine(rawText, title, channel) {
    const lines = String(rawText || '')
      .split('\\n')
      .map((s) => cleanText(s))
      .filter((s) => s && s !== title && s !== channel);
    const cleaned = [];
    for (const line of lines) {
      if (/^(?:\\d{1,2}:)?\\d{1,2}:\\d{2}$/.test(line)) continue;
      if (/^(?:Смотреть позже|Добавить в очередь|Ещё|Меню|Субтитры|Новинка|Новое|В эфире|Shorts)$/i.test(line)) continue;
      if (line.length < 2 || line.length > 90) continue;
      if (!cleaned.includes(line)) cleaned.push(line);
      if (cleaned.length >= 2) break;
    }
    return cleaned.join(' · ');
  }

  function scrapeCardsFromDom() {
    const items = [];
    const seen = new Set();

    const selectors = [
      'ytd-rich-item-renderer',
      'ytd-video-renderer',
      'ytd-grid-video-renderer',
      'ytd-compact-video-renderer',
      'yt-lockup-view-model',
      'ytm-shorts-lockup-view-model',
      'ytm-shorts-lockup-view-model-v2',
      'ytd-reel-item-renderer'
    ].join(',');

    const nodes = document.querySelectorAll(selectors);
    for (const card of nodes) {
      if (
        card.closest('ytd-ad-slot-renderer, ytd-in-feed-ad-layout-renderer, ytd-promoted-sparkles-web-renderer, ytd-display-ad-renderer, ad-avatar-lockup-view-model') ||
        card.querySelector('ad-badge-view-model, ytd-ad-inline-playback-meta-block, [aria-label*="Реклама" i], [aria-label*="Sponsored" i]')
      ) {
        continue;
      }
      const cardTextQuick = String(card.innerText || '').slice(0, 260);
      if (/(?:^|\\s|·)(?:Реклама|Реклам|Sponsored)(?:\\s|·|$)/i.test(cardTextQuick)) {
        continue;
      }
      const link =
        card.querySelector('a#video-title-link[href], a#video-title[href], a#thumbnail[href], a.yt-lockup-metadata-view-model__title[href], a.yt-lockup-view-model__content-image[href], a[href*="/watch?v="], a[href*="/shorts/"]');
      if (!link) continue;
      const href = link.getAttribute('href') || link.href || '';
      const info = extractVideoId(href);
      if (!info || !info.id || seen.has(info.id)) continue;

      const titleEl =
        card.querySelector('#video-title, .yt-lockup-metadata-view-model__title, h3 a, h3 span, [aria-label][id="video-title"]');
      let title = cleanText(
        (titleEl && (titleEl.getAttribute('title') || titleEl.textContent)) ||
        link.getAttribute('title') ||
        link.textContent
      );
      if (!title) {
        const aria = cleanText(link.getAttribute('aria-label'));
        if (aria) title = aria.split(' — ')[0].slice(0, 120);
      }
      if (!title || title.length < 3 || /^(?:\\d{1,2}:)?\\d{1,2}:\\d{2}$/.test(title)) continue;

      const channelEl =
        card.querySelector(
          'ytd-channel-name a, ytd-channel-name #text, #channel-name a, #channel-name #text, .yt-content-metadata-view-model__metadata-row a, .yt-core-attributed-string__link'
        );
      let channel = cleanText(channelEl && channelEl.textContent);

      const metaRows = Array.from(
        card.querySelectorAll(
          '#metadata-line span, .inline-metadata-item, .yt-content-metadata-view-model__metadata-row span, .shortsLockupViewModelHostOutsideMetadataSubhead span'
        )
      )
        .map((s) => cleanText(s.textContent))
        .filter((s) => s && s !== '•' && s !== '·' && s !== channel && s !== title);

      if (!channel && metaRows.length >= 2 && !/просмотр|view|назад|ago/i.test(metaRows[0])) {
        channel = metaRows.shift();
      }
      const meta = metaRows.slice(0, 2).join(' · ') || parseMetaLine(card.innerText, title, channel);

      const durEl = card.querySelector(
        'ytd-thumbnail-overlay-time-status-renderer #text, badge-shape .badge-shape-wiz__text, .yt-badge-shape__text, span.ytd-thumbnail-overlay-time-status-renderer'
      );
      let duration = cleanText(durEl && durEl.textContent);
      if (duration.length > 16) duration = '';
      const isLive = Boolean(
        card.querySelector('.badge-style-type-live-now-alternate, [overlay-style="LIVE"], .yt-badge-shape--thumbnail-live') ||
        /^(?:в эфире|live)$/i.test(duration)
      );
      if (isLive) duration = 'LIVE';
      else if (info.isShort && !duration) duration = 'Shorts';

      const thumbImg = card.querySelector(
        'ytd-thumbnail img, yt-thumbnail-view-model img, .yt-lockup-view-model__content-image img, img.ytCoreImageHost, img[src*="ytimg.com"]'
      );
      const rawThumb = thumbImg ? thumbImg.currentSrc || thumbImg.src || '' : '';

      const avaImg = card.querySelector(
        '#avatar img, yt-decorated-avatar-view-model img, #channel-thumbnail img, img[src*="ggpht.com"], img[src*="googleusercontent.com"]'
      );
      const avatar = avaImg ? avaImg.currentSrc || avaImg.src || '' : '';

      seen.add(info.id);
      items.push({
        id: info.id,
        url: info.isShort
          ? 'https://www.youtube.com/shorts/' + info.id
          : 'https://www.youtube.com/watch?v=' + info.id,
        title: title.slice(0, 140),
        channel: channel.slice(0, 64),
        avatar,
        thumbnail: thumbFor(info.id, rawThumb, info.isShort),
        duration,
        meta: meta.slice(0, 80),
        isShort: info.isShort,
        isLive
      });

      if (items.length >= 60) break;
    }

    return items;
  }

  function extractFromInitialData() {
    const root = window.ytInitialData;
    if (!root || typeof root !== 'object') return [];
    const items = [];
    const seen = new Set();
    const stack = [root];
    let visited = 0;

    const readRuns = (obj) => {
      if (!obj) return '';
      if (typeof obj === 'string') return obj;
      if (obj.simpleText) return String(obj.simpleText);
      if (Array.isArray(obj.runs)) return obj.runs.map((r) => r && r.text ? r.text : '').join('');
      if (obj.content) return String(obj.content);
      return '';
    };

    while (stack.length && visited < 7000 && items.length < 48) {
      const cur = stack.pop();
      visited++;
      if (!cur || typeof cur !== 'object') continue;

      if (cur.videoRenderer && cur.videoRenderer.videoId) {
        const v = cur.videoRenderer;
        const id = String(v.videoId);
        if (!seen.has(id)) {
          seen.add(id);
          const thumbs = v.thumbnail && Array.isArray(v.thumbnail.thumbnails) ? v.thumbnail.thumbnails : [];
          const bestThumb = thumbs.length ? thumbs[thumbs.length - 1].url : '';
          const avaThumbs =
            v.channelThumbnailSupportedRenderers &&
            v.channelThumbnailSupportedRenderers.channelThumbnailWithLinkRenderer &&
            v.channelThumbnailSupportedRenderers.channelThumbnailWithLinkRenderer.thumbnail &&
            v.channelThumbnailSupportedRenderers.channelThumbnailWithLinkRenderer.thumbnail.thumbnails;
          const avatar = Array.isArray(avaThumbs) && avaThumbs.length ? avaThumbs[0].url : '';
          const views = cleanText(readRuns(v.shortViewCountText) || readRuns(v.viewCountText));
          const published = cleanText(readRuns(v.publishedTimeText));
          items.push({
            id,
            url: 'https://www.youtube.com/watch?v=' + id,
            title: cleanText(readRuns(v.title)).slice(0, 140),
            channel: cleanText(readRuns(v.ownerText) || readRuns(v.longBylineText)).slice(0, 64),
            avatar,
            thumbnail: thumbFor(id, bestThumb, false),
            duration: cleanText(readRuns(v.lengthText)),
            meta: [views, published].filter(Boolean).join(' · '),
            isShort: false,
            isLive: !v.lengthText && /эфир|live|смотр/i.test(views)
          });
        }
        continue;
      }

      if (cur.shortsLockupViewModel) {
        const s = cur.shortsLockupViewModel;
        const nav = s.onTap && s.onTap.innertubeCommand && s.onTap.innertubeCommand.reelWatchEndpoint;
        const id = nav && nav.videoId ? String(nav.videoId) : '';
        if (id && !seen.has(id)) {
          seen.add(id);
          const overlay = s.overlayMetadata || {};
          const title = cleanText(readRuns(overlay.primaryText) || s.accessibilityText || '').slice(0, 120);
          const views = cleanText(readRuns(overlay.secondaryText));
          const thumbs = s.thumbnail && Array.isArray(s.thumbnail.sources) ? s.thumbnail.sources : [];
          items.push({
            id,
            url: 'https://www.youtube.com/shorts/' + id,
            title: title || 'YouTube Shorts',
            channel: '',
            avatar: '',
            thumbnail: thumbFor(id, thumbs.length ? thumbs[thumbs.length - 1].url : '', true),
            duration: 'Shorts',
            meta: views,
            isShort: true,
            isLive: false
          });
        }
        continue;
      }

      if (Array.isArray(cur)) {
        for (let i = cur.length - 1; i >= 0; i--) stack.push(cur[i]);
      } else {
        for (const k of Object.keys(cur)) {
          if (k === 'responseContext' || k === 'trackingParams' || k === 'clickTrackingParams') continue;
          const val = cur[k];
          if (val && typeof val === 'object') stack.push(val);
        }
      }
    }
    return items.filter((x) => x.title);
  }

  function snapshot() {
    const domItems = scrapeCardsFromDom();
    const jsonItems = domItems.length < 6 ? extractFromInitialData() : [];
    const merged = [];
    const seen = new Set();
    for (const it of [...domItems, ...jsonItems]) {
      if (!it || !it.id || seen.has(it.id)) continue;
      seen.add(it.id);
      merged.push(it);
    }
    if (merged.length > 0) cachedItems = merged;
    const chips = readChipsFromDom();
    const tab = detectTab();
    const query = tab === 'search' ? new URLSearchParams(location.search).get('search_query') || '' : '';

    return {
      tab,
      query,
      href: location.href,
      loggedIn: isLoggedIn(),
      isAnonymousEmptyHome: merged.length === 0 && isAnonymousEmptyHome(),
      loading: merged.length === 0 && document.readyState !== 'complete',
      chips: tab === 'home' ? chips : [],
      activeChip: activeChipLabel,
      items: merged.length > 0 ? merged : cachedItems
    };
  }

  function emit(force) {
    const snap = snapshot();
    const sig =
      snap.tab + '|' + snap.query + '|' + snap.loggedIn + '|' +
      snap.chips.length + '|' + snap.activeChip + '|' +
      snap.items.slice(0, 40).map((i) => i.id + ':' + (i.avatar ? 1 : 0)).join(',');
    if (!force && sig === lastSig) return snap;
    lastSig = sig;
    try {
      if (window.__TTF_DM_BRIDGE__ && typeof window.__TTF_DM_BRIDGE__.send === 'function') {
        window.__TTF_DM_BRIDGE__.send({ type: 'yt-recs-snapshot', data: snap });
      }
    } catch {}
    return snap;
  }

  function scheduleEmit(ms) {
    clearTimeout(emitTimer);
    emitTimer = setTimeout(() => emit(false), ms || 350);
  }

  function selectChip(label) {
    const want = cleanText(label).toLowerCase();
    if (!want) return false;
    const nodes = document.querySelectorAll('yt-chip-cloud-chip-renderer');
    for (const el of nodes) {
      if (cleanText(el.textContent).toLowerCase() === want) {
        activeChipLabel = cleanText(el.textContent);
        cachedItems = [];
        lastSig = '';
        try { el.click(); } catch {}
        setTimeout(() => emit(true), 900);
        setTimeout(() => emit(true), 2100);
        return true;
      }
    }
    return false;
  }

  function loadMore() {
    try {
      window.scrollBy({ top: Math.max(900, window.innerHeight * 2), behavior: 'instant' });
    } catch {
      window.scrollTo(0, document.documentElement.scrollHeight);
    }
    setTimeout(() => emit(true), 850);
    setTimeout(() => emit(true), 1900);
    return true;
  }

  if (typeof MutationObserver !== 'undefined' && document.body) {
    const mo = new MutationObserver(() => scheduleEmit(480));
    mo.observe(document.body, { childList: true, subtree: true });
  }
  window.addEventListener('yt-navigate-finish', () => {
    cachedItems = [];
    lastSig = '';
    setTimeout(() => emit(true), 500);
    setTimeout(() => emit(true), 1500);
  });

  window.__SF_YT_RECS__ = {
    snapshot,
    emit,
    selectChip,
    loadMore
  };

  setTimeout(() => emit(true), 250);
  setTimeout(() => emit(true), 1400);
  return snapshot();
})();`;

module.exports = {
  controller: YT_RECS_CONTROLLER
};
