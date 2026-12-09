'use strict';

(() => {
  const $ = (id) => document.getElementById(id);

  let currentState = null;
  let currentLog = [];
  let activeTab = 'general';
  let toastTimer = null;
  let userRulesDirty = false;

  const els = {
    closeWinBtn: $('closeWinBtn'),
    headerStatusBadge: $('headerStatusBadge'),
    navFiltersCount: $('navFiltersCount'),
    navAllowCount: $('navAllowCount'),
    navLogCount: $('navLogCount'),
    sidebarRuleInfo: $('sidebarRuleInfo'),

    masterCard: $('masterCard'),
    masterTitle: $('masterTitle'),
    masterSub: $('masterSub'),
    masterToggle: $('masterToggle'),

    statSession: $('statSession'),
    statTotal: $('statTotal'),
    statRules: $('statRules'),
    resetStatsBtn: $('resetStatsBtn'),

    ytAdBlockToggle: $('ytAdBlockToggle'),
    cosmeticToggle: $('cosmeticToggle'),
    trackingToggle: $('trackingToggle'),
    autoUpdateToggle: $('autoUpdateToggle'),

    filtersUpdatedMeta: $('filtersUpdatedMeta'),
    updateFiltersBtn: $('updateFiltersBtn'),
    updateFiltersLabel: $('updateFiltersLabel'),
    filtersList: $('filtersList'),

    allowlistForm: $('allowlistForm'),
    allowlistInput: $('allowlistInput'),
    allowlistItems: $('allowlistItems'),
    allowlistEmpty: $('allowlistEmpty'),

    userRulesInput: $('userRulesInput'),
    saveUserRulesBtn: $('saveUserRulesBtn'),

    refreshLogBtn: $('refreshLogBtn'),
    clearLogBtn: $('clearLogBtn'),
    logSearchInput: $('logSearchInput'),
    logList: $('logList'),
    logEmpty: $('logEmpty'),

    toast: $('agToast')
  };

  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove('visible');
    }, 2400);
  }

  function setSwitch(el, on) {
    if (!el) return;
    el.setAttribute('aria-checked', on ? 'true' : 'false');
  }

  function formatNum(n) {
    return Number(n || 0).toLocaleString('ru-RU');
  }

  function formatTime(ts) {
    if (!ts) return '';
    try {
      const d = new Date(ts);
      return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch {
      return '';
    }
  }

  function formatDate(ts) {
    if (!ts) return 'Встроенная база AdGuard';
    try {
      const d = new Date(ts);
      return 'Обновлено: ' + d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    } catch {
      return 'Обновлено недавно';
    }
  }

  function switchTab(tabName) {
    activeTab = tabName;
    document.querySelectorAll('.ag-nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.ag-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === 'tab-' + tabName);
    });
    if (tabName === 'log') {
      loadLog();
    }
  }

  function renderState(st) {
    if (!st) return;
    currentState = st;

    const on = Boolean(st.enabled);
    els.headerStatusBadge.textContent = on ? 'Активен' : 'Выключен';
    els.headerStatusBadge.classList.toggle('active', on);

    els.masterCard.classList.toggle('paused', !on);
    els.masterTitle.textContent = on ? 'Защита AdGuard включена' : 'Защита AdGuard приостановлена';
    els.masterSub.textContent = on
      ? 'Реклама, трекеры и прероллы YouTube блокируются во всех аккаунтах'
      : 'Фильтрация выключена. Включите тумблер, чтобы вернуть блокировку рекламы';
    setSwitch(els.masterToggle, on);

    setSwitch(els.ytAdBlockToggle, st.youtubeAdBlock);
    setSwitch(els.cosmeticToggle, st.cosmeticFiltering);
    setSwitch(els.trackingToggle, st.trackingProtection);
    setSwitch(els.autoUpdateToggle, st.autoUpdate);

    const totalRules = (st.stats.networkRules || 0) + (st.stats.cosmeticRules || 0);
    els.statSession.textContent = formatNum(st.stats.sessionBlocked);
    els.statTotal.textContent = formatNum(st.stats.totalBlocked);
    els.statRules.textContent = formatNum(totalRules);
    els.sidebarRuleInfo.textContent = `${formatNum(totalRules)} правил`;

    const enabledFilters = (st.filters || []).filter((f) => f.enabled).length;
    els.navFiltersCount.textContent = String(enabledFilters);
    els.navAllowCount.textContent = String((st.allowlist || []).length);
    els.navLogCount.textContent = String(Math.min(200, st.stats.sessionBlocked || 0));

    els.filtersUpdatedMeta.textContent = formatDate(st.stats.lastUpdatedAt);
    els.updateFiltersBtn.disabled = Boolean(st.updating);
    els.updateFiltersBtn.classList.toggle('loading', Boolean(st.updating));
    els.updateFiltersLabel.textContent = st.updating ? 'Обновление...' : 'Обновить фильтры';

    renderFilters(st.filters || []);
    renderAllowlist(st.allowlist || []);

    if (!userRulesDirty) {
      els.userRulesInput.value = st.userRules || '';
    }
  }

  function renderFilters(filters) {
    els.filtersList.innerHTML = '';
    for (const f of filters) {
      const row = document.createElement('div');
      row.className = 'ag-row';

      const copy = document.createElement('div');
      copy.className = 'ag-row-copy';

      const title = document.createElement('div');
      title.className = 'ag-row-title';
      title.textContent = f.name;

      const desc = document.createElement('div');
      desc.className = 'ag-row-desc';
      desc.textContent = f.description;

      const meta = document.createElement('div');
      meta.className = 'ag-row-meta tabular';
      const bits = [];
      if (f.enabled && f.ruleCount > 0) bits.push(`${formatNum(f.ruleCount)} правил`);
      else if (!f.downloaded) bits.push('Скачается при включении');
      else bits.push('Отключён');
      if (f.version) bits.push(`v${f.version}`);
      meta.textContent = bits.join(' · ');

      copy.append(title, desc, meta);

      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'ag-switch';
      sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-checked', f.enabled ? 'true' : 'false');
      sw.setAttribute('aria-label', f.name);
      sw.innerHTML = '<span class="ag-switch-thumb"></span>';
      sw.addEventListener('click', async () => {
        const nextVal = !f.enabled;
        sw.disabled = true;
        try {
          const next = await window.adguardApi.toggleFilter(f.id, nextVal);
          renderState(next);
          showToast(nextVal ? `Фильтр «${f.name}» включён` : `Фильтр «${f.name}» выключен`);
        } finally {
          sw.disabled = false;
        }
      });

      row.append(copy, sw);
      els.filtersList.appendChild(row);
    }
  }

  function renderAllowlist(list) {
    document.querySelectorAll('[data-quick-domain]').forEach((chip) => {
      const dom = chip.dataset.quickDomain;
      chip.classList.toggle('active', list.includes(dom));
    });

    els.allowlistItems.innerHTML = '';
    els.allowlistEmpty.classList.toggle('hidden', list.length > 0);

    for (const dom of list) {
      const row = document.createElement('div');
      row.className = 'ag-row';

      const copy = document.createElement('div');
      copy.className = 'ag-row-copy';
      const title = document.createElement('div');
      title.className = 'ag-row-title';
      title.textContent = dom;
      copy.appendChild(title);

      const rmBtn = document.createElement('button');
      rmBtn.type = 'button';
      rmBtn.className = 'ag-danger-btn';
      rmBtn.textContent = 'Удалить';
      rmBtn.addEventListener('click', async () => {
        const next = await window.adguardApi.removeAllowlist(dom);
        renderState(next);
        showToast(`Домен ${dom} удалён из белого списка`);
      });

      row.append(copy, rmBtn);
      els.allowlistItems.appendChild(row);
    }
  }

  function renderLog() {
    const q = (els.logSearchInput.value || '').trim().toLowerCase();
    const filtered = q
      ? currentLog.filter(
          (item) =>
            (item.host || '').toLowerCase().includes(q) ||
            (item.url || '').toLowerCase().includes(q) ||
            (item.rule || '').toLowerCase().includes(q) ||
            (item.filterName || '').toLowerCase().includes(q)
        )
      : currentLog;

    els.logList.innerHTML = '';
    els.logEmpty.classList.toggle('hidden', filtered.length > 0);
    els.navLogCount.textContent = String(currentLog.length);

    for (const item of filtered.slice(0, 120)) {
      const card = document.createElement('div');
      card.className = 'ag-log-item';

      const top = document.createElement('div');
      top.className = 'ag-log-top';

      const badge = document.createElement('span');
      badge.className = 'ag-type-tag';
      badge.textContent = item.type || 'req';

      const host = document.createElement('span');
      host.className = 'ag-log-host';
      host.textContent = item.host || '';

      const tm = document.createElement('span');
      tm.className = 'ag-log-time tabular';
      tm.textContent = formatTime(item.ts);

      top.append(badge, host, tm);

      const urlEl = document.createElement('div');
      urlEl.className = 'ag-log-url';
      urlEl.textContent = item.url || '';
      urlEl.title = item.url || '';

      const foot = document.createElement('div');
      foot.className = 'ag-log-foot';

      const ruleEl = document.createElement('span');
      ruleEl.className = 'ag-log-rule';
      ruleEl.textContent = `${item.filterName || 'AdGuard'} · ${item.rule || ''}`;
      ruleEl.title = ruleEl.textContent;

      const allowBtn = document.createElement('button');
      allowBtn.type = 'button';
      allowBtn.className = 'ag-mini-allow';
      allowBtn.textContent = 'В белый список';
      allowBtn.addEventListener('click', async () => {
        if (!item.host) return;
        const next = await window.adguardApi.addAllowlist(item.host);
        renderState(next);
        showToast(`${item.host} добавлен в белый список`);
      });

      foot.append(ruleEl, allowBtn);
      card.append(top, urlEl, foot);
      els.logList.appendChild(card);
    }
  }

  async function loadLog() {
    currentLog = (await window.adguardApi.getLog()) || [];
    renderLog();
  }

  // Events
  document.querySelectorAll('.ag-nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  els.closeWinBtn.addEventListener('click', () => window.adguardApi.closeWindow());

  els.masterToggle.addEventListener('click', async () => {
    if (!currentState) return;
    const next = await window.adguardApi.updateSettings({ enabled: !currentState.enabled });
    renderState(next);
    showToast(next.enabled ? 'AdGuard включён' : 'AdGuard выключен');
  });

  els.ytAdBlockToggle.addEventListener('click', async () => {
    if (!currentState) return;
    const next = await window.adguardApi.updateSettings({ youtubeAdBlock: !currentState.youtubeAdBlock });
    renderState(next);
  });

  els.cosmeticToggle.addEventListener('click', async () => {
    if (!currentState) return;
    const next = await window.adguardApi.updateSettings({ cosmeticFiltering: !currentState.cosmeticFiltering });
    renderState(next);
  });

  els.trackingToggle.addEventListener('click', async () => {
    if (!currentState) return;
    const next = await window.adguardApi.updateSettings({ trackingProtection: !currentState.trackingProtection });
    renderState(next);
  });

  els.autoUpdateToggle.addEventListener('click', async () => {
    if (!currentState) return;
    const next = await window.adguardApi.updateSettings({ autoUpdate: !currentState.autoUpdate });
    renderState(next);
  });

  els.resetStatsBtn.addEventListener('click', async () => {
    const next = await window.adguardApi.resetStats();
    renderState(next);
    showToast('Счётчик сброшен');
  });

  els.updateFiltersBtn.addEventListener('click', async () => {
    els.updateFiltersBtn.disabled = true;
    els.updateFiltersBtn.classList.add('loading');
    els.updateFiltersLabel.textContent = 'Обновление...';
    const res = await window.adguardApi.updateFilters();
    if (res && res.state) renderState(res.state);
    if (res && res.updated && res.updated.length) {
      showToast(`Обновлено фильтров: ${res.updated.length}`);
    } else if (res && !res.busy) {
      showToast('Не удалось скачать обновления фильтров');
    }
  });

  document.querySelectorAll('[data-quick-domain]').forEach((chip) => {
    chip.addEventListener('click', async () => {
      if (!currentState) return;
      const dom = chip.dataset.quickDomain;
      const inList = (currentState.allowlist || []).includes(dom);
      const next = inList
        ? await window.adguardApi.removeAllowlist(dom)
        : await window.adguardApi.addAllowlist(dom);
      renderState(next);
      showToast(inList ? `${dom} убран из белого списка` : `${dom} добавлен в белый список`);
    });
  });

  els.allowlistForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const raw = (els.allowlistInput.value || '').trim();
    if (!raw) return;
    const next = await window.adguardApi.addAllowlist(raw);
    els.allowlistInput.value = '';
    renderState(next);
    showToast(`Домен добавлен в белый список`);
  });

  els.userRulesInput.addEventListener('input', () => {
    userRulesDirty = true;
  });

  els.saveUserRulesBtn.addEventListener('click', async () => {
    const next = await window.adguardApi.updateSettings({ userRules: els.userRulesInput.value });
    userRulesDirty = false;
    renderState(next);
    showToast('Пользовательские правила применены');
  });

  els.refreshLogBtn.addEventListener('click', loadLog);
  els.clearLogBtn.addEventListener('click', async () => {
    await window.adguardApi.clearLog();
    currentLog = [];
    renderLog();
    showToast('Журнал очищен');
  });
  els.logSearchInput.addEventListener('input', renderLog);

  window.adguardApi.onStateChanged((next) => {
    renderState(next);
    if (activeTab === 'log') loadLog();
  });

  (async () => {
    const st = await window.adguardApi.getState();
    renderState(st);
    setInterval(() => {
      if (activeTab === 'log') loadLog();
    }, 3000);
  })();
})();
