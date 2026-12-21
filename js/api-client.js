'use strict';

(function () {
  var D = window.OwnBookingDomain;
  var STORAGE_KEY = 'dianxiaoer_own_booking_store_v1';

  function getMode() {
    var p = new URLSearchParams(window.location.search);
    var m = (p.get('mode') || (window.APP_CONFIG && window.APP_CONFIG.defaultMode) || 'demo').toLowerCase();
    return m === 'api' ? 'api' : 'demo';
  }

  function apiBase() {
    return (window.APP_CONFIG && window.APP_CONFIG.apiBaseUrl) || '';
  }

  function normalizeDemoStore(parsed) {
    var migrated = false;
    if (!Array.isArray(parsed.services) || !parsed.services.length) {
      parsed.services = D.cloneServices(D.SERVICES);
      migrated = true;
    } else {
      parsed.services = parsed.services
        .filter(function (s) { return s && typeof s === 'object' && s.id && s.name; })
        .map(function (s) {
          var c = Object.assign({}, s);
          if (typeof c.active !== 'boolean') { c.active = c.active !== false; migrated = true; }
          if (!isFinite(Number(c.duration)) || Number(c.duration) < 5) { c.duration = 30; migrated = true; }
          else { c.duration = Math.round(Number(c.duration)); }
          if (!c.icon || D.SERVICE_ICON_KEYS.indexOf(c.icon) === -1) { c.icon = 'calendar'; migrated = true; }
          if (c.priceLabel == null) c.priceLabel = '';
          if (c.badge == null) c.badge = '';
          if (c.desc == null) c.desc = '';
          return c;
        });
      if (!parsed.services.some(function (s) { return !s.deleted; })) {
        parsed.services = D.cloneServices(D.SERVICES);
        migrated = true;
      }
    }
    var prevSettings = parsed.settings || {};
    parsed.settings = D.normalizeSettings(prevSettings);
    if (!prevSettings.openTime || !prevSettings.closeTime || prevSettings.slotStepMinutes == null) {
      migrated = true;
    }
    parsed.bookings = parsed.bookings
      .filter(function (b) { return b && typeof b === 'object' && b.id && b.date && b.startTime; })
      .map(function (b) {
        var c = Object.assign({}, b);
        if (!Array.isArray(c.painPoints)) { c.painPoints = []; migrated = true; }
        if (!c.status || !D.STATUS_META[c.status]) { c.status = 'pending'; migrated = true; }
        if (!isFinite(Number(c.duration)) || Number(c.duration) < 5) {
          c.duration = D.getServiceById(c.serviceId).duration || 30;
          migrated = true;
        }
        return c;
      });
    parsed.blackouts = parsed.blackouts
      .filter(function (bl) { return bl && typeof bl === 'object' && bl.startDate && bl.endDate; })
      .map(function (bl) {
        var c = Object.assign({}, bl);
        if (typeof c.enabled !== 'boolean') { c.enabled = true; migrated = true; }
        return c;
      });
    return { store: parsed, migrated: migrated };
  }

  function loadDemoStore() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.bookings) && Array.isArray(parsed.blackouts)) {
          var res = normalizeDemoStore(parsed);
          if (res.migrated) saveDemoStore(res.store);
          return res.store;
        }
      }
    } catch (_) {}
    var seed = D.createInitialSeedData();
    saveDemoStore(seed);
    return seed;
  }

  function saveDemoStore(data) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (_) {}
  }

  function fetchJson(url, opts) {
    return fetch(apiBase() + url, Object.assign({ headers: { 'Content-Type': 'application/json' } }, opts || {}))
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          if (!res.ok) {
            var err = new Error(body.error || ('請求失敗（' + res.status + '）'));
            err.status = res.status;
            throw err;
          }
          return body;
        });
      });
  }

  function getBootstrap() {
    if (getMode() === 'api') {
      return fetchJson('/api/bootstrap').then(function (res) {
        return Object.assign({ mode: 'api' }, res);
      });
    }
    var st = loadDemoStore();
    D.setRuntimeServices(st.services);
    return Promise.resolve({
      mode: 'demo',
      lineConfigured: false,
      services: D.cloneServices(st.services),
      bookings: st.bookings,
      blackouts: st.blackouts,
      settings: st.settings
    });
  }

  function createBooking(payload) {
    if (getMode() === 'api') {
      return fetchJson('/api/bookings', { method: 'POST', body: JSON.stringify(payload) });
    }
    var st = loadDemoStore();
    D.setRuntimeServices(st.services);
    var svcPick = st.services.find(function (x) { return x.id === payload.serviceId && !x.deleted; });
    if (!svcPick) return Promise.reject(new Error('找不到該諮詢項目，請重新選擇'));
    if (svcPick.active === false) return Promise.reject(new Error('此諮詢項目已下架，請改選其他項目'));
    var check = D.computeSlots({
      date: payload.date,
      serviceId: payload.serviceId,
      bookings: st.bookings,
      blackouts: st.blackouts,
      settings: st.settings,
      bypassLeadTime: !!payload.bypassLeadTimeForOwner
    });
    if (check.blackout) {
      return Promise.reject(new Error('該日期為休假不開放（' + check.blackout.title + '），請改選其他日期。'));
    }
    var matched = check.slots.find(function (s) { return s.time === payload.startTime; });
    if (!matched || !matched.available) {
      return Promise.reject(new Error((matched && matched.reason) ? ('無法預約：' + matched.reason) : '此時段無法預約，請改選其他時段。'));
    }
    var svc = D.getServiceById(payload.serviceId);
    var now = new Date();
    var booking = {
      id: 'DX-' + payload.date.replace(/-/g, '') + '-' + String(Math.floor(100 + Math.random() * 900)),
      date: payload.date,
      startTime: payload.startTime,
      duration: svc.duration,
      serviceId: svc.id,
      customerName: payload.customerName,
      storeName: payload.storeName,
      industry: payload.industry,
      phone: payload.phone,
      lineDisplayName: payload.lineDisplayName || payload.customerName,
      painPoints: payload.painPoints || [],
      note: payload.note || '',
      status: 'pending',
      source: payload.source || 'liff',
      isNew: true,
      createdAt: D.getTodayISO(now) + ' ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0')
    };
    st.bookings.unshift(booking);
    saveDemoStore(st);
    return Promise.resolve({ booking: booking, ceoPushSimulated: true });
  }

  function updateBooking(id, patch) {
    if (getMode() === 'api') {
      return fetchJson('/api/bookings/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(patch) });
    }
    var st = loadDemoStore();
    D.setRuntimeServices(st.services);
    var idx = st.bookings.findIndex(function (b) { return b.id === id; });
    if (idx === -1) return Promise.reject(new Error('找不到該筆預約'));
    var cur = st.bookings[idx];
    if (patch.date || patch.startTime) {
      var targetDate = patch.date || cur.date;
      var targetTime = patch.startTime || cur.startTime;
      var check = D.computeSlots({
        date: targetDate,
        serviceId: cur.serviceId,
        bookings: st.bookings,
        blackouts: st.blackouts,
        settings: st.settings,
        excludeBookingId: cur.id,
        bypassLeadTime: !!patch.bypassLeadTimeForOwner
      });
      if (check.blackout) return Promise.reject(new Error('目標日期為休假不開放（' + check.blackout.title + '）'));
      var slot = check.slots.find(function (s) { return s.time === targetTime; });
      if (!slot || !slot.available) return Promise.reject(new Error('目標時段已被預約或未達提前門檻'));
    }
    st.bookings[idx] = Object.assign({}, cur, patch);
    saveDemoStore(st);
    return Promise.resolve({ booking: st.bookings[idx] });
  }

  function createBlackout(payload) {
    if (getMode() === 'api') {
      return fetchJson('/api/blackouts', { method: 'POST', body: JSON.stringify(payload) });
    }
    var st = loadDemoStore();
    var item = {
      id: 'blk_' + Date.now(),
      title: payload.title || '自訂休假',
      startDate: payload.startDate,
      endDate: payload.endDate,
      enabled: payload.enabled !== false
    };
    st.blackouts.push(item);
    saveDemoStore(st);
    return Promise.resolve({ blackout: item });
  }

  function updateBlackout(id, patch) {
    if (getMode() === 'api') {
      return fetchJson('/api/blackouts/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(patch) });
    }
    var st = loadDemoStore();
    var idx = st.blackouts.findIndex(function (b) { return b.id === id; });
    if (idx === -1) return Promise.reject(new Error('找不到休假區間'));
    st.blackouts[idx] = Object.assign({}, st.blackouts[idx], patch);
    saveDemoStore(st);
    return Promise.resolve({ blackout: st.blackouts[idx] });
  }

  function deleteBlackout(id) {
    if (getMode() === 'api') {
      return fetchJson('/api/blackouts/' + encodeURIComponent(id), { method: 'DELETE' });
    }
    var st = loadDemoStore();
    st.blackouts = st.blackouts.filter(function (b) { return b.id !== id; });
    saveDemoStore(st);
    return Promise.resolve({ ok: true });
  }

  function updateSettings(patch) {
    if (getMode() === 'api') {
      return fetchJson('/api/settings', { method: 'PATCH', body: JSON.stringify(patch) });
    }
    var st = loadDemoStore();
    var result = D.validateSettingsPatch(patch, st.settings);
    if (result.error) return Promise.reject(new Error(result.error));
    st.settings = result.settings;
    saveDemoStore(st);
    return Promise.resolve({ settings: st.settings });
  }

  function listServices() {
    if (getMode() === 'api') return fetchJson('/api/services');
    var st = loadDemoStore();
    return Promise.resolve({ services: st.services.filter(function (x) { return !x.deleted; }) });
  }

  function activeCountExcept(list, id) {
    return list.filter(function (x) { return !x.deleted && x.active !== false && x.id !== id; }).length;
  }

  function createService(payload) {
    if (getMode() === 'api') {
      return fetchJson('/api/services', { method: 'POST', body: JSON.stringify(payload) });
    }
    var v = D.validateServiceInput(payload || {}, false);
    if (v.error) return Promise.reject(new Error(v.error));
    var st = loadDemoStore();
    var item = {
      id: 'svc_' + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36),
      name: v.value.name,
      duration: v.value.duration,
      priceLabel: v.value.priceLabel != null ? v.value.priceLabel : ('免費諮詢・' + v.value.duration + ' 分鐘'),
      badge: v.value.badge != null ? v.value.badge : '',
      icon: v.value.icon || 'calendar',
      desc: v.value.desc != null ? v.value.desc : '',
      active: payload.active !== false
    };
    st.services.push(item);
    saveDemoStore(st);
    return Promise.resolve({ service: item, services: st.services.filter(function (x) { return !x.deleted; }) });
  }

  function updateService(id, patch) {
    if (getMode() === 'api') {
      return fetchJson('/api/services/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(patch) });
    }
    var st = loadDemoStore();
    var idx = st.services.findIndex(function (x) { return x.id === id && !x.deleted; });
    if (idx === -1) return Promise.reject(new Error('找不到該服務項目'));
    var v = D.validateServiceInput(patch || {}, true);
    if (v.error) return Promise.reject(new Error(v.error));
    var cur = st.services[idx];
    if (v.value.active === false && cur.active !== false && activeCountExcept(st.services, cur.id) === 0) {
      return Promise.reject(new Error('至少需保留 1 項上架中的服務項目，無法下架最後一項'));
    }
    st.services[idx] = Object.assign({}, cur, v.value, { id: cur.id });
    saveDemoStore(st);
    return Promise.resolve({ service: st.services[idx], services: st.services.filter(function (x) { return !x.deleted; }) });
  }

  function deleteService(id) {
    if (getMode() === 'api') {
      return fetchJson('/api/services/' + encodeURIComponent(id), { method: 'DELETE' });
    }
    var st = loadDemoStore();
    var idx = st.services.findIndex(function (x) { return x.id === id && !x.deleted; });
    if (idx === -1) return Promise.reject(new Error('找不到該服務項目'));
    var cur = st.services[idx];
    if (cur.active !== false && activeCountExcept(st.services, cur.id) === 0) {
      return Promise.reject(new Error('至少需保留 1 項上架中的服務項目，無法刪除最後一項'));
    }
    st.services[idx] = Object.assign({}, cur, { deleted: true, active: false });
    saveDemoStore(st);
    return Promise.resolve({ ok: true, services: st.services.filter(function (x) { return !x.deleted; }) });
  }

  function resetDemo() {
    if (getMode() === 'api') {
      return fetchJson('/api/demo/reset', { method: 'POST' });
    }
    var seed = D.createInitialSeedData();
    saveDemoStore(seed);
    return Promise.resolve(seed);
  }

  function exportCsvUrl() {
    return getMode() === 'api' ? apiBase() + '/api/customers/export.csv' : null;
  }

  window.OwnApiClient = {
    getMode: getMode,
    getBootstrap: getBootstrap,
    createBooking: createBooking,
    updateBooking: updateBooking,
    createBlackout: createBlackout,
    updateBlackout: updateBlackout,
    deleteBlackout: deleteBlackout,
    updateSettings: updateSettings,
    listServices: listServices,
    createService: createService,
    updateService: updateService,
    deleteService: deleteService,
    resetDemo: resetDemo,
    exportCsvUrl: exportCsvUrl
  };
})();
