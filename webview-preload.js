'use strict';

const { ipcRenderer, webFrame } = require('electron');

/**
 * Единый прелоад гостевых <webview> для TikTok, Instagram и YouTube.
 * Определяет домен и пассивно подключает лёгкий перехватчик JSON-ответов
 * только для текущей платформы, не модифицируя запросы сайтов.
 */

const TIKTOK_NET_TAP = `(() => {
  if (window.__TTF_NET_TAP_V2__) return;
  window.__TTF_NET_TAP__ = true;
  window.__TTF_NET_TAP_V2__ = true;

  const store = (window.__TTF_NET_STORE__ = window.__TTF_NET_STORE__ || {
    videos: new Map(),
    liveIds: new Set(),
    commentsByVideo: new Map(),
    repliesByComment: new Map(),
    contacts: new Map(),
    stories: new Map(),
    lastAwemeId: null,
    lastDigg: null,
    lastRepost: null,
    listeners: []
  });
  if (!store.liveIds) store.liveIds = new Set();
  if (!store.contacts) store.contacts = new Map();
  if (!store.stories) store.stories = new Map();
  if (!('lastDigg' in store)) store.lastDigg = null;
  if (!('lastRepost' in store)) store.lastRepost = null;

  function emit(kind, payload) {
    for (const fn of store.listeners) {
      try { fn(kind, payload); } catch {}
    }
  }

  function firstUrl(obj) {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    if (Array.isArray(obj.url_list) && obj.url_list.length) return obj.url_list[0];
    if (Array.isArray(obj.urlList) && obj.urlList.length) return obj.urlList[0];
    return '';
  }

  function pickAvatar(user) {
    if (!user) return '';
    return (
      firstUrl(user.avatar_thumb) ||
      firstUrl(user.avatarThumb) ||
      firstUrl(user.avatar_medium) ||
      firstUrl(user.avatarLarger) ||
      firstUrl(user.avatar_larger) ||
      firstUrl(user.avatar) ||
      ''
    );
  }

  function addContact(u, orderHint) {
    if (!u || typeof u !== 'object') return;
    const handle = String(u.unique_id || u.uniqueId || u.handle || '').replace(/^@/, '').trim();
    const uid = String(u.uid || u.id || u.sec_uid || u.secUid || handle || '').trim();
    const name = String(u.nickname || u.nick_name || u.displayName || handle || '').trim();
    if (!uid && !handle && !name) return;
    const key = (handle || uid || name).toLowerCase();
    const prev = store.contacts.get(key) || {};
    store.contacts.set(key, {
      id: uid || prev.id || key,
      secUid: String(u.sec_uid || u.secUid || prev.secUid || ''),
      handle: handle || prev.handle || '',
      name: name || prev.name || handle || 'Пользователь',
      avatar: pickAvatar(u) || prev.avatar || '',
      order: typeof orderHint === 'number' ? orderHint : (prev.order ?? store.contacts.size)
    });
  }

  function extractCommentMedia(c) {
    const images = [];
    if (Array.isArray(c.image_list)) {
      for (const img of c.image_list) {
        if (!img) continue;
        const thumb =
          firstUrl(img.medium_url) ||
          firstUrl(img.crop_url) ||
          firstUrl(img.origin_url) ||
          firstUrl(img);
        const full = firstUrl(img.origin_url) || thumb;
        if (thumb) images.push({ thumb, full, kind: 'photo' });
      }
    }

    let sticker = null;
    if (c.sticker && typeof c.sticker === 'object') {
      const anim =
        firstUrl(c.sticker.animate_url) ||
        firstUrl(c.sticker.webp_url) ||
        firstUrl(c.sticker.gif_url);
      const stat = firstUrl(c.sticker.static_url);
      const src = anim || stat;
      if (src) {
        sticker = {
          thumb: src,
          full: src,
          kind: anim ? 'gif' : 'sticker',
          width: Number(c.sticker.width || 0),
          height: Number(c.sticker.height || 0)
        };
      }
    }

    return { images, sticker };
  }

  function normalizeComment(c) {
    if (!c || typeof c !== 'object') return null;
    const cid = String(c.cid || c.id || '');
    const user = c.user || {};
    const media = extractCommentMedia(c);
    return {
      cid: cid || 'c_' + Math.random().toString(36).slice(2, 10),
      awemeId: String(c.aweme_id || ''),
      text: String(c.text || '').trim(),
      createTime: Number(c.create_time || 0),
      diggCount: Number(c.digg_count || 0),
      userDigged: Boolean(c.user_digged === 1 || c.user_digged === true),
      replyCount: Number(c.reply_comment_total || 0),
      isAuthorDigged: Boolean(c.is_author_digged),
      labelText: String(c.label_text || ''),
      authorName: String(user.nickname || user.unique_id || 'Пользователь'),
      authorHandle: String(user.unique_id || ''),
      avatar: pickAvatar(user),
      replyToUser: c.reply_to_username ? String(c.reply_to_username) : '',
      images: media.images,
      sticker: media.sticker,
      source: 'api'
    };
  }

  function handleJson(url, data) {
    if (!data || typeof data !== 'object') return;

    if (url.includes('/item/digg') || url.includes('/commit/item/digg')) {
      const isDiggMatch = url.match(/[?&]type=(\\d+)/);
      const inferredDigg = isDiggMatch ? Number(isDiggMatch[1]) : undefined;
      const awemeMatch = url.match(/[?&]aweme_id=([^&]+)/);
      const awemeId = awemeMatch ? decodeURIComponent(awemeMatch[1]) : '';
      store.lastDigg = {
        at: Date.now(),
        statusCode: Number(data.status_code ?? data.statusCode ?? 0),
        isDigg: inferredDigg,
        awemeId
      };
      if (awemeId && store.videos.has(awemeId) && typeof inferredDigg === 'number') {
        store.videos.get(awemeId).liked = inferredDigg === 1;
      }
      emit('digg', store.lastDigg);
      return;
    }

    let repostPath = '';
    try { repostPath = new URL(url, location.href).pathname; } catch { repostPath = url.split('?')[0]; }
    if (
      /(?:upvote|repost)/i.test(repostPath) &&
      (/\\/(?:create|delete|remove|cancel|commit|add|del)(?:\\/|$)/i.test(repostPath) ||
        /[?&](?:action_type|type)=/i.test(url))
    ) {
      const awemeMatch = url.match(/[?&](?:item_id|aweme_id)=([^&]+)/);
      const awemeId =
        (awemeMatch ? decodeURIComponent(awemeMatch[1]) : '') ||
        String(data.item_id || data.aweme_id || '');
      const isRemove =
        /delete|remove|cancel|\\/del(?:\\/|$)/i.test(repostPath) ||
        /[?&](?:action_type=(?:2|0)|type=0)/i.test(url) ||
        data.upvote_status === 0 ||
        data.is_reposted === false;
      store.lastRepost = {
        at: Date.now(),
        statusCode: Number(data.status_code ?? data.statusCode ?? (data.ok === false ? -1 : 0)),
        awemeId,
        reposted: !isRemove,
        url
      };
      if (awemeId && store.videos.has(awemeId) && store.lastRepost.statusCode === 0) {
        store.videos.get(awemeId).reposted = !isRemove;
      }
      emit('repost', store.lastRepost);
      return;
    }

    if (
      url.includes('/api/recommend/item_list') ||
      url.includes('/api/post/item_list') ||
      url.includes('/api/preload/item_list') ||
      url.includes('/api/item/detail')
    ) {
      const list = Array.isArray(data.itemList)
        ? data.itemList
        : data.itemInfo && data.itemInfo.itemStruct
          ? [data.itemInfo.itemStruct]
          : [];
      for (const item of list) {
        if (!item || !item.id) continue;
        const id = String(item.id);
        const itemRoomId = String(item.roomId || item.room_id || '');
        const isLiveItem = Boolean(
          Number(item.aweme_type ?? item.awemeType) === 101 ||
          item.liveRoomInfo ||
          item.live_room ||
          item.live_room_info ||
          item.cellRoom ||
          item.cell_room ||
          item.rawLiveData ||
          item.liveRoom ||
          item.liveData ||
          item.live_data ||
          item.isLive === true ||
          item.is_live === true ||
          /^live$/i.test(String(item.cardType || item.itemType || '')) ||
          (itemRoomId && itemRoomId !== '0' && (!item.video || !Number(item.video.duration)))
        );
        if (isLiveItem) {
          store.liveIds.add(id);
          if (itemRoomId && itemRoomId !== '0') store.liveIds.add(itemRoomId);
        }
        const author = item.author || {};
        const stats = item.stats || item.statsV2 || {};
        const music = item.music || {};
        store.videos.set(id, {
          id,
          isLive: isLiveItem,
          desc: String(item.desc || ''),
          authorHandle: String(author.uniqueId || ''),
          authorName: String(author.nickname || author.uniqueId || ''),
          avatar: pickAvatar(author),
          musicTitle: String(music.title || ''),
          musicAuthor: String(music.authorName || ''),
          likes: Number(stats.diggCount || 0),
          comments: Number(stats.commentCount || 0),
          shares: Number(stats.shareCount || 0),
          liked: Boolean(item.digged),
          reposted: Boolean(item.isReposted)
        });
      }
      emit('feed', { count: list.length });
      return;
    }

    if (url.includes('/comment/list/reply')) {
      const rawList = Array.isArray(data.comments) ? data.comments : [];
      const parsed = rawList.map(normalizeComment).filter(Boolean);
      const commentIdMatch = url.match(/[?&]comment_id=([^&]+)/);
      const parentId = commentIdMatch ? decodeURIComponent(commentIdMatch[1]) : '';
      if (parentId && parsed.length) {
        const existing = store.repliesByComment.get(parentId) || [];
        const map = new Map(existing.map((item) => [item.cid, item]));
        for (const item of parsed) map.set(item.cid, item);
        store.repliesByComment.set(parentId, Array.from(map.values()));
        emit('replies', { parentId });
      }
      return;
    }

    if (url.includes('/comment/list')) {
      const rawList = Array.isArray(data.comments) ? data.comments : [];
      const parsedAll = rawList.map(normalizeComment).filter(Boolean);
      const awemeMatch = url.match(/[?&]aweme_id=([^&]+)/);
      const awemeId =
        (awemeMatch ? decodeURIComponent(awemeMatch[1]) : '') ||
        (parsedAll[0] && parsedAll[0].awemeId) ||
        '';
      if (awemeId) {
        const parsed = parsedAll.filter((c) => !c.awemeId || c.awemeId === awemeId);
        store.lastAwemeId = awemeId;
        const prev = store.commentsByVideo.get(awemeId) || {
          items: [],
          hasMore: false,
          total: 0,
          loaded: false
        };
        const map = new Map(prev.items.map((item) => [item.cid, item]));
        for (const item of parsed) {
          const old = map.get(item.cid);
          map.set(item.cid, old ? { ...old, ...item } : item);
        }
        store.commentsByVideo.set(awemeId, {
          items: Array.from(map.values()),
          hasMore: Boolean(data.has_more === 1 || data.has_more === true),
          total: Math.max(Number(data.total || 0), prev.total || 0, map.size),
          loaded: true
        });
        emit('comments', { awemeId });
      }
      return;
    }

    if (url.includes('/comment/publish')) {
      const created = data.comment ? normalizeComment(data.comment) : null;
      if (created && created.awemeId) {
        const prev = store.commentsByVideo.get(created.awemeId) || {
          items: [],
          hasMore: false,
          total: 0
        };
        const items = [created, ...prev.items.filter((x) => x.cid !== created.cid)];
        store.commentsByVideo.set(created.awemeId, {
          items,
          hasMore: prev.hasMore,
          total: Math.max(prev.total + 1, items.length)
        });
        emit('comment-published', { awemeId: created.awemeId, comment: created });
      }
      return;
    }

    if (url.includes('/api/story/user_list') || url.includes('/api/story/batch/item_list')) {
      let updated = false;
      const upsertStoryUser = (u, extra) => {
        if (!u || typeof u !== 'object') return;
        const uid = String(u.id || u.uid || (extra && extra.authorId) || '').trim();
        const handle = String(u.uniqueId || u.unique_id || '').replace(/^@/, '').trim();
        const name = String(u.nickname || handle || '').trim();
        if (!name && !handle) return;
        const key = uid || handle.toLowerCase() || name.toLowerCase();
        const prev = store.stories.get(key) || {};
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
        store.stories.set(key, {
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
          order: prev.order ?? store.stories.size
        });
        updated = true;
      };

      if (Array.isArray(data.storyUsers)) {
        for (const entry of data.storyUsers) {
          const u = entry && entry.user ? entry.user : entry;
          upsertStoryUser(u, null);
        }
      }
      if (Array.isArray(data.batchStoryItemLists)) {
        for (const batch of data.batchStoryItemLists) {
          if (!batch || !Array.isArray(batch.itemList) || !batch.itemList.length) continue;
          const firstItem = batch.itemList[0];
          const author = firstItem && firstItem.author ? firstItem.author : null;
          const firstItemId = String((firstItem && (firstItem.id || firstItem.aweme_id)) || '');
          const isPhoto = Boolean(firstItem && (firstItem.imagePost || Number(firstItem.aweme_type) === 150));
          upsertStoryUser(author || { id: batch.AuthorId }, {
            authorId: String(batch.AuthorId || ''),
            firstItemId,
            isPhoto,
            storyCount: Number(batch.TotalCount || batch.itemList.length || 1),
            allViewed: Boolean(batch.AllViewed)
          });
        }
      }
      if (updated) {
        const list = Array.from(store.stories.values()).sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
        emit('stories', list);
        try {
          window.postMessage({ __ttfBridge: true, payload: { type: 'stories', data: list } }, '*');
        } catch {}
      }
      return;
    }

    if (
      url.includes('/api/im/') ||
      url.includes('/api/user/list') ||
      url.includes('/api/share/') ||
      url.includes('/tiktok/v1/im/') ||
      url.includes('spotlight/relation') ||
      url.includes('share_list')
    ) {
      const lists = [
        data.userList,
        data.user_list,
        data.followings,
        data.friends,
        data.contacts,
        data.recent_contacts,
        data.users
      ];
      let added = 0;
      for (const arr of lists) {
        if (!Array.isArray(arr)) continue;
        arr.forEach((entry, idx) => {
          const u = entry && entry.user ? entry.user : entry;
          if (u && typeof u === 'object') {
            addContact(u, idx);
            added++;
          }
        });
      }
      if (added > 0) emit('contacts', { count: store.contacts.size });
    }
  }

  function watchUrl(url) {
    return (
      url.includes('/comment/') ||
      url.includes('/api/recommend/item_list') ||
      url.includes('/api/post/item_list') ||
      url.includes('/api/preload/item_list') ||
      url.includes('/api/item/detail') ||
      url.includes('/item/digg') ||
      url.includes('upvote') ||
      url.includes('repost') ||
      url.includes('/api/story/user_list') ||
      url.includes('/api/story/batch/item_list') ||
      url.includes('/api/im/') ||
      url.includes('/api/user/list') ||
      url.includes('/api/share/') ||
      url.includes('/tiktok/v1/im/') ||
      url.includes('spotlight/relation') ||
      url.includes('share_list')
    );
  }

  function attachNetHooks() {
    const curFetch = window.fetch;
    if (typeof curFetch === 'function' && !curFetch.__ttfWrapped) {
      const wrappedFetch = function (...args) {
        const promise = curFetch.apply(this, args);
        try {
          const req = args[0];
          const url = typeof req === 'string' ? req : (req && req.url) || '';
          if (watchUrl(url)) {
            promise
              .then((res) => {
                if (!res || !res.ok) return;
                return res.clone().json().then((json) => handleJson(url, json));
              })
              .catch(() => {});
          }
        } catch {}
        return promise;
      };
      wrappedFetch.__ttfWrapped = true;
      try { window.fetch = wrappedFetch; } catch {}
    }

    const OrigXHR = window.XMLHttpRequest;
    if (OrigXHR && OrigXHR.prototype && !OrigXHR.prototype.open.__ttfWrapped) {
      const origOpen = OrigXHR.prototype.open;
      const origSend = OrigXHR.prototype.send;
      const wrappedOpen = function (method, url) {
        this.__ttfUrl = typeof url === 'string' ? url : '';
        return origOpen.apply(this, arguments);
      };
      wrappedOpen.__ttfWrapped = true;
      const wrappedSend = function () {
        const url = this.__ttfUrl || '';
        if (watchUrl(url)) {
          this.addEventListener('load', function () {
            try {
              if (this.status >= 200 && this.status < 300 && this.responseText) {
                handleJson(url, JSON.parse(this.responseText));
              }
            } catch {}
          });
        }
        return origSend.apply(this, arguments);
      };
      wrappedSend.__ttfWrapped = true;
      try {
        OrigXHR.prototype.open = wrappedOpen;
        OrigXHR.prototype.send = wrappedSend;
      } catch {}
    }
  }

  attachNetHooks();
  document.addEventListener('DOMContentLoaded', attachNetHooks);
  window.addEventListener('load', attachNetHooks);
  setTimeout(attachNetHooks, 900);
  setTimeout(attachNetHooks, 2400);
})();`;

const INSTAGRAM_NET_TAP = `(() => {
  if (window.__SF_IG_TAP__) return;
  window.__SF_IG_TAP__ = true;

  const store = (window.__SF_IG_STORE__ = window.__SF_IG_STORE__ || {
    mediaByCode: new Map(),
    mediaById: new Map(),
    commentsByMedia: new Map(),
    repliesByComment: new Map(),
    viewer: null,
    lastCommentMediaId: '',
    listeners: []
  });

  function emit(kind, payload) {
    for (const fn of store.listeners) {
      try { fn(kind, payload); } catch {}
    }
  }

  function recordMedia(m) {
    if (!m || typeof m !== 'object') return;
    const code = String(m.code || m.shortcode || '').trim();
    const pk = String(m.pk || m.id || '').split('_')[0].trim();
    if (!code && !pk) return;
    const user = m.user || m.owner || {};
    const caption = m.caption && typeof m.caption === 'object' ? m.caption.text : (typeof m.caption === 'string' ? m.caption : '');
    const clipsMeta = m.clips_metadata || {};
    const musicInfo = clipsMeta.music_info && clipsMeta.music_info.music_asset_info;
    const origSound = clipsMeta.original_sound_info;
    const music = musicInfo
      ? [musicInfo.title, musicInfo.display_artist].filter(Boolean).join(' — ')
      : origSound && origSound.original_audio_title
        ? String(origSound.original_audio_title)
        : '';

    const prev = (code && store.mediaByCode.get(code)) || (pk && store.mediaById.get(pk)) || {};
    const entry = {
      id: pk || prev.id || code,
      code: code || prev.code || '',
      authorHandle: String(user.username || prev.authorHandle || ''),
      authorName: String(user.full_name || user.username || prev.authorName || ''),
      avatar: String(user.profile_pic_url || user.hd_profile_pic_url_info && user.hd_profile_pic_url_info.url || prev.avatar || ''),
      desc: String(caption || prev.desc || ''),
      music: String(music || prev.music || ''),
      likes: typeof m.like_count === 'number' ? m.like_count : (prev.likes || 0),
      comments: typeof m.comment_count === 'number' ? m.comment_count : (prev.comments || 0),
      liked: typeof m.has_liked === 'boolean' ? m.has_liked : Boolean(prev.liked),
      saved: typeof m.has_viewer_saved === 'boolean' ? m.has_viewer_saved : Boolean(prev.saved)
    };
    if (entry.code) store.mediaByCode.set(entry.code, entry);
    if (entry.id) store.mediaById.set(entry.id, entry);
  }

  function normalizeIgComment(c, mediaId) {
    if (!c || typeof c !== 'object') return null;
    const cid = String(c.pk || c.id || '');
    const text = String(c.text || '').trim();
    const user = c.user || {};
    if (!text && !cid) return null;
    return {
      cid: cid || 'igc_' + Math.random().toString(36).slice(2, 9),
      awemeId: String(mediaId || c.media_id || ''),
      text,
      createTime: Number(c.created_at_utc || c.created_at || 0),
      diggCount: Number(c.comment_like_count || 0),
      userDigged: Boolean(c.has_liked_comment),
      replyCount: Number(c.child_comment_count || 0),
      isAuthorDigged: Boolean(c.has_liked_by_creator),
      labelText: c.is_pinned ? 'Закреплён' : '',
      authorName: String(user.full_name || user.username || 'Пользователь'),
      authorHandle: String(user.username || ''),
      avatar: String(user.profile_pic_url || ''),
      images: [],
      sticker: null,
      source: 'api'
    };
  }

  function upsertComments(mediaId, rawComments, hasMore, totalCount) {
    if (!mediaId || !Array.isArray(rawComments) || !rawComments.length) return;
    const cleanId = String(mediaId).split('_')[0];
    const parsed = rawComments.map((c) => normalizeIgComment(c, cleanId)).filter(Boolean);
    if (!parsed.length) return;

    const prev = store.commentsByMedia.get(cleanId) || { items: [], hasMore: false, total: 0, loaded: false };
    const map = new Map(prev.items.map((x) => [x.cid, x]));
    for (const item of parsed) {
      const old = map.get(item.cid);
      map.set(item.cid, old ? { ...old, ...item } : item);
    }
    const next = {
      items: Array.from(map.values()),
      hasMore: Boolean(hasMore),
      total: Math.max(Number(totalCount || 0), prev.total || 0, map.size),
      loaded: true
    };
    store.commentsByMedia.set(cleanId, next);
    const meta = store.mediaById.get(cleanId);
    if (meta && meta.code) store.commentsByMedia.set(meta.code, next);
    store.lastCommentMediaId = cleanId;
    emit('comments', { mediaId: cleanId });
  }

  function scanGraphql(url, root) {
    if (!root || typeof root !== 'object') return;
    const stack = [root];
    let steps = 0;
    let mediaHits = 0;
    while (stack.length && steps < 4500) {
      const cur = stack.pop();
      steps++;
      if (!cur || typeof cur !== 'object') continue;

      if (cur.viewer && cur.viewer.username) {
        store.viewer = {
          handle: String(cur.viewer.username),
          name: String(cur.viewer.full_name || cur.viewer.username),
          avatar: String(cur.viewer.profile_pic_url || '')
        };
      }
      if (cur.media && typeof cur.media === 'object' && (cur.media.code || cur.media.pk)) {
        recordMedia(cur.media);
        mediaHits++;
      } else if ((cur.code || cur.shortcode) && (cur.user || cur.owner) && ('like_count' in cur || 'video_versions' in cur || 'caption' in cur)) {
        recordMedia(cur);
        mediaHits++;
      }

      if (Array.isArray(cur.edges) && cur.edges.length > 0) {
        const firstNode = cur.edges[0] && cur.edges[0].node;
        if (firstNode && firstNode.pk && typeof firstNode.text === 'string' && firstNode.user) {
          const mediaId = String(firstNode.media_id || '');
          const list = cur.edges.map((e) => e && e.node).filter(Boolean);
          const hasMore = Boolean(cur.page_info && cur.page_info.has_next_page);
          if (mediaId) upsertComments(mediaId, list, hasMore, list.length);
        }
      }

      if (Array.isArray(cur)) {
        for (let i = cur.length - 1; i >= 0; i--) stack.push(cur[i]);
      } else {
        for (const k of Object.keys(cur)) {
          const v = cur[k];
          if (v && typeof v === 'object') stack.push(v);
        }
      }
    }
    if (mediaHits > 0) emit('feed', { count: mediaHits });
  }

  function handleJson(url, data) {
    if (!data || typeof data !== 'object') return;
    const mChild = url.match(/\\/media\\/([^/]+)\\/comments\\/([^/]+)\\/child_comments/);
    if (mChild) {
      const parentId = mChild[2];
      const list = Array.isArray(data.child_comments) ? data.child_comments : [];
      const parsed = list.map((c) => normalizeIgComment(c, mChild[1])).filter(Boolean);
      if (parentId && parsed.length) {
        store.repliesByComment.set(parentId, parsed);
        emit('replies', { parentId });
      }
      return;
    }

    const mCom = url.match(/\\/media\\/([^/]+)\\/comments\\//);
    if (mCom && Array.isArray(data.comments)) {
      upsertComments(mCom[1], data.comments, Boolean(data.has_more_comments || data.next_min_id), data.comment_count);
      return;
    }

    if (url.includes('/accounts/current_user') && data.user && data.user.username) {
      store.viewer = {
        handle: String(data.user.username),
        name: String(data.user.full_name || data.user.username),
        avatar: String(data.user.profile_pic_url || '')
      };
      emit('viewer', store.viewer);
      return;
    }

    scanGraphql(url, data);
  }

  function watchUrl(url) {
    return (
      url.includes('/graphql') ||
      url.includes('/api/v1/clips/') ||
      url.includes('/api/v1/feed/') ||
      url.includes('/api/v1/media/') ||
      url.includes('/api/v1/web/') ||
      url.includes('/api/v1/accounts/')
    );
  }

  function attach() {
    const cf = window.fetch;
    if (typeof cf === 'function' && !cf.__sfIgWrapped) {
      const wf = function (...args) {
        const p = cf.apply(this, args);
        try {
          const u = typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url) || '';
          if (watchUrl(u)) {
            p.then((res) => {
              if (!res || !res.ok) return;
              return res.clone().text().then((txt) => {
                // GraphQL может возвращать NDJSON (несколько JSON-строк подряд)
                const lines = txt.split('\\n').filter((l) => l.trim().startsWith('{'));
                for (const line of lines) {
                  try { handleJson(u, JSON.parse(line)); } catch {}
                }
              });
            }).catch(() => {});
          }
        } catch {}
        return p;
      };
      wf.__sfIgWrapped = true;
      try { window.fetch = wf; } catch {}
    }

    const X = window.XMLHttpRequest;
    if (X && X.prototype && !X.prototype.open.__sfIgWrapped) {
      const oo = X.prototype.open;
      const os = X.prototype.send;
      const wo = function (m, u) { this.__sfIgU = String(u || ''); return oo.apply(this, arguments); };
      wo.__sfIgWrapped = true;
      const ws = function () {
        const u = this.__sfIgU || '';
        if (watchUrl(u)) {
          this.addEventListener('load', function () {
            try {
              if (this.status >= 200 && this.status < 300 && this.responseText) {
                const lines = this.responseText.split('\\n').filter((l) => l.trim().startsWith('{'));
                for (const line of lines) {
                  try { handleJson(u, JSON.parse(line)); } catch {}
                }
              }
            } catch {}
          });
        }
        return os.apply(this, arguments);
      };
      ws.__sfIgWrapped = true;
      try { X.prototype.open = wo; X.prototype.send = ws; } catch {}
    }
  }

  attach();
  document.addEventListener('DOMContentLoaded', attach);
  setTimeout(attach, 900);
})();`;

const YOUTUBE_NET_TAP = `(() => {
  if (window.__SF_YT_TAP__) return;
  window.__SF_YT_TAP__ = true;

  const store = (window.__SF_YT_STORE__ = window.__SF_YT_STORE__ || {
    commentsByVideo: new Map(),
    relatedByVideo: new Map(),
    listeners: []
  });

  function emit(kind, payload) {
    for (const fn of store.listeners) {
      try { fn(kind, payload); } catch {}
    }
  }

  function currentVideoId() {
    const p = location.pathname || '';
    const sm = p.match(/\\/shorts\\/([a-zA-Z0-9_-]{11})/);
    if (sm) return sm[1];
    const v = new URLSearchParams(location.search).get('v');
    return v && /^[a-zA-Z0-9_-]{11}$/.test(v) ? v : '';
  }

  function readRuns(obj) {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    if (obj.simpleText) return String(obj.simpleText);
    if (obj.content) return String(obj.content);
    if (Array.isArray(obj.runs)) return obj.runs.map((r) => (r && r.text) || '').join('');
    return '';
  }

  function parseLikeNum(txt) {
    const s = String(txt || '').trim().toLowerCase().replace(/\\s+/g, '');
    if (!s) return 0;
    const m = s.match(/([\\d.,]+)(тыс|k|млн|m)?/);
    if (!m) return 0;
    const n = parseFloat(m[1].replace(',', '.'));
    if (!Number.isFinite(n)) return 0;
    if (m[2] === 'тыс' || m[2] === 'k') return Math.round(n * 1000);
    if (m[2] === 'млн' || m[2] === 'm') return Math.round(n * 1000000);
    return Math.round(n);
  }

  function harvestYtPayload(data, fallbackVideoId) {
    if (!data || typeof data !== 'object') return;
    const vid = fallbackVideoId || currentVideoId();
    const comments = [];
    const related = [];
    const seenRelated = new Set();

    // 1) Новая схема YouTube 2025/2026: commentEntityPayload в frameworkUpdates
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
      comments.push({
        cid,
        awemeId: vid,
        text,
        timeText: String(p.properties.publishedTime || ''),
        createTime: 0,
        diggCount: parseLikeNum(tb.likeCountLiked || tb.likeCountNotliked || tb.likeCountA11y || ''),
        diggText: String(tb.likeCountNotliked || '').trim(),
        userDigged: false,
        replyCount: parseLikeNum(tb.replyCount || ''),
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

    // 2) Классические commentRenderer + compactVideoRenderer / lockupViewModel для похожих
    const stack = [data];
    let steps = 0;
    while (stack.length && steps < 5500) {
      const cur = stack.pop();
      steps++;
      if (!cur || typeof cur !== 'object') continue;

      if (cur.commentRenderer && cur.commentRenderer.commentId) {
        const c = cur.commentRenderer;
        const cid = String(c.commentId);
        const text = readRuns(c.contentText).trim();
        if (text) {
          const authName = readRuns(c.authorText).replace(/^@/, '').trim();
          const thumbs = c.authorThumbnail && Array.isArray(c.authorThumbnail.thumbnails) ? c.authorThumbnail.thumbnails : [];
          const likeTxt = readRuns(c.voteCount);
          comments.push({
            cid,
            awemeId: vid,
            text,
            timeText: readRuns(c.publishedTimeText),
            createTime: 0,
            diggCount: parseLikeNum(likeTxt),
            diggText: likeTxt,
            userDigged: Boolean(c.isLiked),
            replyCount: Number(c.replyCount || 0),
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

      if (cur.compactVideoRenderer && cur.compactVideoRenderer.videoId) {
        const r = cur.compactVideoRenderer;
        const id = String(r.videoId);
        if (!seenRelated.has(id)) {
          seenRelated.add(id);
          const thumbs = r.thumbnail && Array.isArray(r.thumbnail.thumbnails) ? r.thumbnail.thumbnails : [];
          const views = readRuns(r.shortViewCountText || r.viewCountText);
          const pub = readRuns(r.publishedTimeText);
          related.push({
            id,
            url: 'https://www.youtube.com/watch?v=' + id,
            title: readRuns(r.title).slice(0, 140),
            channel: readRuns(r.shortBylineText || r.longBylineText).slice(0, 64),
            avatar: '',
            thumbnail: (thumbs.length && thumbs[thumbs.length - 1].url) || ('https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'),
            duration: readRuns(r.lengthText),
            meta: [views, pub].filter(Boolean).join(' · '),
            isShort: false,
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
          const v = cur[k];
          if (v && typeof v === 'object') stack.push(v);
        }
      }
    }

    if (vid && comments.length > 0) {
      const prev = store.commentsByVideo.get(vid) || { items: [], hasMore: true, total: 0, loaded: false };
      const map = new Map(prev.items.map((x) => [x.cid, x]));
      for (const c of comments) {
        const old = map.get(c.cid);
        map.set(c.cid, old ? { ...old, ...c } : c);
      }
      store.commentsByVideo.set(vid, {
        items: Array.from(map.values()),
        hasMore: true,
        total: Math.max(prev.total, map.size),
        loaded: true
      });
      emit('comments', { videoId: vid });
    }

    if (vid && related.length > 0) {
      store.relatedByVideo.set(vid, related);
      emit('related', { videoId: vid, items: related });
    }
  }

  function watchUrl(url) {
    return (
      url.includes('/youtubei/v1/next') ||
      url.includes('/youtubei/v1/reel/reel_item_watch') ||
      url.includes('/youtubei/v1/comment/') ||
      url.includes('/youtubei/v1/like/') ||
      url.includes('/youtubei/v1/subscription/')
    );
  }

  function attach() {
    const cf = window.fetch;
    if (typeof cf === 'function' && !cf.__sfYtWrapped) {
      const wf = function (...args) {
        const p = cf.apply(this, args);
        try {
          const u = typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url) || '';
          if (watchUrl(u)) {
            const vidSnap = currentVideoId();
            p.then((res) => {
              if (!res || !res.ok) return;
              return res.clone().json().then((json) => harvestYtPayload(json, vidSnap));
            }).catch(() => {});
          }
        } catch {}
        return p;
      };
      wf.__sfYtWrapped = true;
      try { window.fetch = wf; } catch {}
    }
  }

  attach();
  document.addEventListener('DOMContentLoaded', attach);
  setTimeout(attach, 1000);
})();`;

const ADGUARD_YOUTUBE_SHIELD = `(() => {
  if (window.__SF_AG_YT_SHIELD__) {
    window.__SF_AG_YT_ENABLED__ = true;
    return;
  }
  window.__SF_AG_YT_SHIELD__ = true;
  window.__SF_AG_YT_ENABLED__ = true;

  // 1. Анти-антиадблок сигнал AdGuard (google_ad_status = 1)
  try {
    Object.defineProperty(window, 'google_ad_status', {
      configurable: true,
      get: () => (window.__SF_AG_YT_ENABLED__ ? 1 : undefined),
      set: () => {}
    });
  } catch {}

  function pruneAdProps(obj, depth) {
    if (!window.__SF_AG_YT_ENABLED__ || !obj || typeof obj !== 'object' || depth > 14) return obj;

    if (Array.isArray(obj)) {
      for (let i = obj.length - 1; i >= 0; i--) {
        const it = obj[i];
        if (!it || typeof it !== 'object') continue;
        if (
          it.adSlotRenderer ||
          it.inFeedAdLayoutRenderer ||
          it.displayAdRenderer ||
          it.promotedSparklesWebRenderer ||
          (it.richItemRenderer && it.richItemRenderer.content && it.richItemRenderer.content.adSlotRenderer) ||
          (it.command && it.command.reelWatchEndpoint && it.command.reelWatchEndpoint.adClientParams && it.command.reelWatchEndpoint.adClientParams.isAd)
        ) {
          obj.splice(i, 1);
          continue;
        }
        pruneAdProps(it, depth + 1);
      }
      return obj;
    }

    if ('adPlacements' in obj) { try { delete obj.adPlacements; } catch { obj.adPlacements = undefined; } }
    if ('playerAds' in obj) { try { delete obj.playerAds; } catch { obj.playerAds = undefined; } }
    if ('adSlots' in obj) { try { delete obj.adSlots; } catch { obj.adSlots = undefined; } }
    if ('adBreakHeartbeatParams' in obj) { try { delete obj.adBreakHeartbeatParams; } catch {} }
    if (obj.playerConfig && typeof obj.playerConfig === 'object' && 'ssapConfig' in obj.playerConfig) {
      try { delete obj.playerConfig.ssapConfig; } catch {}
    }
    if (obj.playerResponse && typeof obj.playerResponse === 'object') {
      pruneAdProps(obj.playerResponse, depth + 1);
    }
    if (obj.entries && Array.isArray(obj.entries)) {
      pruneAdProps(obj.entries, depth + 1);
    }
    if (obj.contents && typeof obj.contents === 'object') {
      pruneAdProps(obj.contents, depth + 1);
    }
    if (obj.tabs && Array.isArray(obj.tabs)) {
      pruneAdProps(obj.tabs, depth + 1);
    }
    if (obj.tabRenderer && obj.tabRenderer.content) {
      pruneAdProps(obj.tabRenderer.content, depth + 1);
    }
    if (obj.richGridRenderer && obj.richGridRenderer.contents) {
      pruneAdProps(obj.richGridRenderer.contents, depth + 1);
    }
    if (obj.sectionListRenderer && obj.sectionListRenderer.contents) {
      pruneAdProps(obj.sectionListRenderer.contents, depth + 1);
    }
    if (obj.itemSectionRenderer && obj.itemSectionRenderer.contents) {
      pruneAdProps(obj.itemSectionRenderer.contents, depth + 1);
    }
    if (obj.twoColumnBrowseResultsRenderer) {
      pruneAdProps(obj.twoColumnBrowseResultsRenderer, depth + 1);
    }
    if (obj.twoColumnWatchNextResults) {
      pruneAdProps(obj.twoColumnWatchNextResults, depth + 1);
    }
    if (obj.secondaryResults && obj.secondaryResults.secondaryResults) {
      pruneAdProps(obj.secondaryResults.secondaryResults, depth + 1);
    }
    if (obj.onResponseReceivedActions && Array.isArray(obj.onResponseReceivedActions)) {
      pruneAdProps(obj.onResponseReceivedActions, depth + 1);
    }
    if (obj.appendContinuationItemsAction && obj.appendContinuationItemsAction.continuationItems) {
      pruneAdProps(obj.appendContinuationItemsAction.continuationItems, depth + 1);
    }
    return obj;
  }

  // 2. Ловушки на ytInitialPlayerResponse и ytInitialData до запуска плеера
  function trapGlobal(propName) {
    let currentVal = window[propName];
    if (currentVal && typeof currentVal === 'object') {
      try { pruneAdProps(currentVal, 0); } catch {}
    }
    try {
      Object.defineProperty(window, propName, {
        configurable: true,
        enumerable: true,
        get() { return currentVal; },
        set(val) {
          currentVal = val;
          if (val && typeof val === 'object') {
            try { pruneAdProps(val, 0); } catch {}
          }
        }
      });
    } catch {}
  }
  trapGlobal('ytInitialPlayerResponse');
  trapGlobal('ytInitialData');

  // 3. Очистка JSON.parse для player / watch / reel ответов (работает и для SPA-переходов)
  const origParse = JSON.parse;
  if (typeof origParse === 'function' && !origParse.__sfAgWrapped) {
    const wrappedParse = function (text, reviver) {
      const parsed = origParse.apply(this, arguments);
      if (
        window.__SF_AG_YT_ENABLED__ &&
        typeof text === 'string' &&
        text.length > 100 &&
        (text.includes('"adPlacements"') ||
          text.includes('"playerAds"') ||
          text.includes('"adSlots"') ||
          text.includes('"adSlotRenderer"') ||
          text.includes('"adClientParams"'))
      ) {
        try { pruneAdProps(parsed, 0); } catch {}
      }
      return parsed;
    };
    wrappedParse.__sfAgWrapped = true;
    try { JSON.parse = wrappedParse; } catch {}
  }

  // 4. Очистка Response.prototype.json для fetch('/youtubei/v1/player') и SPA-запросов
  if (typeof Response !== 'undefined' && Response.prototype && !Response.prototype.json.__sfAgWrapped) {
    const origRespJson = Response.prototype.json;
    const wrappedRespJson = function () {
      const u = String(this.url || '');
      const p = origRespJson.apply(this, arguments);
      if (
        window.__SF_AG_YT_ENABLED__ &&
        (u.includes('/youtubei/v1/player') ||
          u.includes('/youtubei/v1/next') ||
          u.includes('/youtubei/v1/browse') ||
          u.includes('/youtubei/v1/search') ||
          u.includes('/youtubei/v1/reel/') ||
          u.includes('get_watch?') ||
          u.includes('watch?'))
      ) {
        return p.then((data) => {
          try { pruneAdProps(data, 0); } catch {}
          return data;
        });
      }
      return p;
    };
    wrappedRespJson.__sfAgWrapped = true;
    try { Response.prototype.json = wrappedRespJson; } catch {}
  }

  // 5. Нейтрализация анти-адблок проверки onAbnormalityDetected (официальный скриптлет AdGuard)
  try {
    const origThen = Promise.prototype.then;
    if (!origThen.__sfAgWrapped) {
      const wrappedThen = function (onFulfilled, onRejected) {
        if (
          window.__SF_AG_YT_ENABLED__ &&
          typeof onFulfilled === 'function' &&
          onFulfilled.toString().includes('onAbnormalityDetected')
        ) {
          onFulfilled = function () {};
        }
        return origThen.call(this, onFulfilled, onRejected);
      };
      wrappedThen.__sfAgWrapped = true;
      Promise.prototype.then = wrappedThen;
    }
  } catch {}

  // 6. Резервный мгновенный пропуск, если серверная SSAP-реклама всё-таки попала в поток
  function sweepFallbackAd() {
    if (!window.__SF_AG_YT_ENABLED__) return;
    try {
      const player = document.getElementById('movie_player');
      if (player && (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting'))) {
        const video = player.querySelector('video');
        if (video) {
          video.muted = true;
          if (Number.isFinite(video.duration) && video.duration > 0 && video.duration < 180) {
            video.currentTime = Math.max(0, video.duration - 0.05);
          }
          try { video.playbackRate = 16; } catch {}
        }
        const skipBtn = document.querySelector(
          '.ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button, button.ytp-skip-ad-button'
        );
        if (skipBtn && typeof skipBtn.click === 'function') skipBtn.click();
      }
      // Закрываем диалог предупреждения об адблоке, если YouTube попытался его показать
      const enforce = document.querySelector('ytd-enforcement-message-view-model');
      if (enforce) {
        const dlg = enforce.closest('tp-yt-paper-dialog');
        if (dlg) dlg.remove();
        else enforce.remove();
      }
    } catch {}
  }

  setInterval(sweepFallbackAd, 350);
})();`;

const HOST_DISPATCH = `(() => {
  const h = (location.hostname || '').toLowerCase();
  if (h.includes('tiktok.com')) {
    ${TIKTOK_NET_TAP}
  } else if (h.includes('instagram.com')) {
    ${INSTAGRAM_NET_TAP}
  } else if (h.includes('youtube.com')) {
    ${YOUTUBE_NET_TAP}
  }
})();`;

let insertedCosmeticKey = null;

function applyAdGuardPageConfig(cfg) {
  if (insertedCosmeticKey) {
    try { webFrame.removeInsertedCSS(insertedCosmeticKey); } catch {}
    insertedCosmeticKey = null;
  }

  if (cfg && cfg.enabled && cfg.cosmeticFiltering && Array.isArray(cfg.cssSelectors) && cfg.cssSelectors.length) {
    const valid = cfg.cssSelectors.filter((s) => typeof s === 'string' && s.trim() && !s.includes('{') && !s.includes('}'));
    if (valid.length) {
      const css = valid.map((s) => `${s} { display: none !important; }`).join('\n');
      try {
        insertedCosmeticKey = webFrame.insertCSS(css);
      } catch {}
    }
  }

  const host = (location.hostname || '').toLowerCase();
  if (host.includes('youtube.com')) {
    if (cfg && cfg.youtubeAdBlock) {
      try {
        webFrame.executeJavaScript(ADGUARD_YOUTUBE_SHIELD).catch(() => {});
      } catch {}
    } else {
      try {
        webFrame.executeJavaScript('window.__SF_AG_YT_ENABLED__ = false;').catch(() => {});
      } catch {}
    }
  }
}

try {
  const agPageCfg = ipcRenderer.sendSync('adguard:get-page-config-sync', location.href);
  applyAdGuardPageConfig(agPageCfg);
} catch {}

ipcRenderer.on('adguard:live-update', () => {
  try {
    const agPageCfg = ipcRenderer.sendSync('adguard:get-page-config-sync', location.href);
    applyAdGuardPageConfig(agPageCfg);
  } catch {}
});

try {
  webFrame.executeJavaScript(HOST_DISPATCH).catch(() => {});
} catch {}

window.addEventListener('message', (event) => {
  if (event.source !== window) return;
  const data = event.data;
  if (!data || typeof data !== 'object' || data.__ttfBridge !== true) return;
  try {
    ipcRenderer.sendToHost('ttf:event', data.payload);
  } catch {}
  if (data.payload && data.payload.type === 'stories') {
    try {
      ipcRenderer.send('stories:update-from-api', data.payload.data);
    } catch {}
  }
});
