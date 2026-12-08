'use strict';

const $ = (id) => document.getElementById(id);

const els = {
  accountPill: $('accountPill'),
  refreshBtn: $('refreshBtn'),
  dockBtn: $('dockBtn'),
  closeBtn: $('closeBtn'),
  searchForm: $('searchForm'),
  searchInput: $('searchInput'),
  searchClearBtn: $('searchClearBtn'),
  tabsBar: $('tabsBar'),
  chipsBar: $('chipsBar'),
  scrollArea: $('scrollArea'),
  skeletonList: $('skeletonList'),
  emptyState: $('emptyState'),
  emptyTitle: $('emptyTitle'),
  emptySub: $('emptySub'),
  emptyLoginBtn: $('emptyLoginBtn'),
  videoList: $('videoList'),
  loadMoreWrap: $('loadMoreWrap'),
  loadMoreBtn: $('loadMoreBtn'),
  scrollSentinel: $('scrollSentinel'),
  toast: $('toast')
};

let currentSnap = null;
let nowPlayingId = '';
let lastRenderSig = '';
let isLoadingMore = false;
let toastTimer = null;
let activeResizeEdge = null;
let resizeRaf = 0;

document.addEventListener('DOMContentLoaded', init);

async function init() {
  if (!window.ytRecsApi) return;

  bindHeaderControls();
  bindResizeHandles();
  bindSearchAndTabs();
  bindInfiniteScroll();

  window.ytRecsApi.onSnapshot(handleSnapshot);
  window.ytRecsApi.onNowPlaying((info) => {
    const nextId = (info && info.videoId) || '';
    if (nextId !== nowPlayingId) {
      nowPlayingId = nextId;
      highlightNowPlaying();
    }
  });
  window.ytRecsApi.onWindowState((info) => {
    if (info) updateDockUI(Boolean(info.docked));
  });

  try {
    const initial = await window.ytRecsApi.getInitial();
    if (initial) {
      updateDockUI(Boolean(initial.docked));
      if (initial.snapshot) handleSnapshot(initial.snapshot);
    }
  } catch (err) {
    console.error(err);
  }
}

function bindHeaderControls() {
  els.closeBtn.addEventListener('click', () => window.ytRecsApi.close());

  els.refreshBtn.addEventListener('click', async () => {
    lastRenderSig = '';
    els.skeletonList.classList.remove('hidden');
    els.emptyState.classList.add('hidden');
    els.videoList.innerHTML = '';
    await window.ytRecsApi.refresh();
    toast('Обновляю рекомендации');
  });

  els.dockBtn.addEventListener('click', async () => {
    const res = await window.ytRecsApi.toggleDock();
    if (res) {
      updateDockUI(Boolean(res.docked));
      toast(res.docked ? 'Прикреплено рядом с видео' : 'Свободное окно');
    }
  });

  els.emptyLoginBtn.addEventListener('click', () => {
    window.ytRecsApi.openLogin();
    toast('Открой вход YouTube в основном окне');
  });

  els.loadMoreBtn.addEventListener('click', () => triggerLoadMore());

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (els.searchInput.value.trim()) {
        els.searchInput.value = '';
        els.searchClearBtn.classList.add('hidden');
        window.ytRecsApi.search('');
      } else {
        window.ytRecsApi.close();
      }
    }
  });
}

function bindSearchAndTabs() {
  els.searchInput.addEventListener('input', () => {
    els.searchClearBtn.classList.toggle('hidden', !els.searchInput.value.trim());
  });

  els.searchClearBtn.addEventListener('click', () => {
    els.searchInput.value = '';
    els.searchClearBtn.classList.add('hidden');
    els.scrollArea.scrollTop = 0;
    window.ytRecsApi.search('');
  });

  els.searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = els.searchInput.value.trim();
    els.scrollArea.scrollTop = 0;
    lastRenderSig = '';
    els.skeletonList.classList.remove('hidden');
    els.emptyState.classList.add('hidden');
    window.ytRecsApi.search(q);
  });

  els.tabsBar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    const tab = btn.dataset.tab;
    setActiveTabUI(tab);
    els.scrollArea.scrollTop = 0;
    lastRenderSig = '';
    window.ytRecsApi.switchTab(tab);
  });
}

function bindInfiniteScroll() {
  if (typeof IntersectionObserver === 'undefined') return;
  const obs = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (
          entry.isIntersecting &&
          !isLoadingMore &&
          currentSnap &&
          currentSnap.tab !== 'related' &&
          Array.isArray(currentSnap.items) &&
          currentSnap.items.length >= 6
        ) {
          triggerLoadMore();
        }
      }
    },
    { root: els.scrollArea, rootMargin: '220px' }
  );
  obs.observe(els.scrollSentinel);
}

async function triggerLoadMore() {
  if (isLoadingMore) return;
  isLoadingMore = true;
  els.loadMoreBtn.disabled = true;
  els.loadMoreBtn.textContent = 'Подгружаю…';
  try {
    await window.ytRecsApi.loadMore();
  } finally {
    setTimeout(() => {
      isLoadingMore = false;
      els.loadMoreBtn.disabled = false;
      els.loadMoreBtn.textContent = 'Загрузить ещё';
    }, 1800);
  }
}

function bindResizeHandles() {
  const zones = document.querySelectorAll('.resize-zone');
  for (const zone of zones) {
    zone.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      activeResizeEdge = zone.dataset.resize;
      zone.setPointerCapture(e.pointerId);
      window.ytRecsApi.startResize(activeResizeEdge);
    });

    zone.addEventListener('pointermove', () => {
      if (!activeResizeEdge) return;
      if (!resizeRaf) {
        resizeRaf = requestAnimationFrame(() => {
          resizeRaf = 0;
          if (activeResizeEdge) window.ytRecsApi.updateResize();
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
      try { zone.releasePointerCapture(e.pointerId); } catch {}
      window.ytRecsApi.endResize();
    };

    zone.addEventListener('pointerup', finish);
    zone.addEventListener('pointercancel', finish);
  }
}

function updateDockUI(docked) {
  els.dockBtn.classList.toggle('active', docked);
  els.dockBtn.setAttribute('aria-pressed', String(docked));
  els.dockBtn.title = docked
    ? 'Прикреплено рядом с видео · нажми, чтобы открепить'
    : 'Прикрепить рядом с видео';
}

function setActiveTabUI(tab) {
  for (const btn of els.tabsBar.querySelectorAll('[data-tab]')) {
    const active = btn.dataset.tab === tab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  }
}

function handleSnapshot(snap) {
  if (!snap || typeof snap !== 'object') return;
  currentSnap = snap;
  if (snap.nowPlaying && snap.nowPlaying.videoId) {
    nowPlayingId = snap.nowPlaying.videoId;
  }

  if (snap.accountLabel) {
    els.accountPill.textContent = snap.accountLabel;
  }

  setActiveTabUI(snap.tab === 'search' ? '' : snap.tab || 'home');
  renderChips(Array.isArray(snap.chips) ? snap.chips : [], snap.activeChip || '');

  const items = Array.isArray(snap.items) ? snap.items : [];
  if (snap.loading && items.length === 0) {
    els.skeletonList.classList.remove('hidden');
    els.emptyState.classList.add('hidden');
    els.loadMoreWrap.classList.add('hidden');
    return;
  }

  els.skeletonList.classList.add('hidden');

  if (items.length === 0) {
    els.videoList.innerHTML = '';
    els.loadMoreWrap.classList.add('hidden');
    els.emptyState.classList.remove('hidden');

    if (snap.tab === 'subscriptions' && snap.loggedIn === false) {
      els.emptyTitle.textContent = 'Войди в аккаунт YouTube';
      els.emptySub.textContent = 'После входа здесь появятся свежие ролики из твоих подписок';
      els.emptyLoginBtn.classList.remove('hidden');
    } else if (snap.tab === 'related') {
      els.emptyTitle.textContent = 'Выбери видео для похожих';
      els.emptySub.textContent = 'Открой любой ролик из Главной или Поиска — здесь сразу появятся похожие видео';
      els.emptyLoginBtn.classList.add('hidden');
    } else if (snap.tab === 'search' && snap.query) {
      els.emptyTitle.textContent = 'Ничего не найдено';
      els.emptySub.textContent = 'Попробуй другой запрос для «' + snap.query + '»';
      els.emptyLoginBtn.classList.add('hidden');
    } else {
      els.emptyTitle.textContent = 'Рекомендации загружаются';
      els.emptySub.textContent = 'Если лента не появилась — нажми «Обновить» или войди в YouTube';
      els.emptyLoginBtn.classList.toggle('hidden', snap.loggedIn === true);
    }
    return;
  }

  els.emptyState.classList.add('hidden');

  const sig =
    (snap.tab || '') + '|' + nowPlayingId + '|' +
    items.map((x) => x.id + ':' + (x.title || '').slice(0, 20)).join(',');
  if (sig === lastRenderSig) return;
  lastRenderSig = sig;

  const frag = document.createDocumentFragment();
  for (const item of items) {
    frag.appendChild(createVideoCard(item));
  }
  els.videoList.innerHTML = '';
  els.videoList.appendChild(frag);

  els.loadMoreWrap.classList.toggle('hidden', snap.tab === 'related' || items.length < 4);
}

function renderChips(chips, activeLabel) {
  if (!chips.length) {
    els.chipsBar.classList.add('hidden');
    return;
  }
  els.chipsBar.classList.remove('hidden');
  const frag = document.createDocumentFragment();
  for (const ch of chips) {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isAct = ch.selected || (activeLabel && ch.label === activeLabel);
    btn.className = 'topic-chip' + (isAct ? ' active' : '');
    btn.textContent = ch.label;
    btn.addEventListener('click', () => {
      for (const b of els.chipsBar.querySelectorAll('.topic-chip')) b.classList.remove('active');
      btn.classList.add('active');
      els.scrollArea.scrollTop = 0;
      lastRenderSig = '';
      window.ytRecsApi.selectChip(ch.label);
    });
    frag.appendChild(btn);
  }
  els.chipsBar.innerHTML = '';
  els.chipsBar.appendChild(frag);
}

function createVideoCard(item) {
  const li = document.createElement('li');
  const btn = document.createElement('button');
  btn.type = 'button';
  const playing = Boolean(nowPlayingId && item.id === nowPlayingId);
  btn.className = 'video-card' + (playing ? ' now-playing' : '');
  btn.dataset.videoId = item.id;

  const thumbWrap = document.createElement('div');
  thumbWrap.className = 'thumb-wrap' + (item.isShort ? ' is-short' : '');

  const img = document.createElement('img');
  img.className = 'thumb-img';
  img.src = item.thumbnail || '';
  img.alt = '';
  img.loading = 'lazy';
  img.referrerPolicy = 'no-referrer';
  thumbWrap.appendChild(img);

  if (item.duration) {
    const badge = document.createElement('span');
    badge.className = 'thumb-badge' + (item.isLive ? ' live' : '');
    badge.textContent = item.duration;
    thumbWrap.appendChild(badge);
  }

  const info = document.createElement('div');
  info.className = 'card-info';

  const title = document.createElement('div');
  title.className = 'card-title';
  title.textContent = item.title || 'Видео YouTube';
  info.appendChild(title);

  if (item.channel) {
    const chRow = document.createElement('div');
    chRow.className = 'card-channel-row';
    if (item.avatar) {
      const ava = document.createElement('img');
      ava.className = 'channel-ava';
      ava.src = item.avatar;
      ava.alt = '';
      ava.referrerPolicy = 'no-referrer';
      ava.addEventListener('error', () => ava.remove());
      chRow.appendChild(ava);
    }
    const chName = document.createElement('span');
    chName.className = 'card-channel';
    chName.textContent = item.channel;
    chRow.appendChild(chName);
    info.appendChild(chRow);
  }

  if (item.meta) {
    const meta = document.createElement('div');
    meta.className = 'card-meta tabular';
    meta.textContent = item.meta;
    info.appendChild(meta);
  }

  if (playing) {
    const tag = document.createElement('div');
    tag.className = 'now-playing-tag';
    tag.innerHTML = '<span class="now-playing-dot" aria-hidden="true"></span><span>Сейчас играет</span>';
    info.appendChild(tag);
  }

  btn.appendChild(thumbWrap);
  btn.appendChild(info);

  btn.addEventListener('click', () => {
    nowPlayingId = item.id;
    highlightNowPlaying();
    window.ytRecsApi.playVideo(item);
  });

  li.appendChild(btn);
  return li;
}

function highlightNowPlaying() {
  for (const card of els.videoList.querySelectorAll('.video-card')) {
    const isNow = Boolean(nowPlayingId && card.dataset.videoId === nowPlayingId);
    card.classList.toggle('now-playing', isNow);
    const existingTag = card.querySelector('.now-playing-tag');
    if (isNow && !existingTag) {
      const info = card.querySelector('.card-info');
      if (info) {
        const tag = document.createElement('div');
        tag.className = 'now-playing-tag';
        tag.innerHTML = '<span class="now-playing-dot" aria-hidden="true"></span><span>Сейчас играет</span>';
        info.appendChild(tag);
      }
    } else if (!isNow && existingTag) {
      existingTag.remove();
    }
  }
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
