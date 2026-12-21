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

  function loadDemoStore() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.bookings) && Array.isArray(parsed.blackouts)) {
          return parsed;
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
    return Promise.resolve({
      mode: 'demo',
      lineConfigured: false,
      services: D.SERVICES,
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
    st.settings = Object.assign({}, st.settings, patch);
    saveDemoStore(st);
    return Promise.resolve({ settings: st.settings });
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
    resetDemo: resetDemo,
    exportCsvUrl: exportCsvUrl
  };
})();
