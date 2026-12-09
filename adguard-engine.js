'use strict';

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const https = require('node:https');

const FILTERS_CATALOG = [
  {
    id: 2,
    key: 'base',
    name: 'Базовый фильтр AdGuard',
    enName: 'AdGuard Base filter',
    description: 'EasyList + основной фильтр AdGuard для качественной блокировки рекламы.',
    url: 'https://filters.adtidy.org/extension/chromium/filters/2_optimized.txt',
    bundledFile: 'filter_2.txt.gz',
    defaultEnabled: true
  },
  {
    id: 1,
    key: 'russian',
    name: 'Русский фильтр AdGuard',
    enName: 'AdGuard Russian filter',
    description: 'Блокировка рекламы на русскоязычных и СНГ-сайтах и видеохостингах.',
    url: 'https://filters.adtidy.org/extension/chromium/filters/1_optimized.txt',
    bundledFile: 'filter_1.txt.gz',
    defaultEnabled: true
  },
  {
    id: 17,
    key: 'urlTracking',
    name: 'Фильтр отслеживания URL',
    enName: 'AdGuard URL Tracking filter',
    description: 'Удаляет трекеры и параметры слежки из запросов и рекламных ссылок.',
    url: 'https://filters.adtidy.org/extension/chromium/filters/17_optimized.txt',
    bundledFile: 'filter_17.txt.gz',
    defaultEnabled: true
  },
  {
    id: 14,
    key: 'annoyances',
    name: 'Фильтр раздражителей AdGuard',
    enName: 'AdGuard Annoyances filter',
    description: 'Скрывает всплывающие баннеры, уведомления о cookie и навязчивые промо-окна.',
    url: 'https://filters.adtidy.org/extension/chromium/filters/14_optimized.txt',
    bundledFile: null,
    defaultEnabled: false
  },
  {
    id: 4,
    key: 'social',
    name: 'Фильтр виджетов соцсетей',
    enName: 'AdGuard Social Media filter',
    description: 'Блокирует сторонние кнопки «Поделиться» и рекламные виджеты соцсетей.',
    url: 'https://filters.adtidy.org/extension/chromium/filters/4_optimized.txt',
    bundledFile: null,
    defaultEnabled: false
  },
  {
    id: 11,
    key: 'mobile',
    name: 'Фильтр мобильной рекламы',
    enName: 'AdGuard Mobile Ads filter',
    description: 'Блокирует мобильные рекламные сети и адаптивные рекламные вставки.',
    url: 'https://filters.adtidy.org/extension/chromium/filters/11_optimized.txt',
    bundledFile: null,
    defaultEnabled: false
  }
];

// Критические правила YouTube (синхронизированы с официальным AdGuard Base)
const BUILTIN_YOUTUBE_RULES = [
  '@@||static.doubleclick.net/instream/ad_status.js$domain=youtube.com',
  '@@||youtube.com/my_video_ad$document',
  '||youtube.com/pagead/',
  '||youtube.com/ptracking',
  '||youtube.com/api/stats/ads',
  '||youtube.com/get_midroll_info',
  '||youtube.com/youtubei/v1/player/ad_break',
  '||googleads.g.doubleclick.net^',
  '||pagead2.googlesyndication.com^',
  '||tpc.googlesyndication.com^',
  '||ad.doubleclick.net^',
  '||pubads.g.doubleclick.net^',
  '||securepubads.g.doubleclick.net^',
  '||s0.2mdn.net^',
  '||adservice.google.com^',
  '||adservice.google.ru^',
  '||adservice.google.com.ua^',
  '||ads.youtube.com^',
  'youtube.com##ytd-ad-slot-renderer',
  'youtube.com##ytd-in-feed-ad-layout-renderer',
  'youtube.com##ytd-display-ad-renderer',
  'youtube.com##ytd-promoted-sparkles-web-renderer',
  'youtube.com##ytd-promoted-video-renderer',
  'youtube.com##ytd-compact-promoted-video-renderer',
  'youtube.com##ytd-banner-promo-renderer',
  'youtube.com##ytd-statement-banner-renderer',
  'youtube.com##ytd-player-legacy-desktop-watch-ads-renderer',
  'youtube.com##ytd-companion-slot-renderer',
  'youtube.com##ytd-action-companion-ad-renderer',
  'youtube.com##ytd-rich-item-renderer:has(> #content > ytd-ad-slot-renderer)',
  'youtube.com##ytd-rich-item-renderer:has(ad-badge-view-model)',
  'youtube.com###masthead-ad',
  'youtube.com###player-ads',
  'youtube.com##.ytp-ad-module',
  'youtube.com##.ytp-ad-overlay-container',
  'youtube.com##.ytp-ad-text-overlay',
  'youtube.com##ytd-merch-shelf-renderer',
  'youtube.com##yt-mealbar-promo-renderer',
  'youtube.com##tp-yt-paper-dialog:has(ytd-enforcement-message-view-model)',
  'youtube.com##ytd-enforcement-message-view-model'
];

// Базовая защита от трекеров (TikTok / Instagram / YouTube / Яндекс / Google)
const BUILTIN_TRACKING_RULES = [
  '||google-analytics.com^',
  '||ssl.google-analytics.com^',
  '||googletagmanager.com^',
  '||analytics.tiktok.com^',
  '||ads.tiktok.com^',
  '||business-api.tiktok.com^',
  '||mon.tiktokv.com^',
  '||mcs-va.tiktokv.com^',
  '||mc.yandex.ru^',
  '||an.yandex.ru^',
  '||top-fwz1.mail.ru^',
  '||connect.facebook.net/signals/',
  '||graph.instagram.com/logging_client_events'
];

// Критические системные / auth / медиа хосты, которые НЕЛЬЗЯ случайно заблокировать
const SAFE_SYSTEM_HOST_SUFFIXES = [
  'sponsor.ajay.app',
  'filters.adtidy.org',
  'accounts.google.com',
  'accounts.youtube.com',
  'jnn-pa.googleapis.com',
  'googlevideo.com',
  'ytimg.com',
  'ggpht.com',
  'cdninstagram.com',
  'fbcdn.net',
  'tiktokcdn.com',
  'tiktokcdn-eu.com',
  'tiktokcdn-us.com',
  'ttwstatic.com',
  'ibytedtos.com',
  'ibyteimg.com'
];

const RESOURCE_TYPE_MAP = {
  mainFrame: 'document',
  subFrame: 'subdocument',
  stylesheet: 'stylesheet',
  script: 'script',
  image: 'image',
  font: 'font',
  object: 'object',
  xhr: 'xmlhttprequest',
  fetch: 'xmlhttprequest',
  ping: 'ping',
  media: 'media',
  webSocket: 'websocket',
  other: 'other'
};

const KNOWN_TYPE_MODIFIERS = new Set([
  'script',
  'image',
  'stylesheet',
  'xmlhttprequest',
  'subdocument',
  'document',
  'media',
  'font',
  'object',
  'ping',
  'websocket',
  'other'
]);

function normalizeHost(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let h = raw.trim().toLowerCase();
  if (h.includes('://')) {
    try {
      h = new URL(h).hostname.toLowerCase();
    } catch {
      return '';
    }
  }
  h = h.replace(/^\.+|\.+$/g, '').replace(/:\d+$/, '');
  if (!h || !/^[a-z0-9.-]+$/.test(h)) return '';
  return h;
}

function getHostname(url) {
  if (!url || typeof url !== 'string') return '';
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function getRegistrableBase(host) {
  if (!host) return '';
  const parts = host.split('.');
  if (parts.length <= 2) return host;
  const last2 = parts.slice(-2).join('.');
  if (/^(co|com|org|net|gov|edu)\.[a-z]{2}$/.test(last2) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return last2;
}

function hostMatchesDomain(host, domain) {
  if (!host || !domain) return false;
  return host === domain || host.endsWith('.' + domain);
}

function isSafeSystemHost(host) {
  if (!host) return true;
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return true;
  for (let i = 0; i < SAFE_SYSTEM_HOST_SUFFIXES.length; i++) {
    if (hostMatchesDomain(host, SAFE_SYSTEM_HOST_SUFFIXES[i])) return true;
  }
  return false;
}

function isProtectedCoreUrl(url) {
  if (!url || typeof url !== 'string') return true;
  if (!url.startsWith('http://') && !url.startsWith('https://')) return true;
  // Защищаем критичные API воспроизведения и комментариев от ложных срабатываний
  if (
    url.includes('youtube.com/youtubei/v1/player?') ||
    url.includes('youtube.com/youtubei/v1/next') ||
    url.includes('youtube.com/youtubei/v1/browse') ||
    url.includes('youtube.com/youtubei/v1/search') ||
    url.includes('youtube.com/youtubei/v1/reel/') ||
    url.includes('youtube.com/s/player/') ||
    url.includes('://www.instagram.com/api/v1/') ||
    url.includes('://www.instagram.com/graphql') ||
    url.includes('://www.tiktok.com/api/')
  ) {
    return true;
  }
  return false;
}

function escapeRegex(str) {
  return str.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
}

function wildcardToRegex(pattern) {
  // Преобразует AdGuard шаблон (* и ^) в RegExp
  let src = '';
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '*') {
      src += '.*';
    } else if (ch === '^') {
      src += '(?:[^a-zA-Z0-9_.%-]|$)';
    } else {
      src += escapeRegex(ch);
    }
  }
  return new RegExp(src, 'i');
}

function extractTokens(str) {
  const matches = String(str || '').toLowerCase().match(/[a-z0-9]{4,}/g);
  return matches || [];
}

function pickBestToken(pattern) {
  const tokens = extractTokens(pattern).filter(
    (t) =>
      t !== 'http' &&
      t !== 'https' &&
      t !== 'www' &&
      t !== 'com' &&
      t !== 'net' &&
      t !== 'org' &&
      t !== 'html' &&
      t !== 'json' &&
      t !== 'static' &&
      t !== 'cdn'
  );
  if (!tokens.length) return '';
  let best = tokens[0];
  for (let i = 1; i < tokens.length; i++) {
    if (tokens[i].length > best.length) best = tokens[i];
  }
  return best;
}

function parseFilterMetadata(text) {
  const meta = { version: '', timeUpdated: '', title: '' };
  const head = text.slice(0, 2048).split(/\r?\n/);
  for (const line of head) {
    if (!line.startsWith('!')) continue;
    const mVer = line.match(/^!\s*Version:\s*(.+)$/i);
    if (mVer) meta.version = mVer[1].trim();
    const mTime = line.match(/^!\s*TimeUpdated:\s*(.+)$/i);
    if (mTime) meta.timeUpdated = mTime[1].trim();
    const mTitle = line.match(/^!\s*Title:\s*(.+)$/i);
    if (mTitle) meta.title = mTitle[1].trim();
  }
  return meta;
}

function createEmptyIndex() {
  return {
    totalNetworkRules: 0,
    totalCosmeticRules: 0,
    blockDomains: new Map(), // domain -> { filterName, rule, thirdParty, types, domains, notDomains, important }
    allowDomains: new Map(), // domain -> { filterName, rule, thirdParty, types, domains, notDomains }
    blockHostPath: new Map(), // host -> Rule[]
    allowHostPath: new Map(), // host -> Rule[]
    blockTokens: new Map(), // token -> Rule[]
    allowTokens: new Map(), // token -> Rule[]
    blockGeneric: [],
    allowGeneric: [],
    cosmeticByDomain: new Map(), // domain -> Set<string>
    cosmeticExceptionsByDomain: new Map() // domain -> Set<string>
  };
}

function addMapArray(map, key, val) {
  let arr = map.get(key);
  if (!arr) {
    arr = [];
    map.set(key, arr);
  }
  arr.push(val);
}

function addMapSet(map, key, val) {
  let set = map.get(key);
  if (!set) {
    set = new Set();
    map.set(key, set);
  }
  set.add(val);
}

function parseRuleLine(rawLine, filterName, idx) {
  if (!rawLine) return false;
  const line = rawLine.trim();
  if (!line || line.startsWith('!') || line.startsWith('[')) return false;

  // Игнорируем scriptlet/extended-css/html-filtering строки здесь (YouTube scriptlets реализованы напрямую)
  if (
    line.includes('#%#') ||
    line.includes('#@%#') ||
    line.includes('#?#') ||
    line.includes('#@?#') ||
    line.includes('$$') ||
    line.includes('$@$') ||
    line.includes('#$#') ||
    line.includes('#@$#')
  ) {
    return false;
  }

  // Косметические правила: domain##selector или domain#@#selector
  const excCosmPos = line.indexOf('#@#');
  if (excCosmPos > 0) {
    const domPart = line.slice(0, excCosmPos).trim().toLowerCase();
    const sel = line.slice(excCosmPos + 3).trim();
    if (!sel || sel.includes(':-abp-') || sel.includes(':contains(') || sel.includes(':has-text(') || sel.includes(':upward(')) {
      return false;
    }
    for (const d of domPart.split(',')) {
      const clean = d.trim();
      if (clean && !clean.startsWith('~') && !clean.includes('*')) {
        addMapSet(idx.cosmeticExceptionsByDomain, clean, sel);
      }
    }
    return true;
  }

  const cosmPos = line.indexOf('##');
  if (cosmPos >= 0) {
    if (cosmPos === 0) {
      // Глобальные ##-правила без домена намеренно не применяем, чтобы не ломать интерфейсы TikTok/Instagram/YouTube
      return false;
    }
    const domPart = line.slice(0, cosmPos).trim().toLowerCase();
    const sel = line.slice(cosmPos + 2).trim();
    if (!sel || sel.includes(':-abp-') || sel.includes(':contains(') || sel.includes(':has-text(') || sel.includes(':upward(') || sel.includes(':matches-css')) {
      return false;
    }
    let added = false;
    for (const d of domPart.split(',')) {
      const clean = d.trim();
      // Индексируем косметику для целевых доменов и любых пользовательских правил
      if (clean && !clean.startsWith('~') && !clean.includes('*')) {
        addMapSet(idx.cosmeticByDomain, clean, sel);
        added = true;
      }
    }
    if (added) idx.totalCosmeticRules++;
    return added;
  }

  // Сетевые правила
  let isAllow = false;
  let body = line;
  if (body.startsWith('@@')) {
    isAllow = true;
    body = body.slice(2);
  }

  // Разбираем модификаторы ($...)
  let pattern = body;
  let optStr = '';
  const dollarIdx = body.lastIndexOf('$');
  // Убедимся, что $ не внутри regex /.../
  if (dollarIdx > 0 && !(body.startsWith('/') && body.endsWith('/'))) {
    const candidateOpt = body.slice(dollarIdx + 1);
    if (!candidateOpt.includes('/') || candidateOpt.includes('domain=') || candidateOpt.includes('redirect')) {
      pattern = body.slice(0, dollarIdx);
      optStr = candidateOpt;
    }
  }

  if (!pattern) return false;

  let thirdParty = null; // true | false | null
  let important = false;
  let domains = null;
  let notDomains = null;
  let types = null;
  let notTypes = null;

  if (optStr) {
    const parts = optStr.split(',');
    let sawPositiveDomain = false;
    for (const rawOpt of parts) {
      const opt = rawOpt.trim().toLowerCase();
      if (!opt) continue;
      if (
        opt === 'badfilter' ||
        opt === 'csp' ||
        opt.startsWith('csp=') ||
        opt.startsWith('removeparam') ||
        opt.startsWith('replace=') ||
        opt.startsWith('stealth') ||
        opt.startsWith('denyallow=') ||
        opt === 'elemhide' ||
        opt === 'generichide' ||
        opt === 'genericblock' ||
        opt === 'specifichide' ||
        opt === 'jsinject' ||
        opt === 'extension' ||
        opt === 'content' ||
        opt === 'urlblock' ||
        opt === 'popup' ||
        opt === 'popunder' ||
        opt.startsWith('redirect') ||
        opt.startsWith('permissions=') ||
        opt.startsWith('header=') ||
        opt.startsWith('cookie=') ||
        opt.startsWith('jsonprune=')
      ) {
        return false;
      }
      if (opt === 'third-party' || opt === '3p') {
        thirdParty = true;
      } else if (opt === '~third-party' || opt === '1p' || opt === 'first-party') {
        thirdParty = false;
      } else if (opt === 'important') {
        important = true;
      } else if (opt === 'all') {
        continue;
      } else if (opt.startsWith('domain=')) {
        const list = opt.slice(7).split('|');
        for (const d of list) {
          const td = d.trim();
          if (!td) continue;
          if (td.startsWith('~')) {
            if (!td.includes('*')) {
              if (!notDomains) notDomains = [];
              notDomains.push(td.slice(1));
            }
          } else {
            sawPositiveDomain = true;
            if (!td.includes('*')) {
              if (!domains) domains = [];
              domains.push(td);
            }
          }
        }
      } else if (opt.startsWith('~') && KNOWN_TYPE_MODIFIERS.has(opt.slice(1))) {
        if (!notTypes) notTypes = new Set();
        notTypes.add(opt.slice(1));
      } else if (KNOWN_TYPE_MODIFIERS.has(opt)) {
        if (!types) types = new Set();
        types.add(opt);
      } else if (isAllow) {
        // Незнакомый модификатор в @@-правиле нельзя игнорировать (иначе станет глобальным исключением)
        return false;
      }
    }
    // Если были указаны только wildcard-домены вроде domain=foo.*, не превращаем правило в глобальное!
    if (sawPositiveDomain && (!domains || !domains.length)) {
      return false;
    }
  }

  // Правила только с $document не применяем как общие сетевые блокировки или исключения подресурсов
  if (types && types.size === 1 && types.has('document')) {
    return false;
  }

  const ruleObj = {
    rule: line,
    filterName,
    isAllow,
    thirdParty,
    important,
    domains,
    notDomains,
    types,
    notTypes,
    hostOnly: '',
    prefix: '',
    regex: null
  };

  // Быстрый путь 1: чистое доменное правило ||example.com^ (самые частые — 80% списка!)
  const pureDomMatch = pattern.match(/^\|\|([a-z0-9.-]+\.[a-z]{2,})\^?\|?$/i);
  if (pureDomMatch) {
    const dom = pureDomMatch[1].toLowerCase();
    ruleObj.hostOnly = dom;
    const targetMap = isAllow ? idx.allowDomains : idx.blockDomains;
    const existing = targetMap.get(dom);
    // Сохраняем более строгое/общее правило; если уже есть с модификаторами — кладем в hostPath bucket
    if (!existing && !domains && !notDomains && !types && !notTypes && thirdParty === null) {
      targetMap.set(dom, ruleObj);
    } else if (!existing && !isAllow && !domains && !notDomains) {
      targetMap.set(dom, ruleObj);
    } else {
      addMapArray(isAllow ? idx.allowHostPath : idx.blockHostPath, dom, ruleObj);
    }
    idx.totalNetworkRules++;
    return true;
  }

  // Быстрый путь 2: якорь домена с путём ||example.com/path...
  const hostPathMatch = pattern.match(/^\|\|([a-z0-9.-]+\.[a-z]{2,})(\/.*)$/i);
  if (hostPathMatch) {
    const dom = hostPathMatch[1].toLowerCase();
    const rest = hostPathMatch[2];
    ruleObj.hostOnly = dom;
    if (!rest.includes('*') && !rest.includes('^') && !rest.endsWith('|')) {
      ruleObj.prefix = rest.toLowerCase();
    } else {
      const cleanRest = rest.endsWith('|') ? rest.slice(0, -1) : rest;
      try {
        ruleObj.regex = wildcardToRegex(cleanRest);
      } catch {
        return false;
      }
    }
    addMapArray(isAllow ? idx.allowHostPath : idx.blockHostPath, dom, ruleObj);
    idx.totalNetworkRules++;
    return true;
  }

  // Regex правило /.../
  if (pattern.length > 2 && pattern.startsWith('/') && pattern.endsWith('/')) {
    try {
      ruleObj.regex = new RegExp(pattern.slice(1, -1), 'i');
    } catch {
      return false;
    }
    if (isAllow) idx.allowGeneric.push(ruleObj);
    else idx.blockGeneric.push(ruleObj);
    idx.totalNetworkRules++;
    return true;
  }

  // Обычное подстрочное / wildcard правило
  let cleanPat = pattern;
  if (cleanPat.startsWith('||')) cleanPat = cleanPat.slice(2);
  if (cleanPat.startsWith('|')) cleanPat = cleanPat.slice(1);
  if (cleanPat.endsWith('|')) cleanPat = cleanPat.slice(0, -1);
  if (cleanPat.length < 4) return false;

  if (!cleanPat.includes('*') && !cleanPat.includes('^')) {
    ruleObj.prefix = cleanPat.toLowerCase();
  } else {
    try {
      ruleObj.regex = wildcardToRegex(cleanPat);
    } catch {
      return false;
    }
  }

  const token = pickBestToken(cleanPat);
  if (token) {
    addMapArray(isAllow ? idx.allowTokens : idx.blockTokens, token, ruleObj);
  } else {
    if (isAllow) idx.allowGeneric.push(ruleObj);
    else idx.blockGeneric.push(ruleObj);
  }
  idx.totalNetworkRules++;
  return true;
}

function ruleOptionsMatch(rule, ctx) {
  if (rule.thirdParty !== null && rule.thirdParty !== ctx.isThirdParty) return false;
  if (rule.types && !rule.types.has(ctx.resType)) return false;
  if (rule.notTypes && rule.notTypes.has(ctx.resType)) return false;
  if (rule.domains) {
    if (!ctx.pageHost) return false;
    let ok = false;
    for (let i = 0; i < rule.domains.length; i++) {
      if (hostMatchesDomain(ctx.pageHost, rule.domains[i])) {
        ok = true;
        break;
      }
    }
    if (!ok) return false;
  }
  if (rule.notDomains && ctx.pageHost) {
    for (let i = 0; i < rule.notDomains.length; i++) {
      if (hostMatchesDomain(ctx.pageHost, rule.notDomains[i])) return false;
    }
  }
  return true;
}

function rulePatternMatches(rule, ctx) {
  if (rule.hostOnly) {
    if (!hostMatchesDomain(ctx.reqHost, rule.hostOnly)) return false;
    if (rule.prefix) {
      return ctx.pathLower.includes(rule.prefix);
    }
    if (rule.regex) {
      return rule.regex.test(ctx.pathLower);
    }
    return true;
  }
  if (rule.prefix) return ctx.urlLower.includes(rule.prefix);
  if (rule.regex) return rule.regex.test(ctx.urlLower);
  return false;
}

function matchInBucket(list, ctx) {
  if (!list) return null;
  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    if (ruleOptionsMatch(r, ctx) && rulePatternMatches(r, ctx)) {
      return r;
    }
  }
  return null;
}

function downloadText(url, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': 'SocialFloat/3.0 AdGuardFilterUpdater',
          'Accept-Encoding': 'gzip, deflate'
        },
        timeout: timeoutMs
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          downloadText(res.headers.location, timeoutMs).then(resolve, reject);
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error(`HTTP ${res.statusCode}`));
          return;
        }
        const chunks = [];
        const enc = (res.headers['content-encoding'] || '').toLowerCase();
        let stream = res;
        if (enc === 'gzip') stream = res.pipe(zlib.createGunzip());
        else if (enc === 'deflate') stream = res.pipe(zlib.createInflate());
        stream.on('data', (c) => chunks.push(c));
        stream.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        stream.on('error', reject);
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('Timeout'));
    });
    req.on('error', reject);
  });
}

class AdGuardEngine {
  constructor(options) {
    this.userDataDir = options.userDataDir;
    this.bundledFiltersDir = options.bundledFiltersDir;
    this.onChange = typeof options.onChange === 'function' ? options.onChange : () => {};

    this.baseDir = path.join(this.userDataDir, 'adguard');
    this.filtersCacheDir = path.join(this.baseDir, 'filters');
    this.configFile = path.join(this.baseDir, 'config.json');

    this.config = this._loadConfig();
    this.index = createEmptyIndex();
    this.filterStats = {};
    this.sessionBlocked = 0;
    this.log = [];
    this.maxLogEntries = 200;
    this.updating = false;
    this._saveTimer = null;

    this.rebuildIndex();
  }

  _defaultConfig() {
    const filters = {};
    for (const f of FILTERS_CATALOG) {
      filters[f.id] = {
        enabled: Boolean(f.defaultEnabled),
        version: '',
        timeUpdated: '',
        ruleCount: 0
      };
    }
    return {
      enabled: true,
      youtubeAdBlock: true,
      cosmeticFiltering: true,
      trackingProtection: true,
      autoUpdate: true,
      allowlist: [],
      userRules:
        '! Пользовательские правила AdGuard (одно правило на строку)\n' +
        '! Примеры:\n' +
        '! ||ads.example.com^\n' +
        '! @@||allowed.example.com^\n' +
        '! youtube.com##.some-banner\n',
      filters,
      totalBlocked: 0,
      lastUpdatedAt: null
    };
  }

  _loadConfig() {
    const def = this._defaultConfig();
    try {
      if (!fs.existsSync(this.configFile)) return def;
      const raw = fs.readFileSync(this.configFile, 'utf8').replace(/^\uFEFF/, '');
      const parsed = JSON.parse(raw);
      const merged = {
        ...def,
        ...parsed,
        allowlist: Array.isArray(parsed.allowlist)
          ? [...new Set(parsed.allowlist.map(normalizeHost).filter(Boolean))]
          : [],
        filters: { ...def.filters }
      };
      if (parsed.filters && typeof parsed.filters === 'object') {
        for (const f of FILTERS_CATALOG) {
          if (parsed.filters[f.id] && typeof parsed.filters[f.id] === 'object') {
            merged.filters[f.id] = {
              ...def.filters[f.id],
              ...parsed.filters[f.id],
              enabled: Boolean(parsed.filters[f.id].enabled)
            };
          }
        }
      }
      return merged;
    } catch {
      return def;
    }
  }

  _saveConfig(immediate = false) {
    const writeNow = () => {
      try {
        fs.mkdirSync(this.baseDir, { recursive: true });
        fs.writeFileSync(this.configFile, JSON.stringify(this.config, null, 2), 'utf8');
      } catch {}
    };
    if (immediate) {
      if (this._saveTimer) {
        clearTimeout(this._saveTimer);
        this._saveTimer = null;
      }
      writeNow();
      return;
    }
    if (this._saveTimer) return;
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null;
      writeNow();
    }, 1500);
  }

  _readFilterText(filterDef) {
    // 1. Сначала пробуем свежий скачанный кэш из %APPDATA%\SocialFloat\adguard\filters\
    const cachedGz = path.join(this.filtersCacheDir, `filter_${filterDef.id}.txt.gz`);
    const cachedTxt = path.join(this.filtersCacheDir, `filter_${filterDef.id}.txt`);
    try {
      if (fs.existsSync(cachedGz)) {
        return zlib.gunzipSync(fs.readFileSync(cachedGz)).toString('utf8');
      }
      if (fs.existsSync(cachedTxt)) {
        return fs.readFileSync(cachedTxt, 'utf8');
      }
    } catch {}

    // 2. Затем встроенный официальный снимок AdGuard
    if (filterDef.bundledFile && this.bundledFiltersDir) {
      const bundledPath = path.join(this.bundledFiltersDir, filterDef.bundledFile);
      try {
        if (fs.existsSync(bundledPath)) {
          return zlib.gunzipSync(fs.readFileSync(bundledPath)).toString('utf8');
        }
      } catch {}
    }

    return '';
  }

  rebuildIndex() {
    const t0 = Date.now();
    const idx = createEmptyIndex();

    // 1. Встроенный YouTube AdGuard Shield
    if (this.config.youtubeAdBlock) {
      for (const line of BUILTIN_YOUTUBE_RULES) {
        parseRuleLine(line, 'AdGuard YouTube Shield', idx);
      }
    }

    // 2. Базовая защита от трекеров
    if (this.config.trackingProtection) {
      for (const line of BUILTIN_TRACKING_RULES) {
        parseRuleLine(line, 'Защита от трекеров', idx);
      }
    }

    // 3. Активные официальные фильтры AdGuard
    for (const f of FILTERS_CATALOG) {
      const st = this.config.filters[f.id] || { enabled: false };
      let count = 0;
      let meta = { version: st.version || '', timeUpdated: st.timeUpdated || '' };
      if (st.enabled) {
        const text = this._readFilterText(f);
        if (text) {
          const parsedMeta = parseFilterMetadata(text);
          if (parsedMeta.version) meta.version = parsedMeta.version;
          if (parsedMeta.timeUpdated) meta.timeUpdated = parsedMeta.timeUpdated;
          const lines = text.split(/\r?\n/);
          for (let i = 0; i < lines.length; i++) {
            if (parseRuleLine(lines[i], f.name, idx)) count++;
          }
        }
      }
      this.filterStats[f.id] = {
        ruleCount: count,
        version: meta.version,
        timeUpdated: meta.timeUpdated,
        downloaded: this._hasLocalFilter(f)
      };
      if (this.config.filters[f.id]) {
        this.config.filters[f.id].ruleCount = count;
        if (meta.version) this.config.filters[f.id].version = meta.version;
        if (meta.timeUpdated) this.config.filters[f.id].timeUpdated = meta.timeUpdated;
      }
    }

    // 4. Пользовательские правила
    if (this.config.userRules) {
      const lines = String(this.config.userRules).split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        parseRuleLine(lines[i], 'Пользовательские правила', idx);
      }
    }

    this.index = idx;
    this.lastCompileMs = Date.now() - t0;
  }

  _hasLocalFilter(filterDef) {
    if (fs.existsSync(path.join(this.filtersCacheDir, `filter_${filterDef.id}.txt.gz`))) return true;
    if (fs.existsSync(path.join(this.filtersCacheDir, `filter_${filterDef.id}.txt`))) return true;
    if (filterDef.bundledFile && this.bundledFiltersDir) {
      if (fs.existsSync(path.join(this.bundledFiltersDir, filterDef.bundledFile))) return true;
    }
    return false;
  }

  isHostAllowlisted(host) {
    const h = normalizeHost(host);
    if (!h) return false;
    for (let i = 0; i < this.config.allowlist.length; i++) {
      if (hostMatchesDomain(h, this.config.allowlist[i])) return true;
    }
    return false;
  }

  matchRequest(details) {
    if (!this.config.enabled) return null;
    if (!details || !details.url) return null;
    if (details.resourceType === 'mainFrame') return null;

    const url = details.url;
    if (isProtectedCoreUrl(url)) return null;

    const reqHost = getHostname(url);
    if (!reqHost || isSafeSystemHost(reqHost)) return null;

    const pageUrl = details.referrer || (details.webContents && typeof details.webContents.getURL === 'function' ? details.webContents.getURL() : '') || '';
    const pageHost = getHostname(pageUrl);

    if (this.isHostAllowlisted(pageHost) || this.isHostAllowlisted(reqHost)) {
      return null;
    }

    let pathLower = '/';
    try {
      const u = new URL(url);
      pathLower = (u.pathname + u.search).toLowerCase();
    } catch {}

    const reqBase = getRegistrableBase(reqHost);
    const pageBase = getRegistrableBase(pageHost);
    const isThirdParty = Boolean(pageBase && reqBase && reqBase !== pageBase);
    const resType = RESOURCE_TYPE_MAP[details.resourceType] || 'other';

    const ctx = {
      url,
      urlLower: url.toLowerCase(),
      reqHost,
      pageHost,
      pathLower,
      isThirdParty,
      resType
    };

    const idx = this.index;

    // 1. Сначала проверяем исключения (@@)
    const hostParts = reqHost.split('.');
    const candidateHosts = [];
    for (let i = 0; i <= hostParts.length - 2; i++) {
      candidateHosts.push(hostParts.slice(i).join('.'));
    }

    for (let i = 0; i < candidateHosts.length; i++) {
      const dom = candidateHosts[i];
      const allowDom = idx.allowDomains.get(dom);
      if (allowDom && ruleOptionsMatch(allowDom, ctx)) return null;
      const allowPathHit = matchInBucket(idx.allowHostPath.get(dom), ctx);
      if (allowPathHit) return null;
    }

    const tokens = extractTokens(ctx.urlLower);
    for (let i = 0; i < tokens.length; i++) {
      const allowTokHit = matchInBucket(idx.allowTokens.get(tokens[i]), ctx);
      if (allowTokHit) return null;
    }
    if (idx.allowGeneric.length && matchInBucket(idx.allowGeneric, ctx)) {
      return null;
    }

    // 2. Проверяем блокирующие правила
    let matched = null;
    for (let i = 0; i < candidateHosts.length; i++) {
      const dom = candidateHosts[i];
      const blockDom = idx.blockDomains.get(dom);
      if (blockDom && ruleOptionsMatch(blockDom, ctx)) {
        matched = blockDom;
        break;
      }
      const blockPathHit = matchInBucket(idx.blockHostPath.get(dom), ctx);
      if (blockPathHit) {
        matched = blockPathHit;
        break;
      }
    }

    if (!matched) {
      for (let i = 0; i < tokens.length; i++) {
        const hit = matchInBucket(idx.blockTokens.get(tokens[i]), ctx);
        if (hit) {
          matched = hit;
          break;
        }
      }
    }

    if (!matched && idx.blockGeneric.length) {
      matched = matchInBucket(idx.blockGeneric, ctx);
    }

    if (!matched) return null;

    this.sessionBlocked += 1;
    this.config.totalBlocked = (this.config.totalBlocked || 0) + 1;
    this._saveConfig(false);

    this.log.unshift({
      ts: Date.now(),
      url: url.slice(0, 260),
      host: reqHost,
      pageHost: pageHost || '',
      type: resType,
      filterName: matched.filterName,
      rule: matched.rule.slice(0, 140)
    });
    if (this.log.length > this.maxLogEntries) {
      this.log.length = this.maxLogEntries;
    }

    return matched;
  }

  getPageConfig(url) {
    const host = getHostname(url);
    const allowlisted = this.isHostAllowlisted(host);
    const active = Boolean(this.config.enabled && !allowlisted);
    const isYoutube = hostMatchesDomain(host, 'youtube.com') || hostMatchesDomain(host, 'youtu.be');

    const cssSelectors = [];
    if (active && this.config.cosmeticFiltering && host) {
      const parts = host.split('.');
      const exceptions = new Set();
      for (let i = 0; i <= parts.length - 2; i++) {
        const d = parts.slice(i).join('.');
        const ex = this.index.cosmeticExceptionsByDomain.get(d);
        if (ex) {
          for (const s of ex) exceptions.add(s);
        }
      }
      const seen = new Set();
      for (let i = 0; i <= parts.length - 2; i++) {
        const d = parts.slice(i).join('.');
        const set = this.index.cosmeticByDomain.get(d);
        if (!set) continue;
        for (const sel of set) {
          if (exceptions.has(sel) || seen.has(sel)) continue;
          seen.add(sel);
          cssSelectors.push(sel);
          if (cssSelectors.length >= 250) break;
        }
        if (cssSelectors.length >= 250) break;
      }
    }

    return {
      enabled: active,
      globalEnabled: Boolean(this.config.enabled),
      allowlisted,
      host,
      youtubeAdBlock: Boolean(active && isYoutube && this.config.youtubeAdBlock),
      cosmeticFiltering: Boolean(active && this.config.cosmeticFiltering),
      cssSelectors
    };
  }

  getState() {
    const filtersList = FILTERS_CATALOG.map((f) => {
      const st = this.config.filters[f.id] || {};
      const runtime = this.filterStats[f.id] || {};
      return {
        id: f.id,
        key: f.key,
        name: f.name,
        enName: f.enName,
        description: f.description,
        url: f.url,
        enabled: Boolean(st.enabled),
        version: runtime.version || st.version || '',
        timeUpdated: runtime.timeUpdated || st.timeUpdated || '',
        ruleCount: runtime.ruleCount || 0,
        downloaded: Boolean(runtime.downloaded)
      };
    });

    return {
      enabled: Boolean(this.config.enabled),
      youtubeAdBlock: Boolean(this.config.youtubeAdBlock),
      cosmeticFiltering: Boolean(this.config.cosmeticFiltering),
      trackingProtection: Boolean(this.config.trackingProtection),
      autoUpdate: Boolean(this.config.autoUpdate),
      allowlist: [...this.config.allowlist],
      userRules: String(this.config.userRules || ''),
      filters: filtersList,
      stats: {
        totalBlocked: this.config.totalBlocked || 0,
        sessionBlocked: this.sessionBlocked,
        networkRules: this.index.totalNetworkRules,
        cosmeticRules: this.index.totalCosmeticRules,
        compileMs: this.lastCompileMs || 0,
        lastUpdatedAt: this.config.lastUpdatedAt || null
      },
      updating: this.updating
    };
  }

  getLog() {
    return this.log.slice(0, this.maxLogEntries);
  }

  clearLog() {
    this.log = [];
    this.onChange();
    return [];
  }

  resetStats() {
    this.sessionBlocked = 0;
    this.config.totalBlocked = 0;
    this._saveConfig(true);
    this.onChange();
    return this.getState();
  }

  updateSettings(patch) {
    if (!patch || typeof patch !== 'object') return this.getState();
    let needRebuild = false;

    if (typeof patch.enabled === 'boolean') {
      this.config.enabled = patch.enabled;
    }
    if (typeof patch.youtubeAdBlock === 'boolean' && patch.youtubeAdBlock !== this.config.youtubeAdBlock) {
      this.config.youtubeAdBlock = patch.youtubeAdBlock;
      needRebuild = true;
    }
    if (typeof patch.cosmeticFiltering === 'boolean') {
      this.config.cosmeticFiltering = patch.cosmeticFiltering;
    }
    if (typeof patch.trackingProtection === 'boolean' && patch.trackingProtection !== this.config.trackingProtection) {
      this.config.trackingProtection = patch.trackingProtection;
      needRebuild = true;
    }
    if (typeof patch.autoUpdate === 'boolean') {
      this.config.autoUpdate = patch.autoUpdate;
    }
    if (typeof patch.userRules === 'string' && patch.userRules !== this.config.userRules) {
      this.config.userRules = patch.userRules.slice(0, 200000);
      needRebuild = true;
    }
    if (Array.isArray(patch.allowlist)) {
      this.config.allowlist = [...new Set(patch.allowlist.map(normalizeHost).filter(Boolean))];
    }

    if (needRebuild) this.rebuildIndex();
    this._saveConfig(true);
    this.onChange();
    return this.getState();
  }

  async toggleFilter(filterId, enabled) {
    const id = Number(filterId);
    const def = FILTERS_CATALOG.find((f) => f.id === id);
    if (!def) return this.getState();

    if (!this.config.filters[id]) {
      this.config.filters[id] = { enabled: false, version: '', timeUpdated: '', ruleCount: 0 };
    }
    this.config.filters[id].enabled = Boolean(enabled);

    // Если фильтр включён, но локальной копии ещё нет — сразу скачаем официальный список
    if (enabled && !this._hasLocalFilter(def)) {
      try {
        await this._downloadSingleFilter(def);
      } catch {}
    }

    this.rebuildIndex();
    this._saveConfig(true);
    this.onChange();
    return this.getState();
  }

  addAllowlistDomain(rawDomain) {
    const h = normalizeHost(rawDomain);
    if (!h) return this.getState();
    if (!this.config.allowlist.includes(h)) {
      this.config.allowlist.push(h);
      this._saveConfig(true);
      this.onChange();
    }
    return this.getState();
  }

  removeAllowlistDomain(rawDomain) {
    const h = normalizeHost(rawDomain);
    const next = this.config.allowlist.filter((d) => d !== h);
    if (next.length !== this.config.allowlist.length) {
      this.config.allowlist = next;
      this._saveConfig(true);
      this.onChange();
    }
    return this.getState();
  }

  async _downloadSingleFilter(def) {
    const text = await downloadText(def.url, 25000);
    if (!text || text.length < 200) throw new Error('Пустой ответ фильтра');
    fs.mkdirSync(this.filtersCacheDir, { recursive: true });
    const gz = zlib.gzipSync(Buffer.from(text, 'utf8'), { level: 6 });
    fs.writeFileSync(path.join(this.filtersCacheDir, `filter_${def.id}.txt.gz`), gz);
    const meta = parseFilterMetadata(text);
    if (this.config.filters[def.id]) {
      if (meta.version) this.config.filters[def.id].version = meta.version;
      if (meta.timeUpdated) this.config.filters[def.id].timeUpdated = meta.timeUpdated;
    }
    return meta;
  }

  async updateAllFilters() {
    if (this.updating) return { ok: false, busy: true, state: this.getState() };
    this.updating = true;
    this.onChange();

    const updated = [];
    const failed = [];
    try {
      const targets = FILTERS_CATALOG.filter((f) => this.config.filters[f.id] && this.config.filters[f.id].enabled);
      await Promise.all(
        targets.map(async (def) => {
          try {
            await this._downloadSingleFilter(def);
            updated.push(def.id);
          } catch (err) {
            failed.push({ id: def.id, name: def.name, error: err.message });
          }
        })
      );
      if (updated.length > 0) {
        this.config.lastUpdatedAt = Date.now();
        this.rebuildIndex();
        this._saveConfig(true);
      }
      return { ok: failed.length === 0, updated, failed, state: this.getState() };
    } finally {
      this.updating = false;
      this.onChange();
    }
  }
}

module.exports = {
  AdGuardEngine,
  FILTERS_CATALOG
};
