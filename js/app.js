'use strict';

(function () {
  var D = window.OwnBookingDomain;
  var Api = window.OwnApiClient;
  var Liff = window.LiffBridge;
  var CFG = window.APP_CONFIG || {};

  var VALID_THEMES = ['emerald', 'rose', 'cream', 'apricot', 'roast'];
  var urlParams = new URLSearchParams(window.location.search);
  var customStore = (urlParams.get('store') || '').trim();
  var BRAND_NAME = customStore || CFG.brandName || '店小二數位';
  var initialTheme = (urlParams.get('theme') || CFG.defaultTheme || 'emerald').toLowerCase();
  if (VALID_THEMES.indexOf(initialTheme) === -1) initialTheme = 'emerald';

  var MY_IDS_KEY = 'dianxiaoer_own_my_booking_ids_v1';

  var SERVICE_ICONS = {
    stethoscope: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6 6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3"/><path d="M8 15v1a6 6 0 0 0 6 6 6 6 0 0 0 6-6v-4"/><circle cx="20" cy="10" r="2"/></svg>',
    layers: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
    sparkles: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.3L19 10.2l-5.1 1.9L12 17.5l-1.9-5.4L5 10.2l5.1-1.9Z"/><path d="M19 3l.8 2.1L22 6l-2.2.8L19 9l-.8-2.2L16 6l2.2-.9Z"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M9 15l2 2 4-4"/></svg>',
    chat: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
    megaphone: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 8a5 5 0 0 1 0 8"/><path d="M18 5a9 9 0 0 1 0 14"/></svg>',
    chart: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/></svg>',
    brush: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/><circle cx="11" cy="11" r="2"/></svg>'
  };

  var SERVICE_ICON_LABELS = {
    stethoscope: '健檢',
    layers: '分層',
    sparkles: '閃亮',
    calendar: '行事曆',
    chat: '對話',
    megaphone: '宣傳',
    chart: '成長',
    brush: '設計'
  };

  var DURATION_OPTIONS = [15, 20, 30, 45, 60];

  var DEMO_SAMPLES = [
    {
      customerName: '王思涵',
      phone: '0919-520-881',
      storeName: '花漾指尖美甲',
      industry: '美甲美睫',
      painPoints: ['客人一直一問一答好累', '想要 24 小時自動預約'],
      note: '希望看怎麼把目前官方帳號的價目表跟預約整合在一起。'
    },
    {
      customerName: '李哲瑋',
      phone: '0935-882-104',
      storeName: '暖木咖啡烘焙所',
      industry: '餐飲烘焙',
      painPoints: ['想讓 LINE 門面變高級', '常被放鳥想有提醒'],
      note: '想先做 15 分鐘免費健檢，評估標準包。'
    }
  ];

  var store = {
    mode: Api.getMode(),
    lineConfigured: false,
    services: D.SERVICES,
    bookings: [],
    blackouts: [],
    settings: Object.assign({}, D.DEFAULT_SETTINGS)
  };

  var ui = {
    activeView: 'customer',
    customerTab: 'book', // 'book' | 'my'
    ownerTab: 'timeline', // 'timeline' | 'blackouts' | 'crm' | 'push'
    settingsSubTab: 'services', // 'services' | 'hours' | 'blackouts'
    hoursDraft: null,
    timelineFilter: D.getTodayISO(), // today | tomorrow | dayAfter | 'all'
    crmSearch: '',
    crmFilter: 'all', // 'all' | 'followup' | 'closed_won' | 'no_show'
    sampleIdx: 0,
    myBookingIds: loadMyBookingIds(),
    wizard: createEmptyWizard(),
    drawer: null,
    confirmAction: null
  };

  function createEmptyWizard() {
    return {
      step: 1,
      serviceId: 'svc_healthcheck',
      date: D.addDaysISO(D.getTodayISO(), 1),
      startTime: null,
      customerName: '',
      phone: '',
      storeName: '',
      industry: '美甲美睫',
      painPoints: [],
      note: '',
      errors: {},
      confirmedBookingId: null
    };
  }

  function loadMyBookingIds() {
    try {
      var raw = localStorage.getItem(MY_IDS_KEY);
      if (raw) {
        var arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length) return arr;
      }
    } catch (_) {}
    return ['DX-20261221-001'];
  }

  function saveMyBookingIds() {
    try { localStorage.setItem(MY_IDS_KEY, JSON.stringify(ui.myBookingIds)); } catch (_) {}
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg, type) {
    var box = document.getElementById('toast-container');
    if (!box) return;
    var el = document.createElement('div');
    el.className = 'toast' + (type === 'error' ? ' is-error' : '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3000);
  }

  function applyBrandTheme(themeName) {
    if (VALID_THEMES.indexOf(themeName) === -1) themeName = 'emerald';
    document.documentElement.setAttribute('data-theme', themeName);
    document.querySelectorAll('[data-set-theme]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-set-theme') === themeName);
    });
    return themeName;
  }

  function applyCustomStoreBrand() {
    if (!customStore) return;
    document.title = BRAND_NAME + '｜官方 LINE 免費諮詢預約與預約跟單系統';
    var topName = document.getElementById('top-brand-name');
    if (topName) topName.textContent = BRAND_NAME;
    var hintLabel = document.getElementById('hint-brand-label');
    if (hintLabel) hintLabel.textContent = BRAND_NAME + '（@053kpdzw）';
    var liffTitle = document.getElementById('liff-brand-title');
    if (liffTitle) liffTitle.innerHTML = escapeHtml(BRAND_NAME) + ' <span class="line-verify-badge" title="LINE 官方帳號認證">✓</span>';
  }

  function updateModeBadges() {
    var isApi = store.mode === 'api';
    var label = isApi ? '正式連線' : '示範模式';
    var g = document.getElementById('global-status-pill');
    if (g) {
      g.textContent = label;
      g.classList.toggle('is-api', isApi);
    }
    var m = document.getElementById('liff-mode-chip');
    if (m) m.textContent = label;
  }

  function updatePhoneClock() {
    var el = document.getElementById('phone-clock');
    if (!el) return;
    var now = new Date();
    el.textContent = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  }

  function refreshData() {
    return Api.getBootstrap().then(function (data) {
      store.mode = data.mode || Api.getMode();
      store.lineConfigured = !!data.lineConfigured;
      store.services = (data.services && data.services.length) ? data.services : D.cloneServices(D.SERVICES);
      if (typeof D.setRuntimeServices === 'function') D.setRuntimeServices(store.services);
      store.bookings = data.bookings || [];
      store.blackouts = data.blackouts || [];
      store.settings = D.normalizeSettings(data.settings || {});
      var activeSvcs = D.getActiveServices(store.services);
      if (activeSvcs.length && !activeSvcs.some(function (s) { return s.id === ui.wizard.serviceId; })) {
        ui.wizard.serviceId = activeSvcs[0].id;
      }
      updateModeBadges();
      renderAll();
    });
  }

  function renderAll() {
    updateMyBadge();
    renderCustomerView();
    renderOwnerView();
  }

  function updateMyBadge() {
    var badge = document.getElementById('my-bookings-badge');
    if (!badge) return;
    var count = store.bookings.filter(function (b) {
      return ui.myBookingIds.indexOf(b.id) !== -1 && b.status !== 'cancelled';
    }).length;
    badge.textContent = String(count);
    badge.hidden = count === 0;
  }

  /* ========================================================================
     視角 A：顧客端（LINE LIFF 3 步預約＋我的預約）
     ======================================================================== */
  function renderCustomerView() {
    document.querySelectorAll('#customer-bottom-nav .nav-tab').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.custTab === ui.customerTab);
    });
    var root = document.getElementById('customer-content');
    if (!root) return;

    if (ui.customerTab === 'my') {
      root.innerHTML = renderCustomerMyBookings();
      return;
    }

    if (ui.wizard.confirmedBookingId) {
      var confirmed = store.bookings.find(function (b) { return b.id === ui.wizard.confirmedBookingId; });
      if (confirmed) {
        root.innerHTML = renderCustomerConfirmCard(confirmed);
        return;
      }
      ui.wizard.confirmedBookingId = null;
    }

    var stepperHtml =
      '<div class="stepper" role="navigation" aria-label="預約步驟">' +
        renderStepItem(1, '選項目') +
        renderStepItem(2, '選時段') +
        renderStepItem(3, '填資料') +
      '</div>';

    if (ui.wizard.step === 1) {
      root.innerHTML = renderCustomerHero() + stepperHtml + renderCustomerStep1();
    } else if (ui.wizard.step === 2) {
      root.innerHTML = stepperHtml + renderCustomerStep2();
    } else {
      root.innerHTML = stepperHtml + renderCustomerStep3();
    }
  }

  function renderCustomerHero() {
    return (
      '<div class="hero-banner">' +
        '<span class="hero-kicker">官方 LINE @053kpdzw・免費預約諮詢</span>' +
        '<h1 class="hero-title">' + escapeHtml(BRAND_NAME) + '｜數位門面與預約升級</h1>' +
        '<p class="hero-desc">30 秒完成預約，專人透過官方 LINE 訊息或語音為您的門市健檢規劃。</p>' +
      '</div>'
    );
  }

  function renderStepItem(num, label) {
    var cls = ui.wizard.step === num ? 'is-active' : (ui.wizard.step > num ? 'is-done' : '');
    return '<div class="step-item ' + cls + '"><span class="step-num">' + (ui.wizard.step > num ? '✓' : num) + '</span><span>' + label + '</span></div>';
  }

  function listedServices() {
    return store.services.filter(function (s) { return !s.deleted; });
  }

  function activeServices() {
    return listedServices().filter(function (s) { return s.active !== false; });
  }

  function ensureWizardServiceActive() {
    var act = activeServices();
    if (!act.length) return;
    if (!act.some(function (s) { return s.id === ui.wizard.serviceId; })) {
      ui.wizard.serviceId = act[0].id;
      ui.wizard.startTime = null;
    }
  }

  function renderCustomerStep1() {
    ensureWizardServiceActive();
    var visible = activeServices();
    var cards = visible.map(function (svc) {
      var selected = ui.wizard.serviceId === svc.id;
      return (
        '<button type="button" class="service-card ' + (selected ? 'is-selected' : '') + '" data-pick-service="' + svc.id + '">' +
          '<div class="svc-icon-box" aria-hidden="true">' + (SERVICE_ICONS[svc.icon] || SERVICE_ICONS.calendar) + '</div>' +
          '<div class="svc-body">' +
            '<div class="svc-top-row">' +
              (svc.badge ? '<span class="svc-tag">' + escapeHtml(svc.badge) + '</span>' : '<span></span>') +
              '<span class="svc-price-free">' + escapeHtml(svc.priceLabel) + '</span>' +
            '</div>' +
            '<div class="svc-name">' + escapeHtml(svc.name) + '</div>' +
            '<div class="svc-desc">' + escapeHtml(svc.desc) + '</div>' +
          '</div>' +
        '</button>'
      );
    }).join('');

    return (
      '<div class="section-head"><h2 class="section-title">步驟 1：選擇免費諮詢項目</h2><span class="section-sub">' + visible.length + ' 選 1</span></div>' +
      '<div class="service-list">' + cards + '</div>' +
      '<div style="margin-top:13px;">' +
        '<button type="button" class="btn btn-primary btn-full" data-goto-step="2">下一步：選擇日期與時段 →</button>' +
      '</div>' +
      '<a href="' + escapeHtml(CFG.salonDemoUrl || 'https://erenrush.github.io/dianxiaoer-booking-demo/') + '" target="_blank" rel="noopener noreferrer" class="salon-bridge-card" id="link-salon-demo">' +
        '<div>' +
          '<div class="salon-bridge-label">跨產業客製化示範</div>' +
          '<div class="salon-bridge-text">想看美業顧客實際預約畫面？點此體驗《沐光沙龍》示範版 →</div>' +
        '</div>' +
        '<span class="salon-bridge-arrow" aria-hidden="true">↗</span>' +
      '</a>'
    );
  }

  function renderCustomerStep2() {
    var today = D.getTodayISO();
    var svc = D.getServiceById(ui.wizard.serviceId);
    var datePills = '';
    for (var i = 0; i < 16; i++) {
      var iso = D.addDaysISO(today, i);
      var blk = D.findActiveBlackout(iso, store.blackouts);
      var parts = iso.split('-');
      var isSelected = ui.wizard.date === iso;
      var dayLabel = i === 0 ? '今天' : (i === 1 ? '明天' : D.getWeekdayTW(iso));
      datePills +=
        '<button type="button" class="date-pill ' + (isSelected ? 'is-active' : '') + (blk ? ' is-blackout' : '') + '" data-pick-date="' + iso + '">' +
          '<div class="dp-week">' + dayLabel + '</div>' +
          '<div class="dp-day">' + parts[1] + '/' + parts[2] + '</div>' +
          '<div class="dp-tag">' + (blk ? '休假' : '可約') + '</div>' +
        '</button>';
    }

    var slotResult = D.computeSlots({
      date: ui.wizard.date,
      serviceId: ui.wizard.serviceId,
      bookings: store.bookings,
      blackouts: store.blackouts,
      settings: store.settings
    });

    var slotSection = '';
    if (slotResult.blackout) {
      slotSection =
        '<div class="blackout-notice" id="blackout-alert">' +
          '<div class="blackout-notice-title">休假不開放（' + escapeHtml(slotResult.blackout.title) + '）</div>' +
          '<div class="blackout-notice-desc">' + escapeHtml(slotResult.blackout.startDate) + ' ～ ' + escapeHtml(slotResult.blackout.endDate) + ' 暫停接單，請改選其他日期。</div>' +
        '</div>';
    } else {
      var btns = slotResult.slots.map(function (s) {
        var selected = ui.wizard.startTime === s.time && s.available;
        return (
          '<button type="button" class="slot-btn ' + (selected ? 'is-selected' : '') + '" data-pick-time="' + s.time + '"' + (s.available ? '' : ' disabled') + ' title="' + escapeHtml(s.reason || '可預約') + '">' +
            '<span class="slot-time">' + s.time + '</span>' +
            '<span class="slot-sub">' + (s.available ? '可預約' : escapeHtml(s.reason)) + '</span>' +
          '</button>'
        );
      }).join('');
      slotSection =
        '<div class="slot-legend">' +
          '<span>每日 ' + store.settings.openTime + '–' + store.settings.closeTime + '</span>' +
          '<span>• 每 ' + store.settings.slotStepMinutes + ' 分鐘一格</span>' +
          '<span>• ' + (Number(store.settings.bufferMinutes) > 0 ? '單筆自動留 ' + store.settings.bufferMinutes + ' 分鐘緩衝' : '不另留緩衝時間') + '</span>' +
          '<span>• ' + (Number(store.settings.minLeadHours) > 0 ? '須提前 ' + store.settings.minLeadHours + ' 小時預約' : '不限提前預約時間') + '</span>' +
        '</div>' +
        '<div class="slot-grid">' + btns + '</div>';
    }

    return (
      '<div class="section-head">' +
        '<h2 class="section-title">步驟 2：選擇日期與時段</h2>' +
        '<span class="section-sub">' + escapeHtml(svc.priceLabel) + '</span>' +
      '</div>' +
      '<div class="date-strip" id="customer-date-strip">' + datePills + '</div>' +
      slotSection +
      '<div class="btn-row">' +
        '<button type="button" class="btn btn-outline" data-goto-step="1">← 上一步</button>' +
        '<button type="button" class="btn btn-primary" style="flex:1" data-goto-step="3"' + (ui.wizard.startTime && !slotResult.blackout ? '' : ' disabled') + '>下一步：填寫聯絡資料 →</button>' +
      '</div>'
    );
  }

  function renderCustomerStep3() {
    var svc = D.getServiceById(ui.wizard.serviceId);
    var errs = ui.wizard.errors || {};

    var industryOpts = D.INDUSTRIES.map(function (ind) {
      return '<option value="' + escapeHtml(ind) + '"' + (ui.wizard.industry === ind ? ' selected' : '') + '>' + escapeHtml(ind) + '</option>';
    }).join('');

    var painPills = D.PAIN_POINT_OPTIONS.map(function (p) {
      var active = ui.wizard.painPoints.indexOf(p) !== -1;
      return '<button type="button" class="pain-pill ' + (active ? 'is-selected' : '') + '" data-toggle-pain="' + escapeHtml(p) + '">' + (active ? '✓ ' : '+ ') + escapeHtml(p) + '</button>';
    }).join('');

    return (
      '<div class="section-head">' +
        '<h2 class="section-title">步驟 3：填寫基本資料</h2>' +
        '<button type="button" class="btn btn-gold btn-sm" id="btn-autofill-customer">一鍵填入示範資料</button>' +
      '</div>' +
      '<div class="form-card" style="background:var(--brand-primary-soft);border-color:var(--brand-border);">' +
        '<div style="font-size:12px;font-weight:800;color:var(--brand-primary);">' + escapeHtml(svc.name) + '</div>' +
        '<div style="font-size:12px;color:var(--brand-text-sub);margin-top:2px;">時間：' + D.formatDateTW(ui.wizard.date) + ' ' + escapeHtml(ui.wizard.startTime) + '（免費諮詢）</div>' +
      '</div>' +
      '<form id="customer-booking-form" class="form-card" novalidate>' +
        '<div class="form-group">' +
          '<label class="form-label" for="f-name">您的稱呼<span class="req">*</span></label>' +
          '<input id="f-name" class="form-input" type="text" placeholder="例如：陳店長 / 小美" value="' + escapeHtml(ui.wizard.customerName) + '" />' +
          (errs.customerName ? '<div class="form-error">' + escapeHtml(errs.customerName) + '</div>' : '') +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label" for="f-phone">聯絡電話<span class="req">*</span></label>' +
          '<input id="f-phone" class="form-input" type="tel" placeholder="例如：0912-345-678" value="' + escapeHtml(ui.wizard.phone) + '" />' +
          (errs.phone ? '<div class="form-error">' + escapeHtml(errs.phone) + '</div>' : '') +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label" for="f-store">店名／品牌名<span class="req">*</span></label>' +
          '<input id="f-store" class="form-input" type="text" placeholder="例如：晴甲日美甲工作室" value="' + escapeHtml(ui.wizard.storeName) + '" />' +
          (errs.storeName ? '<div class="form-error">' + escapeHtml(errs.storeName) + '</div>' : '') +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label" for="f-industry">產業別<span class="req">*</span></label>' +
          '<select id="f-industry" class="form-select">' + industryOpts + '</select>' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label">目前最想解決的事（可多選，免打字）</label>' +
          '<div class="pain-pill-grid">' + painPills + '</div>' +
        '</div>' +
        '<div class="form-group" style="margin-bottom:0;">' +
          '<label class="form-label" for="f-note">其他備註（選填）</label>' +
          '<textarea id="f-note" class="form-textarea" rows="2" placeholder="想先讓顧問了解的現況或問題…">' + escapeHtml(ui.wizard.note) + '</textarea>' +
        '</div>' +
      '</form>' +
      '<div class="reassure-note">本預約僅供諮詢聯繫，資料絕不外洩，由店小二數位專人服務。</div>' +
      '<div class="btn-row">' +
        '<button type="button" class="btn btn-outline" data-goto-step="2">← 上一步</button>' +
        '<button type="submit" form="customer-booking-form" class="btn btn-primary" style="flex:1" id="btn-submit-booking">確認送出免費預約</button>' +
      '</div>'
    );
  }

  function renderCustomerConfirmCard(b) {
    var svc = D.getServiceById(b.serviceId);
    var gcalUrl = D.buildGoogleCalendarUrl(b);
    return (
      '<div class="hero-banner">' +
        '<span class="hero-kicker">預約成立・編號 ' + escapeHtml(b.id) + '</span>' +
        '<h2 class="hero-title">已為您保留諮詢時段！</h2>' +
        '<p class="hero-desc">' + escapeHtml(store.settings.contactMethodText) + '</p>' +
      '</div>' +
      '<div class="form-card">' +
        '<div class="flex-row"><span class="flex-label">諮詢項目</span><span class="flex-val">' + escapeHtml(svc.name) + '</span></div>' +
        '<div class="flex-row"><span class="flex-label">預約時間</span><span class="flex-val">' + D.formatDateTW(b.date) + ' ' + escapeHtml(b.startTime) + '</span></div>' +
        '<div class="flex-row"><span class="flex-label">店名／產業</span><span class="flex-val">' + escapeHtml(b.storeName) + '（' + escapeHtml(b.industry) + '）</span></div>' +
        '<div class="flex-row"><span class="flex-label">聯絡人</span><span class="flex-val">' + escapeHtml(b.customerName) + '｜' + escapeHtml(b.phone) + '</span></div>' +
        '<div class="flex-note-box">' + escapeHtml(store.settings.contactMethodText) + '</div>' +
        '<div class="btn-row" style="margin-top:10px;">' +
          '<button type="button" class="btn btn-primary btn-sm" style="flex:1" data-download-ics="' + b.id + '">加到行事曆</button>' +
          '<a href="' + escapeHtml(gcalUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn-gold btn-sm" style="flex:1">加入 Google 行事曆</a>' +
        '</div>' +
      '</div>' +
      '<div class="line-chat-box">' +
        '<div class="line-chat-meta">LINE 官方帳號（@053kpdzw）自動推播 LINE 卡片通知預覽</div>' +
        '<div class="flex-bubble">' +
          '<div class="flex-hero">' +
            '<div class="flex-kicker">店小二數位｜諮詢預約確認</div>' +
            '<div class="flex-title">' + escapeHtml(svc.name) + '</div>' +
          '</div>' +
          '<div class="flex-body">' +
            '<div class="flex-row"><span class="flex-label">預約時段</span><span class="flex-val">' + D.formatDateTW(b.date) + ' ' + escapeHtml(b.startTime) + '</span></div>' +
            '<div class="flex-row"><span class="flex-label">預約門市</span><span class="flex-val">' + escapeHtml(b.storeName) + '</span></div>' +
            '<div class="flex-row"><span class="flex-label">聯繫方式</span><span class="flex-val">官方 LINE 訊息／語音</span></div>' +
            '<div class="flex-note-box">前一天 18:00 將自動發送提醒，如需改期或取消可點下方「我的預約」。</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="btn-row">' +
        '<button type="button" class="btn btn-outline" style="flex:1" id="btn-go-my-bookings">前往我的預約</button>' +
        '<button type="button" class="btn btn-primary" style="flex:1" id="btn-book-another">再預約一筆</button>' +
      '</div>'
    );
  }

  function renderCustomerMyBookings() {
    var list = store.bookings.filter(function (b) {
      return ui.myBookingIds.indexOf(b.id) !== -1;
    });
    if (!list.length) {
      return '<div class="empty-state">目前尚無您的預約紀錄，點選下方「免費預約」即可 3 步完成預約。</div>';
    }
    return (
      '<div class="section-head"><h2 class="section-title">我的預約紀錄</h2><span class="section-sub">共 ' + list.length + ' 筆</span></div>' +
      list.map(function (b) {
        var svc = D.getServiceById(b.serviceId);
        var st = D.STATUS_META[b.status] || D.STATUS_META.pending;
        var canModify = b.status !== 'cancelled' && b.status !== 'completed' && b.status !== 'closed_won';
        return (
          '<div class="booking-card">' +
            '<div class="bk-head">' +
              '<span class="bk-time">' + D.formatDateTW(b.date) + ' ' + escapeHtml(b.startTime) + '</span>' +
              '<span class="st-badge ' + st.cls + '">' + escapeHtml(st.label) + '</span>' +
            '</div>' +
            '<div class="bk-meta"><strong>' + escapeHtml(svc.name) + '</strong><br/>' + escapeHtml(b.storeName) + '（' + escapeHtml(b.industry) + '）｜' + escapeHtml(b.customerName) + '</div>' +
            '<div style="font-size:11.5px;color:var(--brand-primary);background:var(--brand-primary-soft);padding:6px 8px;border-radius:8px;margin-bottom:8px;">聯繫方式：官方 LINE（@053kpdzw）訊息或語音聯繫</div>' +
            '<div class="btn-row">' +
              '<button type="button" class="btn btn-outline btn-sm" data-download-ics="' + b.id + '">加到行事曆</button>' +
              (canModify
                ? '<button type="button" class="btn btn-primary btn-sm" data-open-reschedule="' + b.id + '">改期</button>' +
                  '<button type="button" class="btn btn-danger-outline btn-sm" data-cancel-booking="' + b.id + '">取消預約</button>'
                : '') +
            '</div>' +
          '</div>'
        );
      }).join('')
    );
  }

  /* ========================================================================
     視角 B：老闆／CEO 端（B2B 諮詢跟單後台）
     ======================================================================== */
  function renderOwnerHeader() {
    var header = document.getElementById('owner-header');
    if (!header) return;
    var today = D.getTodayISO();
    var weekEnd = D.addDaysISO(today, 6);
    var todayActive = store.bookings.filter(function (b) { return b.date === today && b.status !== 'cancelled'; }).length;
    var weekLeads = store.bookings.filter(function (b) { return b.date >= today && b.date <= weekEnd && b.status !== 'cancelled'; }).length;
    var closedWon = store.bookings.filter(function (b) { return b.status === 'closed_won'; }).length;

    var dateLabelText = ui.timelineFilter === 'all' ? '全部排程' : D.formatDateTW(ui.timelineFilter);

    header.innerHTML =
      '<div class="owner-top-row">' +
        '<div class="owner-shop-title"><span>' + escapeHtml(BRAND_NAME) + ' 後台</span><span class="owner-tag">' + (store.mode === 'api' ? '正式連線' : '預約跟單') + '</span></div>' +
        '<div class="owner-date-label" id="owner-header-date">' + escapeHtml(dateLabelText) + '</div>' +
      '</div>' +
      (ui.ownerTab === 'timeline' ? '<div class="kpi-grid-3">' +
        '<div class="kpi-card"><div class="kpi-label">今日有效諮詢</div><div class="kpi-val">' + todayActive + ' 筆</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">本週潛在商機</div><div class="kpi-val">' + weekLeads + ' 筆</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">已成交數</div><div class="kpi-val is-gold">' + closedWon + ' 家</div></div>' +
      '</div>' : '');
  }

  function renderOwnerView() {
    renderOwnerHeader();
    document.querySelectorAll('#owner-bottom-nav .nav-tab').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.ownerTab === ui.ownerTab);
    });
    var root = document.getElementById('owner-content');
    if (!root) return;

    if (ui.ownerTab === 'timeline') root.innerHTML = renderOwnerTimeline();
    else if (ui.ownerTab === 'blackouts') root.innerHTML = renderOwnerBlackouts();
    else if (ui.ownerTab === 'crm') root.innerHTML = renderOwnerCrm();
    else root.innerHTML = renderOwnerPush();
  }

  function renderOwnerTimeline() {
    var today = D.getTodayISO();
    var tomorrow = D.addDaysISO(today, 1);
    var dayAfter = D.addDaysISO(today, 2);

    var filters = [
      { key: today, label: '今天' },
      { key: tomorrow, label: '明天' },
      { key: dayAfter, label: '後天' },
      { key: 'all', label: '全部' }
    ];

    var chips = filters.map(function (f) {
      var cnt = f.key === 'all'
        ? store.bookings.length
        : store.bookings.filter(function (b) { return b.date === f.key && b.status !== 'cancelled'; }).length;
      return '<button type="button" class="chip-btn ' + (ui.timelineFilter === f.key ? 'is-active' : '') + '" data-timeline-filter="' + f.key + '">' + f.label + '（' + cnt + '）</button>';
    }).join('');

    var list = store.bookings
      .filter(function (b) { return ui.timelineFilter === 'all' ? true : b.date === ui.timelineFilter; })
      .sort(function (a, b) { return (a.date + a.startTime).localeCompare(b.date + b.startTime); });

    var cards = !list.length
      ? '<div class="empty-state">這個日期目前沒有諮詢排程，點上方「10 秒手動補單」即可建立預約。</div>'
      : list.map(function (b) {
          var svc = D.getServiceById(b.serviceId);
          var st = D.STATUS_META[b.status] || D.STATUS_META.pending;
          var painHtml = (b.painPoints || []).map(function (p) { return '<span class="mini-tag">' + escapeHtml(p) + '</span>'; }).join('');
          var statusBtns = D.STATUS_ORDER.map(function (key) {
            var meta = D.STATUS_META[key];
            return '<button type="button" class="st-switch-btn ' + (b.status === key ? 'is-active' : '') + '" data-set-status="' + b.id + '" data-status="' + key + '">' + escapeHtml(meta.label) + '</button>';
          }).join('');
          return (
            '<div class="booking-card">' +
              '<div class="bk-head">' +
                '<span class="bk-time">' + D.formatDateTW(b.date) + ' ' + escapeHtml(b.startTime) + '</span>' +
                '<span class="st-badge ' + st.cls + '">' + escapeHtml(st.label) + '</span>' +
              '</div>' +
              '<div class="bk-meta"><strong>' + escapeHtml(b.storeName) + '</strong>（' + escapeHtml(b.industry) + '）｜' + escapeHtml(b.customerName) + ' ' + escapeHtml(b.phone) + '<br/>項目：' + escapeHtml(svc.name) + '</div>' +
              (painHtml ? '<div class="bk-tags">' + painHtml + '</div>' : '') +
              (b.note ? '<div style="font-size:11.5px;color:var(--brand-text-muted);margin-bottom:7px;">備註：' + escapeHtml(b.note) + '</div>' : '') +
              '<div class="status-action-grid">' + statusBtns + '</div>' +
            '</div>'
          );
        }).join('');

    return (
      '<div class="section-head">' +
        '<h2 class="section-title">諮詢排程與跟單</h2>' +
        '<button type="button" class="btn btn-gold btn-sm" id="btn-open-manual">+ 10 秒手動補單</button>' +
      '</div>' +
      '<div class="chip-row">' + chips + '</div>' +
      cards
    );
  }

  function renderSettingsSubTabs() {
    var tabs = [
      { key: 'services', label: '服務項目' },
      { key: 'hours', label: '營業時間' },
      { key: 'blackouts', label: '休假鎖定' }
    ];
    return '<div class="settings-subtabs" role="tablist" aria-label="營業設定分類">' + tabs.map(function (t) {
      return '<button type="button" role="tab" class="settings-subtab ' + (ui.settingsSubTab === t.key ? 'is-active' : '') + '" data-settings-subtab="' + t.key + '" aria-selected="' + (ui.settingsSubTab === t.key ? 'true' : 'false') + '">' + t.label + '</button>';
    }).join('') + '</div>';
  }

  function renderOwnerBlackouts() {
    var body = '';
    if (ui.settingsSubTab === 'services') body = renderServiceEditor();
    else if (ui.settingsSubTab === 'hours') body = renderHoursEditor();
    else body = renderBlackoutList();
    return (
      '<div class="section-head"><h2 class="section-title">營業設定</h2><span class="section-sub">改完立即同步顧客端</span></div>' +
      renderSettingsSubTabs() +
      body
    );
  }

  function renderServiceEditor() {
    var list = listedServices();
    var activeCnt = activeServices().length;
    var cards = list.map(function (svc) {
      var on = svc.active !== false;
      return (
        '<div class="svc-admin-card ' + (on ? '' : 'is-off') + '" data-service-card="' + svc.id + '">' +
          '<div class="svc-icon-box" aria-hidden="true">' + (SERVICE_ICONS[svc.icon] || SERVICE_ICONS.calendar) + '</div>' +
          '<div class="svc-admin-body">' +
            '<div class="svc-admin-name">' + escapeHtml(svc.name) + '</div>' +
            '<div class="svc-admin-meta">' +
              '<span class="mini-tag">' + escapeHtml(svc.duration) + ' 分鐘</span>' +
              (svc.priceLabel ? '<span class="mini-tag">' + escapeHtml(svc.priceLabel) + '</span>' : '') +
              (svc.badge ? '<span class="svc-tag">' + escapeHtml(svc.badge) + '</span>' : '') +
            '</div>' +
            '<div class="svc-admin-actions">' +
              '<button type="button" class="btn btn-outline btn-sm" data-edit-service="' + svc.id + '">編輯</button>' +
              '<button type="button" class="btn btn-danger-outline btn-sm" data-delete-service="' + svc.id + '">刪除</button>' +
              '<span class="svc-admin-state ' + (on ? 'is-on' : '') + '">' + (on ? '上架中' : '已下架') + '</span>' +
              '<button type="button" class="toggle-btn ' + (on ? 'is-on' : '') + '" data-toggle-service="' + svc.id + '" aria-label="' + (on ? '下架' : '上架') + escapeHtml(svc.name) + '"></button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');
    return (
      '<div class="editor-hint">開啟開關＝顧客端步驟 1 看得到；關閉＝暫時下架（已成立的預約不受影響）。至少保留 1 項上架。</div>' +
      '<div class="section-head" style="margin-top:6px;"><h3 class="section-title">服務項目清單（上架 ' + activeCnt + '／共 ' + list.length + ' 項）</h3></div>' +
      '<div class="svc-admin-list">' + cards + '</div>' +
      '<button type="button" class="btn btn-primary btn-full" id="btn-add-service" style="margin-top:10px;">＋新增服務項目</button>'
    );
  }

  function timeOptions(fromHour, toHour, selected) {
    var html = '';
    for (var h = fromHour; h <= toHour; h++) {
      var t = String(h).padStart(2, '0') + ':00';
      html += '<option value="' + t + '"' + (selected === t ? ' selected' : '') + '>' + t + '</option>';
      if (h < toHour) {
        var t2 = String(h).padStart(2, '0') + ':30';
        html += '<option value="' + t2 + '"' + (selected === t2 ? ' selected' : '') + '>' + t2 + '</option>';
      }
    }
    if (html.indexOf('value="' + selected + '"') === -1 && selected) {
      html = '<option value="' + escapeHtml(selected) + '" selected>' + escapeHtml(selected) + '</option>' + html;
    }
    return html;
  }

  function choicePills(name, options, selected) {
    return '<div class="choice-pill-row" data-choice-group="' + name + '">' + options.map(function (o) {
      return '<button type="button" class="choice-pill ' + (String(selected) === String(o.value) ? 'is-selected' : '') + '" data-choice-field="' + name + '" data-choice-value="' + o.value + '">' + o.label + '</button>';
    }).join('') + '</div>';
  }

  function currentHoursDraft() {
    if (!ui.hoursDraft) {
      ui.hoursDraft = {
        openTime: store.settings.openTime,
        closeTime: store.settings.closeTime,
        slotStepMinutes: Number(store.settings.slotStepMinutes),
        bufferMinutes: Number(store.settings.bufferMinutes),
        minLeadHours: Number(store.settings.minLeadHours),
        error: ''
      };
    }
    return ui.hoursDraft;
  }

  function renderHoursEditor() {
    var d = currentHoursDraft();
    return (
      '<form id="form-hours" class="form-card hours-form" novalidate>' +
        '<div class="editor-hint" style="margin-top:0;">設定每天可接受諮詢的時間與預約規則，儲存後顧客端步驟 2 立即更新。</div>' +
        '<div class="btn-row">' +
          '<div class="form-group" style="flex:1"><label class="form-label" for="hrs-open">每日開始時間</label><select id="hrs-open" class="form-select">' + timeOptions(8, 18, d.openTime) + '</select></div>' +
          '<div class="form-group" style="flex:1"><label class="form-label" for="hrs-close">每日結束時間</label><select id="hrs-close" class="form-select">' + timeOptions(12, 23, d.closeTime) + '</select></div>' +
        '</div>' +
        '<div class="form-group"><label class="form-label">預約時段間隔</label>' + choicePills('slotStepMinutes', [{ value: 30, label: '30 分鐘' }, { value: 60, label: '60 分鐘' }], d.slotStepMinutes) + '</div>' +
        '<div class="form-group"><label class="form-label">每筆預約緩衝時間</label>' + choicePills('bufferMinutes', [{ value: 0, label: '0 分鐘' }, { value: 15, label: '15 分鐘' }, { value: 30, label: '30 分鐘' }], d.bufferMinutes) + '</div>' +
        '<div class="form-group"><label class="form-label">至少提前預約門檻</label>' + choicePills('minLeadHours', [{ value: 0, label: '不限制（0 小時）' }, { value: 1, label: '1 小時' }, { value: 2, label: '2 小時' }, { value: 4, label: '4 小時' }, { value: 24, label: '24 小時' }], d.minLeadHours) + '</div>' +
        (d.error ? '<div class="form-error" id="hours-error" style="margin-bottom:8px;">' + escapeHtml(d.error) + '</div>' : '') +
        '<button type="submit" class="btn btn-primary btn-full" id="btn-save-hours">儲存營業設定</button>' +
      '</form>' +
      '<div class="form-card" style="background:var(--brand-primary-soft);margin-top:10px;">' +
        '<div style="font-size:12px;font-weight:800;color:var(--brand-primary);">目前生效中的預約規則</div>' +
        '<div style="font-size:12px;color:var(--brand-text-sub);margin-top:3px;">開放時段：每日 ' + store.settings.openTime + '–' + store.settings.closeTime + '（每 ' + store.settings.slotStepMinutes + ' 分鐘一格）<br/>緩衝保護：' + (Number(store.settings.bufferMinutes) > 0 ? '每筆後自動留 ' + store.settings.bufferMinutes + ' 分鐘' : '不另留緩衝') + '・' + (Number(store.settings.minLeadHours) > 0 ? '至少提前 ' + store.settings.minLeadHours + ' 小時預約' : '不限提前預約時間') + '</div>' +
      '</div>' +
      '<div class="setting-row" style="margin-top:10px;">' +
        '<div>' +
          '<div style="font-size:13px;font-weight:800;">前一天 18:00 自動提醒總開關</div>' +
          '<div style="font-size:11.5px;color:var(--brand-text-sub);">僅針對「待諮詢／已確認」發送，省 LINE 推播則數</div>' +
        '</div>' +
        '<button type="button" id="btn-toggle-reminder" class="toggle-btn ' + (store.settings.reminderEnabled ? 'is-on' : '') + '" aria-label="切換前一天自動提醒"></button>' +
      '</div>'
    );
  }

  function renderBlackoutList() {
    var listHtml = store.blackouts.map(function (blk) {
      return (
        '<div class="setting-row">' +
          '<div style="min-width:0;">' +
            '<div style="font-size:13.5px;font-weight:800;color:var(--brand-text);">' + escapeHtml(blk.title) + '</div>' +
            '<div style="font-size:12px;color:var(--brand-text-sub);">' + escapeHtml(blk.startDate) + ' ～ ' + escapeHtml(blk.endDate) + '・' + (blk.enabled ? '已鎖定（顧客端不可選）' : '已解除（開放預約）') + '</div>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:8px;">' +
            '<button type="button" class="toggle-btn ' + (blk.enabled ? 'is-on' : '') + '" data-toggle-blackout="' + blk.id + '" aria-label="切換休假鎖定"></button>' +
            (blk.id !== 'blk_japan_trip' ? '<button type="button" class="btn btn-danger-outline btn-sm" data-delete-blackout="' + blk.id + '">刪除</button>' : '') +
          '</div>' +
        '</div>'
      );
    }).join('');

    return (
      '<div class="section-head"><h3 class="section-title">休假區間一鍵鎖定</h3></div>' +
      (listHtml || '<div class="empty-state">目前沒有休假區間。</div>') +
      '<form id="form-add-blackout" class="form-card" style="margin-top:10px;">' +
        '<div style="font-size:13px;font-weight:800;margin-bottom:8px;color:var(--brand-primary);">新增自訂休假區間</div>' +
        '<div class="form-group"><label class="form-label" for="blk-title">休假名稱</label><input id="blk-title" class="form-input" type="text" placeholder="例如：春節連假 / 內部進修" required /></div>' +
        '<div class="btn-row">' +
          '<div class="form-group" style="flex:1"><label class="form-label" for="blk-start">開始日期</label><input id="blk-start" class="form-input" type="date" required /></div>' +
          '<div class="form-group" style="flex:1"><label class="form-label" for="blk-end">結束日期</label><input id="blk-end" class="form-input" type="date" required /></div>' +
        '</div>' +
        '<button type="submit" class="btn btn-primary btn-full btn-sm">新增並立即鎖定</button>' +
      '</form>'
    );
  }

  function renderOwnerCrm() {
    var q = ui.crmSearch.trim().toLowerCase();
    var all = store.bookings;
    var cntFollow = all.filter(function (b) { return b.status === 'pending' || b.status === 'confirmed' || b.status === 'rescheduled'; }).length;
    var cntWon = all.filter(function (b) { return b.status === 'closed_won'; }).length;
    var cntNoShow = all.filter(function (b) { return b.status === 'no_show'; }).length;

    var filtered = all.filter(function (b) {
      if (ui.crmFilter === 'followup' && ['pending', 'confirmed', 'rescheduled'].indexOf(b.status) === -1) return false;
      if (ui.crmFilter === 'closed_won' && b.status !== 'closed_won') return false;
      if (ui.crmFilter === 'no_show' && b.status !== 'no_show') return false;
      if (q) {
        var hay = (b.storeName + ' ' + b.customerName + ' ' + b.industry + ' ' + b.phone + ' ' + (b.painPoints || []).join(' ')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    var rows = !filtered.length
      ? '<div class="empty-state">找不到符合條件的潛在客戶。</div>'
      : filtered.map(function (b) {
          var svc = D.getServiceById(b.serviceId);
          var st = D.STATUS_META[b.status] || D.STATUS_META.pending;
          return (
            '<div class="booking-card">' +
              '<div class="bk-head">' +
                '<span class="bk-time">' + escapeHtml(b.storeName) + '</span>' +
                '<span class="st-badge ' + st.cls + '">' + escapeHtml(st.label) + '</span>' +
              '</div>' +
              '<div class="bk-meta">' + escapeHtml(b.industry) + '｜' + escapeHtml(b.customerName) + '（' + escapeHtml(b.phone) + '）<br/>預約：' + escapeHtml(svc.name) + '（' + D.formatDateTW(b.date) + ' ' + escapeHtml(b.startTime) + '）</div>' +
              ((b.painPoints && b.painPoints.length)
                ? '<div class="bk-tags">' + b.painPoints.map(function (p) { return '<span class="mini-tag">' + escapeHtml(p) + '</span>'; }).join('') + '</div>'
                : '') +
            '</div>'
          );
        }).join('');

    return (
      '<div class="toolbar-row">' +
        '<input type="search" id="owner-crm-search" class="search-input" placeholder="搜尋店名、產業、姓名或電話" value="' + escapeHtml(ui.crmSearch) + '" />' +
        '<button type="button" class="btn btn-gold btn-sm" id="btn-export-csv">匯出名單</button>' +
      '</div>' +
      '<div class="chip-row" id="crm-filter-row">' +
        '<button type="button" class="chip-btn ' + (ui.crmFilter === 'all' ? 'is-active' : '') + '" data-crm-filter="all">全部（' + all.length + '）</button>' +
        '<button type="button" class="chip-btn ' + (ui.crmFilter === 'followup' ? 'is-active' : '') + '" data-crm-filter="followup">待跟進（' + cntFollow + '）</button>' +
        '<button type="button" class="chip-btn ' + (ui.crmFilter === 'closed_won' ? 'is-active' : '') + '" data-crm-filter="closed_won">已成交（' + cntWon + '）</button>' +
        '<button type="button" class="chip-btn ' + (ui.crmFilter === 'no_show' ? 'is-active' : '') + '" data-crm-filter="no_show">未出席（' + cntNoShow + '）</button>' +
      '</div>' +
      rows
    );
  }

  function renderOwnerPush() {
    var latest = store.bookings[0];
    var svc = latest ? D.getServiceById(latest.serviceId) : D.SERVICES[0];
    var tomorrow = D.addDaysISO(D.getTodayISO(), 1);
    var remindTargets = store.bookings.filter(function (b) {
      return b.date === tomorrow && (b.status === 'pending' || b.status === 'confirmed');
    });

    return (
      '<div class="section-head">' +
        '<h2 class="section-title">CEO 3 秒內即時新單 LINE 卡片通知</h2>' +
        '<button type="button" class="btn btn-gold btn-sm" id="btn-sim-ceo-push">模擬推播</button>' +
      '</div>' +
      '<div class="line-chat-box">' +
        '<div class="line-chat-meta">推播對象：CEO 官方 LINE（新單成立 3 秒內送達）</div>' +
        (latest
          ? '<div class="flex-bubble">' +
              '<div class="flex-hero">' +
                '<div class="flex-kicker">🔔 店小二數位・新諮詢預約進單</div>' +
                '<div class="flex-title">' + escapeHtml(latest.storeName) + '（' + escapeHtml(latest.industry) + '）</div>' +
              '</div>' +
              '<div class="flex-body">' +
                '<div class="flex-row"><span class="flex-label">預約項目</span><span class="flex-val">' + escapeHtml(svc.name) + '</span></div>' +
                '<div class="flex-row"><span class="flex-label">諮詢時段</span><span class="flex-val">' + D.formatDateTW(latest.date) + ' ' + escapeHtml(latest.startTime) + '</span></div>' +
                '<div class="flex-row"><span class="flex-label">聯絡人</span><span class="flex-val">' + escapeHtml(latest.customerName) + '｜' + escapeHtml(latest.phone) + '</span></div>' +
                '<div class="flex-row"><span class="flex-label">痛點標籤</span><span class="flex-val">' + escapeHtml((latest.painPoints || []).join('、') || '未勾選') + '</span></div>' +
              '</div>' +
            '</div>'
          : '<div class="empty-state">尚無新單可預覽</div>') +
      '</div>' +
      '<div class="section-head"><h3 class="section-title">前一天 18:00 顧客自動提醒預覽</h3><span class="st-badge ' + (store.settings.reminderEnabled ? 'st-completed' : 'st-cancelled') + '">' + (store.settings.reminderEnabled ? '總開關：開啟' : '總開關：已關閉') + '</span></div>' +
      '<div class="line-chat-box">' +
        '<div class="line-chat-meta">明日（' + D.formatDateTW(tomorrow) + '）符合待諮詢／已確認對象：共 ' + remindTargets.length + ' 筆</div>' +
        '<div class="flex-bubble">' +
          '<div class="flex-hero">' +
            '<div class="flex-kicker">⏰ 明日諮詢提醒｜店小二數位 @053kpdzw</div>' +
            '<div class="flex-title">' + (remindTargets[0] ? escapeHtml(remindTargets[0].storeName) + ' 您好！' : '明日尚無待提醒名單') + '</div>' +
          '</div>' +
          '<div class="flex-body">' +
            (remindTargets[0]
              ? '<div class="flex-row"><span class="flex-label">預約項目</span><span class="flex-val">' + escapeHtml(D.getServiceById(remindTargets[0].serviceId).name) + '</span></div>' +
                '<div class="flex-row"><span class="flex-label">諮詢時間</span><span class="flex-val">' + D.formatDateTW(remindTargets[0].date) + ' ' + escapeHtml(remindTargets[0].startTime) + '</span></div>' +
                '<div class="flex-note-box">' + escapeHtml(store.settings.contactMethodText) + '</div>'
              : '<div style="color:#64748b;">僅針對「待諮詢／已確認」狀態發送，確保不浪費 LINE 推播則數。</div>') +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  /* ========================================================================
     抽屜（10 秒手動補單 / 顧客改期）
     ======================================================================== */
  function openManualDrawer() {
    ui.drawer = {
      type: 'manual',
      serviceId: (activeServices()[0] || { id: 'svc_healthcheck' }).id,
      date: D.addDaysISO(D.getTodayISO(), 1),
      startTime: null,
      customerName: '',
      phone: '',
      storeName: '',
      industry: '美甲美睫',
      painPoints: ['想要 24 小時自動預約'],
      note: '',
      error: ''
    };
    renderDrawer();
  }

  function openRescheduleDrawer(bookingId) {
    var b = store.bookings.find(function (x) { return x.id === bookingId; });
    if (!b) return;
    ui.drawer = {
      type: 'reschedule',
      bookingId: b.id,
      serviceId: b.serviceId,
      date: b.date,
      startTime: null,
      error: ''
    };
    renderDrawer();
  }

  function closeDrawer() {
    ui.drawer = null;
    var bd = document.getElementById('drawer-backdrop');
    if (bd) bd.hidden = true;
  }

  function renderDrawer() {
    var bd = document.getElementById('drawer-backdrop');
    var title = document.getElementById('drawer-title');
    var body = document.getElementById('drawer-body');
    if (!bd || !body || !ui.drawer) return;
    bd.hidden = false;

    if (ui.drawer.type === 'service') {
      renderServiceDrawer(title, body);
      return;
    }

    var dr = ui.drawer;
    var today = D.getTodayISO();
    var dateOpts = '';
    for (var i = 0; i < 16; i++) {
      var iso = D.addDaysISO(today, i);
      var blk = D.findActiveBlackout(iso, store.blackouts);
      dateOpts += '<option value="' + iso + '"' + (dr.date === iso ? ' selected' : '') + '>' + D.formatDateTW(iso) + (blk ? '（休假不開放）' : '') + '</option>';
    }

    var slotCheck = D.computeSlots({
      date: dr.date,
      serviceId: dr.serviceId,
      bookings: store.bookings,
      blackouts: store.blackouts,
      settings: store.settings,
      excludeBookingId: dr.bookingId || null,
      bypassLeadTime: dr.type === 'manual'
    });

    var slotsHtml = slotCheck.blackout
      ? '<div class="blackout-notice">該日為休假區間（' + escapeHtml(slotCheck.blackout.title) + '），請改選其他日期。</div>'
      : '<div class="slot-grid">' + slotCheck.slots.map(function (s) {
          return '<button type="button" class="slot-btn ' + (dr.startTime === s.time && s.available ? 'is-selected' : '') + '" data-drawer-time="' + s.time + '"' + (s.available ? '' : ' disabled') + '><span class="slot-time">' + s.time + '</span><span class="slot-sub">' + (s.available ? '可選' : '鎖定') + '</span></button>';
        }).join('') + '</div>';

    if (dr.type === 'reschedule') {
      title.textContent = '修改預約時段';
      body.innerHTML =
        '<form id="drawer-form">' +
          '<div class="form-group"><label class="form-label" for="dr-date">新預約日期</label><select id="dr-date" class="form-select">' + dateOpts + '</select></div>' +
          '<div class="form-group"><label class="form-label">選擇新時段</label>' + slotsHtml + '</div>' +
          (dr.error ? '<div class="form-error" style="margin-bottom:8px;">' + escapeHtml(dr.error) + '</div>' : '') +
          '<button type="submit" class="btn btn-primary btn-full"' + (dr.startTime && !slotCheck.blackout ? '' : ' disabled') + '>確認改期</button>' +
        '</form>';
      return;
    }

    title.textContent = '10 秒手動補單（私訊／電話客）';
    var svcOpts = activeServices().map(function (s) {
      return '<option value="' + s.id + '"' + (dr.serviceId === s.id ? ' selected' : '') + '>' + escapeHtml(s.name) + '</option>';
    }).join('');
    var indOpts = D.INDUSTRIES.map(function (ind) {
      return '<option value="' + escapeHtml(ind) + '"' + (dr.industry === ind ? ' selected' : '') + '>' + escapeHtml(ind) + '</option>';
    }).join('');

    body.innerHTML =
      '<div style="display:flex;justify-content:flex-end;margin-bottom:8px;"><button type="button" class="btn btn-gold btn-sm" id="btn-drawer-autofill">一鍵填入示範客戶</button></div>' +
      '<form id="drawer-form">' +
        '<div class="form-group"><label class="form-label" for="dr-service">諮詢項目</label><select id="dr-service" class="form-select">' + svcOpts + '</select></div>' +
        '<div class="form-group"><label class="form-label" for="dr-date">預約日期</label><select id="dr-date" class="form-select">' + dateOpts + '</select></div>' +
        '<div class="form-group"><label class="form-label">選擇時段</label>' + slotsHtml + '</div>' +
        '<div class="form-group"><label class="form-label" for="dr-name">顧客稱呼</label><input id="dr-name" class="form-input" value="' + escapeHtml(dr.customerName) + '" required /></div>' +
        '<div class="form-group"><label class="form-label" for="dr-phone">聯絡電話</label><input id="dr-phone" class="form-input" value="' + escapeHtml(dr.phone) + '" required /></div>' +
        '<div class="form-group"><label class="form-label" for="dr-store">店名／品牌名</label><input id="dr-store" class="form-input" value="' + escapeHtml(dr.storeName) + '" required /></div>' +
        '<div class="form-group"><label class="form-label" for="dr-industry">產業別</label><select id="dr-industry" class="form-select">' + indOpts + '</select></div>' +
        (dr.error ? '<div class="form-error" style="margin-bottom:8px;">' + escapeHtml(dr.error) + '</div>' : '') +
        '<button type="submit" class="btn btn-primary btn-full"' + (dr.startTime && !slotCheck.blackout ? '' : ' disabled') + '>建立預約並鎖定時段</button>' +
      '</form>';
  }

  function openServiceDrawer(serviceId) {
    var svc = serviceId ? listedServices().find(function (s) { return s.id === serviceId; }) : null;
    ui.drawer = {
      type: 'service',
      serviceId: svc ? svc.id : null,
      name: svc ? svc.name : '',
      duration: svc ? Number(svc.duration) : 30,
      priceLabel: svc ? (svc.priceLabel || '') : '',
      badge: svc ? (svc.badge || '') : '',
      desc: svc ? (svc.desc || '') : '',
      icon: svc ? (svc.icon || 'calendar') : 'chat',
      error: ''
    };
    renderDrawer();
  }

  function renderServiceDrawer(title, body) {
    var dr = ui.drawer;
    title.textContent = dr.serviceId ? '編輯服務項目' : '新增服務項目';
    var durOpts = DURATION_OPTIONS.slice();
    if (durOpts.indexOf(Number(dr.duration)) === -1) durOpts.push(Number(dr.duration));
    durOpts.sort(function (a, b) { return a - b; });
    var durHtml = durOpts.map(function (m) {
      return '<option value="' + m + '"' + (Number(dr.duration) === m ? ' selected' : '') + '>' + m + ' 分鐘</option>';
    }).join('');
    var iconHtml = D.SERVICE_ICON_KEYS.map(function (k) {
      return '<button type="button" class="icon-pick ' + (dr.icon === k ? 'is-selected' : '') + '" data-pick-icon="' + k + '" aria-label="選擇圖示：' + SERVICE_ICON_LABELS[k] + '" title="' + SERVICE_ICON_LABELS[k] + '">' + SERVICE_ICONS[k] + '<span>' + SERVICE_ICON_LABELS[k] + '</span></button>';
    }).join('');
    body.innerHTML =
      '<form id="service-form" novalidate>' +
        '<div class="form-group"><label class="form-label" for="svc-name">服務名稱<span class="req">*</span></label><input id="svc-name" class="form-input" type="text" maxlength="40" placeholder="例如：LINE 官方帳號健檢" value="' + escapeHtml(dr.name) + '" /></div>' +
        '<div class="form-group"><label class="form-label" for="svc-duration">時長（分鐘）<span class="req">*</span></label><select id="svc-duration" class="form-select">' + durHtml + '</select></div>' +
        '<div class="form-group"><label class="form-label" for="svc-price">費用與時長顯示文字</label><input id="svc-price" class="form-input" type="text" maxlength="30" placeholder="例如：免費諮詢・20 分鐘" value="' + escapeHtml(dr.priceLabel) + '" /></div>' +
        '<div class="form-group"><label class="form-label" for="svc-badge">亮點標籤</label><input id="svc-badge" class="form-input" type="text" maxlength="20" placeholder="例如：方案價 NT$2,500" value="' + escapeHtml(dr.badge) + '" /></div>' +
        '<div class="form-group"><label class="form-label" for="svc-desc">簡短說明</label><textarea id="svc-desc" class="form-textarea" rows="2" maxlength="120" placeholder="一句話說明這項諮詢會幫老闆做什麼">' + escapeHtml(dr.desc) + '</textarea></div>' +
        '<div class="form-group"><label class="form-label">圖示選擇</label><div class="icon-pick-grid">' + iconHtml + '</div></div>' +
        (dr.error ? '<div class="form-error" id="service-form-error" style="margin-bottom:8px;">' + escapeHtml(dr.error) + '</div>' : '') +
        '<div class="btn-row">' +
          '<button type="button" class="btn btn-outline" id="btn-cancel-service">取消</button>' +
          '<button type="submit" class="btn btn-primary" style="flex:1" id="btn-save-service">' + (dr.serviceId ? '儲存修改' : '新增並上架') + '</button>' +
        '</div>' +
      '</form>';
  }

  function openConfirm(opts) {
    ui.confirmAction = opts;
    document.getElementById('confirm-title').textContent = opts.title;
    document.getElementById('confirm-desc').textContent = opts.desc;
    document.getElementById('confirm-ok').textContent = opts.okLabel || '確定';
    document.getElementById('confirm-backdrop').hidden = false;
  }

  function closeConfirm() {
    ui.confirmAction = null;
    document.getElementById('confirm-backdrop').hidden = true;
  }

  function triggerDownload(filename, content, mimeType) {
    var blob = new Blob([content], { type: mimeType });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function exportCsvNow() {
    var apiUrl = Api.exportCsvUrl();
    if (apiUrl) {
      window.location.href = apiUrl;
      showToast('已匯出顧客名單試算表（共 ' + store.bookings.length + ' 筆）');
      return;
    }
    var csv = D.buildCustomersCsv(store.bookings);
    var stamp = D.getTodayISO().replace(/-/g, '');
    triggerDownload('店小二數位_諮詢名單_' + stamp + '.csv', csv, 'text/csv;charset=utf-8');
    showToast('已匯出顧客名單試算表（共 ' + store.bookings.length + ' 筆）');
  }

  /* ========================================================================
     全域事件委派
     ======================================================================== */
  function bindEvents() {
    document.querySelectorAll('.switch-btn[data-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ui.activeView = btn.dataset.view;
        document.querySelectorAll('.switch-btn[data-view]').forEach(function (b) {
          var on = b.dataset.view === ui.activeView;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        document.getElementById('view-customer').classList.toggle('is-active', ui.activeView === 'customer');
        document.getElementById('view-owner').classList.toggle('is-active', ui.activeView === 'owner');
        renderAll();
      });
    });

    document.querySelectorAll('[data-set-theme]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyBrandTheme(btn.getAttribute('data-set-theme'));
        showToast('已切換預覽色系：' + btn.textContent.trim());
      });
    });

    document.getElementById('btn-reset-demo').addEventListener('click', function () {
      openConfirm({
        title: '重設示範資料',
        desc: '將還原所有預約、12/30–01/04 赴日休假鎖定與提醒開關為初始狀態，確定要重設嗎？',
        okLabel: '確定重設',
        onConfirm: function () {
          Api.resetDemo().then(function () {
            ui.myBookingIds = ['DX-20261221-001'];
            saveMyBookingIds();
            ui.wizard = createEmptyWizard();
            ui.hoursDraft = null;
            ui.settingsSubTab = 'services';
            ui.timelineFilter = D.getTodayISO();
            return refreshData();
          }).then(function () {
            showToast('已還原初始示範資料');
          });
        }
      });
    });

    document.querySelectorAll('#customer-bottom-nav .nav-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ui.customerTab = btn.dataset.custTab;
        renderCustomerView();
      });
    });

    document.querySelectorAll('#owner-bottom-nav .nav-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ui.ownerTab = btn.dataset.ownerTab;
        renderOwnerView();
      });
    });

    document.getElementById('btn-close-drawer').addEventListener('click', closeDrawer);
    document.getElementById('confirm-cancel').addEventListener('click', closeConfirm);
    document.getElementById('confirm-ok').addEventListener('click', function () {
      var act = ui.confirmAction;
      closeConfirm();
      if (act && typeof act.onConfirm === 'function') act.onConfirm();
    });

    // 顧客端內容區事件
    document.getElementById('customer-content').addEventListener('click', function (e) {
      var t = e.target;
      var pickSvc = t.closest('[data-pick-service]');
      if (pickSvc) {
        ui.wizard.serviceId = pickSvc.dataset.pickService;
        ui.wizard.startTime = null;
        renderCustomerView();
        return;
      }
      var gotoStep = t.closest('[data-goto-step]');
      if (gotoStep) {
        ui.wizard.step = Number(gotoStep.dataset.gotoStep);
        renderCustomerView();
        return;
      }
      var pickDate = t.closest('[data-pick-date]');
      if (pickDate) {
        ui.wizard.date = pickDate.dataset.pickDate;
        ui.wizard.startTime = null;
        renderCustomerView();
        return;
      }
      var pickTime = t.closest('[data-pick-time]');
      if (pickTime && !pickTime.disabled) {
        ui.wizard.startTime = pickTime.dataset.pickTime;
        renderCustomerView();
        return;
      }
      var painBtn = t.closest('[data-toggle-pain]');
      if (painBtn) {
        var val = painBtn.dataset.togglePain;
        var idx = ui.wizard.painPoints.indexOf(val);
        if (idx === -1) ui.wizard.painPoints.push(val);
        else ui.wizard.painPoints.splice(idx, 1);
        renderCustomerView();
        return;
      }
      if (t.closest('#btn-autofill-customer')) {
        var s = DEMO_SAMPLES[ui.sampleIdx % DEMO_SAMPLES.length];
        ui.sampleIdx += 1;
        ui.wizard.customerName = s.customerName;
        ui.wizard.phone = s.phone;
        ui.wizard.storeName = s.storeName;
        ui.wizard.industry = s.industry;
        ui.wizard.painPoints = s.painPoints.slice();
        ui.wizard.note = s.note;
        ui.wizard.errors = {};
        renderCustomerView();
        showToast('已填入示範資料');
        return;
      }
      var icsBtn = t.closest('[data-download-ics]');
      if (icsBtn) {
        var bk = store.bookings.find(function (x) { return x.id === icsBtn.dataset.downloadIcs; });
        if (bk) {
          triggerDownload('店小二數位諮詢_' + bk.id + '.ics', D.buildIcsContent(bk), 'text/calendar;charset=utf-8');
          showToast('已加入行事曆：請開啟下載的行事曆檔案即可加入');
        }
        return;
      }
      if (t.closest('#btn-go-my-bookings')) {
        ui.wizard.confirmedBookingId = null;
        ui.customerTab = 'my';
        renderCustomerView();
        return;
      }
      if (t.closest('#btn-book-another')) {
        ui.wizard = createEmptyWizard();
        renderCustomerView();
        return;
      }
      var reschBtn = t.closest('[data-open-reschedule]');
      if (reschBtn) {
        openRescheduleDrawer(reschBtn.dataset.openReschedule);
        return;
      }
      var cancelBtn = t.closest('[data-cancel-booking]');
      if (cancelBtn) {
        var bid = cancelBtn.dataset.cancelBooking;
        openConfirm({
          title: '確定要取消預約嗎？',
          desc: '取消後將立即釋放該諮詢時段，老闆後台也會同步更新為「已取消」。',
          okLabel: '確認取消',
          onConfirm: function () {
            Api.updateBooking(bid, { status: 'cancelled' })
              .then(refreshData)
              .then(function () { showToast('已取消預約並即時釋放時段'); })
              .catch(function (err) { showToast(err.message, 'error'); });
          }
        });
      }
    });

    document.getElementById('customer-content').addEventListener('input', function (e) {
      var id = e.target.id;
      if (id === 'f-name') ui.wizard.customerName = e.target.value;
      else if (id === 'f-phone') ui.wizard.phone = e.target.value;
      else if (id === 'f-store') ui.wizard.storeName = e.target.value;
      else if (id === 'f-industry') ui.wizard.industry = e.target.value;
      else if (id === 'f-note') ui.wizard.note = e.target.value;
    });

    document.getElementById('customer-content').addEventListener('submit', function (e) {
      if (e.target.id !== 'customer-booking-form') return;
      e.preventDefault();
      var errs = {};
      if (!ui.wizard.customerName.trim()) errs.customerName = '請填寫您的稱呼';
      if (!ui.wizard.phone.trim() || ui.wizard.phone.replace(/D/g, '').length < 8) errs.phone = '請填寫正確的聯絡電話';
      if (!ui.wizard.storeName.trim()) errs.storeName = '請填寫店名或品牌名';
      if (Object.keys(errs).length) {
        ui.wizard.errors = errs;
        renderCustomerView();
        return;
      }
      var prof = Liff.getProfile();
      Api.createBooking({
        serviceId: ui.wizard.serviceId,
        date: ui.wizard.date,
        startTime: ui.wizard.startTime,
        customerName: ui.wizard.customerName.trim(),
        phone: ui.wizard.phone.trim(),
        storeName: ui.wizard.storeName.trim(),
        industry: ui.wizard.industry,
        painPoints: ui.wizard.painPoints.slice(),
        note: ui.wizard.note.trim(),
        lineDisplayName: (prof && prof.displayName) || ui.wizard.customerName.trim(),
        source: 'liff'
      }).then(function (res) {
        var b = res.booking;
        if (ui.myBookingIds.indexOf(b.id) === -1) {
          ui.myBookingIds.unshift(b.id);
          saveMyBookingIds();
        }
        ui.wizard.confirmedBookingId = b.id;
        Liff.sendBookingSummary('【店小二數位預約成立】' + b.date + ' ' + b.startTime + '｜' + b.storeName);
        return refreshData();
      }).then(function () {
        showToast('預約成功！已同步送出 LINE 卡片通知與 CEO 新單通知');
      }).catch(function (err) {
        showToast(err.message || '預約失敗', 'error');
      });
    });

    // 老闆端內容區事件
    document.getElementById('owner-content').addEventListener('click', function (e) {
      var t = e.target;
      var subTab = t.closest('[data-settings-subtab]');
      if (subTab) {
        ui.settingsSubTab = subTab.dataset.settingsSubtab;
        renderOwnerView();
        return;
      }
      if (t.closest('#btn-add-service')) {
        openServiceDrawer(null);
        return;
      }
      var editSvc = t.closest('[data-edit-service]');
      if (editSvc) {
        openServiceDrawer(editSvc.dataset.editService);
        return;
      }
      var toggleSvc = t.closest('[data-toggle-service]');
      if (toggleSvc) {
        var sid = toggleSvc.dataset.toggleService;
        var curSvc = listedServices().find(function (x) { return x.id === sid; });
        if (!curSvc) return;
        var turnOn = curSvc.active === false;
        if (!turnOn && activeServices().length <= 1) {
          showToast('至少需保留 1 項上架中的服務項目，無法下架最後一項', 'error');
          return;
        }
        Api.updateService(sid, { active: turnOn })
          .then(refreshData)
          .then(function () { showToast(turnOn ? '已上架「' + curSvc.name + '」，顧客端步驟 1 立即顯示' : '已下架「' + curSvc.name + '」，顧客端步驟 1 已隱藏'); })
          .catch(function (err) { showToast(err.message, 'error'); });
        return;
      }
      var delSvc = t.closest('[data-delete-service]');
      if (delSvc) {
        var did = delSvc.dataset.deleteService;
        var delTarget = listedServices().find(function (x) { return x.id === did; });
        if (!delTarget) return;
        if (delTarget.active !== false && activeServices().length <= 1) {
          showToast('至少需保留 1 項上架中的服務項目，無法刪除最後一項', 'error');
          return;
        }
        openConfirm({
          title: '確定要刪除服務項目嗎？',
          desc: '將刪除「' + delTarget.name + '」。顧客端步驟 1 會立即移除；已成立的歷史預約仍會保留原項目名稱。',
          okLabel: '確認刪除',
          onConfirm: function () {
            Api.deleteService(did)
              .then(refreshData)
              .then(function () { showToast('已刪除服務項目：' + delTarget.name); })
              .catch(function (err) { showToast(err.message, 'error'); });
          }
        });
        return;
      }
      var choiceBtn = t.closest('[data-choice-field]');
      if (choiceBtn) {
        var draft = currentHoursDraft();
        draft[choiceBtn.dataset.choiceField] = Number(choiceBtn.dataset.choiceValue);
        draft.error = '';
        renderOwnerView();
        return;
      }
      var tf = t.closest('[data-timeline-filter]');
      if (tf) {
        ui.timelineFilter = tf.dataset.timelineFilter;
        renderOwnerView();
        return;
      }
      var stBtn = t.closest('[data-set-status]');
      if (stBtn) {
        Api.updateBooking(stBtn.dataset.setStatus, { status: stBtn.dataset.status })
          .then(refreshData)
          .then(function () { showToast('已更新跟單狀態：' + D.STATUS_META[stBtn.dataset.status].label); })
          .catch(function (err) { showToast(err.message, 'error'); });
        return;
      }
      if (t.closest('#btn-open-manual')) {
        openManualDrawer();
        return;
      }
      var blkToggle = t.closest('[data-toggle-blackout]');
      if (blkToggle) {
        var id = blkToggle.dataset.toggleBlackout;
        var cur = store.blackouts.find(function (b) { return b.id === id; });
        if (!cur) return;
        Api.updateBlackout(id, { enabled: !cur.enabled })
          .then(refreshData)
          .then(function () { showToast(!cur.enabled ? '已鎖定休假區間，顧客端同步生效' : '已解除休假鎖定，顧客端開放預約'); });
        return;
      }
      var blkDel = t.closest('[data-delete-blackout]');
      if (blkDel) {
        Api.deleteBlackout(blkDel.dataset.deleteBlackout)
          .then(refreshData)
          .then(function () { showToast('已刪除該休假區間'); });
        return;
      }
      if (t.closest('#btn-toggle-reminder')) {
        var next = !store.settings.reminderEnabled;
        Api.updateSettings({ reminderEnabled: next })
          .then(refreshData)
          .then(function () { showToast(next ? '已開啟前一天 18:00 自動提醒' : '已暫停前一天 18:00 自動提醒'); });
        return;
      }
      var crmF = t.closest('[data-crm-filter]');
      if (crmF) {
        ui.crmFilter = crmF.dataset.crmFilter;
        renderOwnerView();
        return;
      }
      if (t.closest('#btn-export-csv')) {
        exportCsvNow();
        return;
      }
      if (t.closest('#btn-sim-ceo-push')) {
        showToast('已模擬發送 CEO 3 秒內即時新單 LINE 卡片通知！');
      }
    });

    document.getElementById('owner-content').addEventListener('change', function (e) {
      if (!ui.hoursDraft && (e.target.id === 'hrs-open' || e.target.id === 'hrs-close')) currentHoursDraft();
      if (e.target.id === 'hrs-open') { ui.hoursDraft.openTime = e.target.value; ui.hoursDraft.error = ''; }
      else if (e.target.id === 'hrs-close') { ui.hoursDraft.closeTime = e.target.value; ui.hoursDraft.error = ''; }
    });

    document.getElementById('owner-content').addEventListener('input', function (e) {
      if (e.target.id === 'owner-crm-search') {
        ui.crmSearch = e.target.value;
        renderOwnerView();
      }
    });

    document.getElementById('owner-content').addEventListener('submit', function (e) {
      if (e.target.id === 'form-hours') {
        e.preventDefault();
        var hd = currentHoursDraft();
        var openEl = document.getElementById('hrs-open');
        var closeEl = document.getElementById('hrs-close');
        if (openEl) hd.openTime = openEl.value;
        if (closeEl) hd.closeTime = closeEl.value;
        var chk = D.validateSettingsPatch(hd, store.settings);
        if (chk.error) {
          hd.error = chk.error;
          renderOwnerView();
          showToast(chk.error, 'error');
          return;
        }
        Api.updateSettings({
          openTime: hd.openTime,
          closeTime: hd.closeTime,
          slotStepMinutes: Number(hd.slotStepMinutes),
          bufferMinutes: Number(hd.bufferMinutes),
          minLeadHours: Number(hd.minLeadHours)
        }).then(function () {
          ui.hoursDraft = null;
          ui.wizard.startTime = null;
          return refreshData();
        }).then(function () {
          showToast('已儲存營業設定，顧客端步驟 2 已同步更新');
        }).catch(function (err) {
          hd.error = err.message;
          renderOwnerView();
          showToast(err.message, 'error');
        });
        return;
      }
      if (e.target.id !== 'form-add-blackout') return;
      e.preventDefault();
      var title = document.getElementById('blk-title').value.trim();
      var startDate = document.getElementById('blk-start').value;
      var endDate = document.getElementById('blk-end').value;
      if (!title || !startDate || !endDate || endDate < startDate) {
        showToast('請填寫正確的休假名稱與起訖日期', 'error');
        return;
      }
      Api.createBlackout({ title: title, startDate: startDate, endDate: endDate, enabled: true })
        .then(refreshData)
        .then(function () { showToast('已新增並鎖定休假區間：' + title); });
    });

    // 抽屜事件
    document.getElementById('drawer-body').addEventListener('click', function (e) {
      if (!ui.drawer) return;
      if (ui.drawer.type === 'service') {
        var iconBtn = e.target.closest('[data-pick-icon]');
        if (iconBtn) {
          ui.drawer.icon = iconBtn.dataset.pickIcon;
          renderDrawer();
        } else if (e.target.closest('#btn-cancel-service')) {
          closeDrawer();
        }
        return;
      }
      var slotBtn = e.target.closest('[data-drawer-time]');
      if (slotBtn && !slotBtn.disabled) {
        ui.drawer.startTime = slotBtn.dataset.drawerTime;
        ui.drawer.error = '';
        renderDrawer();
        return;
      }
      if (e.target.closest('#btn-drawer-autofill')) {
        ui.drawer.customerName = '林老闆';
        ui.drawer.phone = '0988-776-543';
        ui.drawer.storeName = '星光美睫沙龍';
        ui.drawer.industry = '美甲美睫';
        renderDrawer();
      }
    });

    document.getElementById('drawer-body').addEventListener('change', function (e) {
      if (!ui.drawer) return;
      if (ui.drawer.type === 'service') {
        if (e.target.id === 'svc-duration') ui.drawer.duration = Number(e.target.value);
        return;
      }
      if (e.target.id === 'dr-service') { ui.drawer.serviceId = e.target.value; ui.drawer.startTime = null; renderDrawer(); }
      else if (e.target.id === 'dr-date') { ui.drawer.date = e.target.value; ui.drawer.startTime = null; renderDrawer(); }
      else if (e.target.id === 'dr-industry') { ui.drawer.industry = e.target.value; }
    });

    document.getElementById('drawer-body').addEventListener('input', function (e) {
      if (!ui.drawer) return;
      if (ui.drawer.type === 'service') {
        if (e.target.id === 'svc-name') ui.drawer.name = e.target.value;
        else if (e.target.id === 'svc-price') ui.drawer.priceLabel = e.target.value;
        else if (e.target.id === 'svc-badge') ui.drawer.badge = e.target.value;
        else if (e.target.id === 'svc-desc') ui.drawer.desc = e.target.value;
        return;
      }
      if (e.target.id === 'dr-name') ui.drawer.customerName = e.target.value;
      else if (e.target.id === 'dr-phone') ui.drawer.phone = e.target.value;
      else if (e.target.id === 'dr-store') ui.drawer.storeName = e.target.value;
    });

    document.getElementById('drawer-body').addEventListener('submit', function (e) {
      if (e.target.id === 'service-form' && ui.drawer && ui.drawer.type === 'service') {
        e.preventDefault();
        var sd = ui.drawer;
        var payload = {
          name: String(sd.name || '').trim(),
          duration: Number(sd.duration),
          priceLabel: String(sd.priceLabel || '').trim() || ('免費諮詢・' + Number(sd.duration) + ' 分鐘'),
          badge: String(sd.badge || '').trim(),
          desc: String(sd.desc || '').trim(),
          icon: sd.icon
        };
        var sv = D.validateServiceInput(payload, false);
        if (sv.error) {
          sd.error = sv.error;
          renderDrawer();
          return;
        }
        var isEdit = !!sd.serviceId;
        var op = isEdit ? Api.updateService(sd.serviceId, payload) : Api.createService(payload);
        op.then(function () {
          closeDrawer();
          return refreshData();
        }).then(function () {
          showToast(isEdit ? '已更新服務項目，顧客端步驟 1 已同步' : '已新增並上架「' + payload.name + '」，顧客端步驟 1 立即顯示');
        }).catch(function (err) {
          sd.error = err.message;
          renderDrawer();
        });
        return;
      }
      if (e.target.id !== 'drawer-form' || !ui.drawer) return;
      e.preventDefault();
      var dr = ui.drawer;
      if (dr.type === 'reschedule') {
        Api.updateBooking(dr.bookingId, { date: dr.date, startTime: dr.startTime, status: 'rescheduled' })
          .then(function () { closeDrawer(); return refreshData(); })
          .then(function () { showToast('改期完成！已同步更新雙端與防撞單鎖定'); })
          .catch(function (err) { dr.error = err.message; renderDrawer(); });
      } else {
        Api.createBooking({
          serviceId: dr.serviceId,
          date: dr.date,
          startTime: dr.startTime,
          customerName: dr.customerName.trim(),
          phone: dr.phone.trim(),
          storeName: dr.storeName.trim(),
          industry: dr.industry,
          painPoints: dr.painPoints,
          source: 'manual',
          bypassLeadTimeForOwner: true
        }).then(function () {
          ui.timelineFilter = dr.date;
          closeDrawer();
          return refreshData();
        }).then(function () {
          showToast('手動補單成功，顧客端已同步鎖定時段');
        }).catch(function (err) {
          dr.error = err.message;
          renderDrawer();
        });
      }
    });
  }

  function boot() {
    applyBrandTheme(initialTheme);
    applyCustomStoreBrand();
    updatePhoneClock();
    setInterval(updatePhoneClock, 30000);
    bindEvents();
    Liff.init().then(refreshData).catch(function () {
      showToast('系統初始化時發生異常，已切換至示範模式', 'error');
      refreshData();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
