'use strict';

(function () {
  var SERVICES = [
    {
      id: 'svc_healthcheck',
      name: '15 分鐘免費 LINE 門面健檢',
      duration: 15,
      priceLabel: '免費・15 分鐘',
      badge: '🔥 最多老闆選',
      icon: 'stethoscope',
      desc: '現有官方帳號快速診斷，提供圖文選單與自動回覆升級建議'
    },
    {
      id: 'svc_standard',
      name: 'LINE 門面標準包建置諮詢',
      duration: 20,
      priceLabel: '免費諮詢・20 分鐘',
      badge: '方案價 NT$2,500',
      icon: 'layers',
      desc: '品牌圖文選單＋純文字分層價目＋關鍵字自動回覆一次到位'
    },
    {
      id: 'svc_custom',
      name: 'LINE 門面客製包需求訪談',
      duration: 30,
      priceLabel: '免費諮詢・30 分鐘',
      badge: '方案價 NT$3,500',
      icon: 'sparkles',
      desc: '含專屬視覺價目圖卡＋客製版面與進階流程設計'
    },
    {
      id: 'svc_demo_tour',
      name: '「店小二預約通」實機導覽與體驗',
      duration: 20,
      priceLabel: '免費導覽・20 分鐘',
      badge: '24H 自動接單',
      icon: 'calendar',
      desc: '現場演示顧客 LINE 預約與老闆 3 秒後台，搶先了解早鳥方案'
    }
  ];

  var INDUSTRIES = ['美甲美睫', '美髮沙龍', '寵物美容', '餐飲烘焙', '其他服務業'];

  var PAIN_POINT_OPTIONS = [
    '客人一直一問一答好累',
    '想讓 LINE 門面變高級',
    '想要 24 小時自動預約',
    '常被放鳥想有提醒'
  ];

  var STATUS_META = {
    pending: { key: 'pending', label: '待諮詢', cls: 'st-pending' },
    confirmed: { key: 'confirmed', label: '已確認', cls: 'st-confirmed' },
    completed: { key: 'completed', label: '已完成', cls: 'st-completed' },
    closed_won: { key: 'closed_won', label: '★ 已成交', cls: 'st-closed_won' },
    rescheduled: { key: 'rescheduled', label: '改期', cls: 'st-rescheduled' },
    no_show: { key: 'no_show', label: '未出席', cls: 'st-no_show' },
    cancelled: { key: 'cancelled', label: '已取消', cls: 'st-cancelled' }
  };

  var STATUS_ORDER = ['pending', 'confirmed', 'completed', 'closed_won', 'rescheduled', 'no_show', 'cancelled'];

  var DEFAULT_SETTINGS = {
    openHour: '10:00',
    closeHour: '21:00',
    slotIntervalMinutes: 30,
    bufferMinutes: 15,
    minLeadHours: 2,
    reminderEnabled: true,
    reminderTime: '18:00',
    contactMethodText: '預約時間到時，將由專人直接透過店小二官方 LINE（@053kpdzw）訊息或語音與您聯繫'
  };

  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  function getTodayISO(nowDate) {
    var d = nowDate ? new Date(nowDate) : new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function addDaysISO(iso, delta) {
    var parts = iso.split('-').map(Number);
    var d = new Date(parts[0], parts[1] - 1, parts[2] + delta);
    return getTodayISO(d);
  }

  function formatDateTW(iso) {
    if (!iso || iso === 'all') return '全部排程';
    var parts = iso.split('-').map(Number);
    var d = new Date(parts[0], parts[1] - 1, parts[2]);
    var weeks = ['日', '一', '二', '三', '四', '五', '六'];
    return pad2(parts[1]) + '/' + pad2(parts[2]) + '（' + weeks[d.getDay()] + '）';
  }

  function getWeekdayTW(iso) {
    var parts = iso.split('-').map(Number);
    var d = new Date(parts[0], parts[1] - 1, parts[2]);
    return '週' + ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
  }

  function timeToMinutes(hhmm) {
    var p = String(hhmm || '00:00').split(':').map(Number);
    return (p[0] || 0) * 60 + (p[1] || 0);
  }

  function minutesToTime(total) {
    return pad2(Math.floor(total / 60)) + ':' + pad2(total % 60);
  }

  function getServiceById(id) {
    for (var i = 0; i < SERVICES.length; i++) {
      if (SERVICES[i].id === id) return SERVICES[i];
    }
    return SERVICES[0];
  }

  function findActiveBlackout(dateISO, blackouts) {
    var list = blackouts || [];
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (!b.enabled) continue;
      if (dateISO >= b.startDate && dateISO <= b.endDate) return b;
    }
    return null;
  }

  function intervalsOverlap(s1, e1, s2, e2) {
    return s1 < e2 && s2 < e1;
  }

  function computeSlots(options) {
    var date = options.date;
    var service = getServiceById(options.serviceId);
    var bookings = options.bookings || [];
    var blackouts = options.blackouts || [];
    var settings = Object.assign({}, DEFAULT_SETTINGS, options.settings || {});
    var excludeBookingId = options.excludeBookingId || null;
    var bypassLeadTime = !!options.bypassLeadTime;
    var now = options.now ? new Date(options.now) : new Date();

    var blackout = findActiveBlackout(date, blackouts);
    if (blackout) {
      return { date: date, blackout: blackout, slots: [] };
    }

    var openMin = timeToMinutes(settings.openHour);
    var closeMin = timeToMinutes(settings.closeHour);
    var interval = Number(settings.slotIntervalMinutes) || 30;
    var buffer = Number(settings.bufferMinutes) || 15;
    var leadMin = (Number(settings.minLeadHours) || 2) * 60;

    var todayISO = getTodayISO(now);
    var nowMin = now.getHours() * 60 + now.getMinutes();

    var activeDayBookings = bookings.filter(function (b) {
      return b.date === date && b.status !== 'cancelled' && b.id !== excludeBookingId;
    });

    var slots = [];
    for (var t = openMin; t + service.duration <= closeMin; t += interval) {
      var timeStr = minutesToTime(t);
      var available = true;
      var reason = '';

      if (date < todayISO) {
        available = false;
        reason = '已過期';
      } else if (!bypassLeadTime && date === todayISO && t < nowMin + leadMin) {
        available = false;
        reason = '已過提前預約門檻';
      } else {
        var candStart = t;
        var candEnd = t + service.duration + buffer;
        for (var j = 0; j < activeDayBookings.length; j++) {
          var bk = activeDayBookings[j];
          var bkStart = timeToMinutes(bk.startTime);
          var bkDur = Number(bk.duration) || getServiceById(bk.serviceId).duration;
          var bkEnd = bkStart + bkDur + buffer;
          if (intervalsOverlap(candStart, candEnd, bkStart, bkEnd)) {
            available = false;
            reason = '已約滿／緩衝鎖定';
            break;
          }
        }
      }

      slots.push({
        time: timeStr,
        endTime: minutesToTime(t + service.duration),
        available: available,
        reason: reason
      });
    }

    return { date: date, blackout: null, slots: slots };
  }

  function createInitialSeedData(nowDate) {
    var today = getTodayISO(nowDate);
    var tomorrow = addDaysISO(today, 1);
    var dayAfter = addDaysISO(today, 2);
    var yesterday = addDaysISO(today, -1);

    var blackouts = [
      {
        id: 'blk_japan_trip',
        title: '赴日休假',
        startDate: '2026-12-30',
        endDate: '2027-01-04',
        enabled: true
      }
    ];

    var bookings = [
      {
        id: 'DX-20261221-001',
        date: today,
        startTime: '14:00',
        duration: 15,
        serviceId: 'svc_healthcheck',
        customerName: '林佳穎',
        storeName: '晴甲日美甲工作室',
        industry: '美甲美睫',
        phone: '0912-345-678',
        lineDisplayName: 'Claire｜晴甲日',
        painPoints: ['客人一直一問一答好累', '想要 24 小時自動預約'],
        note: '目前都用手動回覆價目表，希望看門面健檢建議。',
        status: 'confirmed',
        source: 'liff',
        createdAt: today + ' 09:15'
      },
      {
        id: 'DX-20261221-002',
        date: today,
        startTime: '16:30',
        duration: 20,
        serviceId: 'svc_standard',
        customerName: '陳冠廷',
        storeName: '毛孩澡堂寵物沙龍',
        industry: '寵物美容',
        phone: '0928-612-889',
        lineDisplayName: '冠廷（毛孩澡堂）',
        painPoints: ['想讓 LINE 門面變高級', '常被放鳥想有提醒'],
        note: '想了解標準包 NT$2,500 的上架流程與交期。',
        status: 'pending',
        source: 'liff',
        createdAt: today + ' 10:20'
      },
      {
        id: 'DX-20261222-003',
        date: tomorrow,
        startTime: '11:00',
        duration: 30,
        serviceId: 'svc_custom',
        customerName: '黃詩涵',
        storeName: '柔光韓系美髮',
        industry: '美髮沙龍',
        phone: '0955-801-234',
        lineDisplayName: 'Hana 柔光沙龍',
        painPoints: ['想讓 LINE 門面變高級', '客人一直一問一答好累'],
        note: '希望製作專屬視覺價目圖卡並整合 LINE 預約入口。',
        status: 'pending',
        source: 'liff',
        createdAt: today + ' 11:05'
      },
      {
        id: 'DX-20261222-004',
        date: tomorrow,
        startTime: '15:00',
        duration: 20,
        serviceId: 'svc_demo_tour',
        customerName: '吳志明',
        storeName: '炭火職人燒肉吧',
        industry: '餐飲烘焙',
        phone: '0988-334-712',
        lineDisplayName: 'Jimmy 炭火職人',
        painPoints: ['想要 24 小時自動預約', '常被放鳥想有提醒'],
        note: '想現場看預約通後台與前一天提醒怎麼運作。',
        status: 'confirmed',
        source: 'manual',
        createdAt: today + ' 13:40'
      },
      {
        id: 'DX-20261223-005',
        date: dayAfter,
        startTime: '13:30',
        duration: 20,
        serviceId: 'svc_standard',
        customerName: '張雅婷',
        storeName: '微風手作烘焙坊',
        industry: '餐飲烘焙',
        phone: '0933-719-450',
        lineDisplayName: 'Tina 微風烘焙',
        painPoints: ['想讓 LINE 門面變高級'],
        note: '剛開通 LINE 官方帳號，想一次把圖文選單做好。',
        status: 'pending',
        source: 'liff',
        createdAt: today + ' 15:10'
      },
      {
        id: 'DX-20261220-006',
        date: yesterday,
        startTime: '14:00',
        duration: 30,
        serviceId: 'svc_custom',
        customerName: '周品妍',
        storeName: '沐森皮膚管理中心',
        industry: '其他服務業',
        phone: '0966-205-918',
        lineDisplayName: '品妍｜沐森美學',
        painPoints: ['想讓 LINE 門面變高級', '想要 24 小時自動預約'],
        note: '已確認簽約客製包 NT$3,500，預計本週開工。',
        status: 'closed_won',
        source: 'liff',
        createdAt: yesterday + ' 09:30'
      },
      {
        id: 'DX-20261220-007',
        date: yesterday,
        startTime: '18:00',
        duration: 15,
        serviceId: 'svc_healthcheck',
        customerName: '許家豪',
        storeName: '紳士理容院',
        industry: '美髮沙龍',
        phone: '0972-118-043',
        lineDisplayName: 'Howard 紳士理容',
        painPoints: ['常被放鳥想有提醒'],
        note: '預約時間未接聽，已先標記未出席待追蹤。',
        status: 'no_show',
        source: 'liff',
        createdAt: yesterday + ' 11:00'
      }
    ];

    return {
      settings: Object.assign({}, DEFAULT_SETTINGS),
      blackouts: blackouts,
      bookings: bookings
    };
  }

  function escapeCsvCell(val) {
    var s = String(val == null ? '' : val);
    if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function buildCustomersCsv(bookings) {
    var headers = [
      '預約編號', '預約日期', '時段', '諮詢項目', '顧客稱呼', '店名',
      '產業別', '聯絡電話', 'LINE顯示名稱', '痛點標籤', '備註', '狀態', '建立時間'
    ];
    var rows = [headers.map(escapeCsvCell).join(',')];
    (bookings || []).forEach(function (b) {
      var svc = getServiceById(b.serviceId);
      var st = STATUS_META[b.status] ? STATUS_META[b.status].label.replace('★ ', '') : b.status;
      var line = [
        b.id,
        b.date,
        b.startTime,
        svc ? svc.name : b.serviceId,
        b.customerName,
        b.storeName,
        b.industry,
        b.phone,
        b.lineDisplayName || b.customerName,
        (b.painPoints || []).join(' / '),
        b.note || '',
        st,
        b.createdAt || ''
      ];
      rows.push(line.map(escapeCsvCell).join(','));
    });
    return '\uFEFF' + rows.join('\r\n');
  }

  function buildIcsContent(booking) {
    var svc = getServiceById(booking.serviceId);
    var startParts = booking.date.split('-');
    var hm = booking.startTime.split(':');
    var startMin = timeToMinutes(booking.startTime);
    var endMin = startMin + (Number(booking.duration) || svc.duration);
    var endHm = minutesToTime(endMin).split(':');
    var dtStart = startParts.join('') + 'T' + hm[0] + hm[1] + '00';
    var dtEnd = startParts.join('') + 'T' + endHm[0] + endHm[1] + '00';
    var desc = '預約項目：' + svc.name + '\\n店名：' + booking.storeName + '\\n聯繫方式：預約時間到時，將由專人直接透過店小二官方 LINE（@053kpdzw）訊息或語音與您聯繫。';
    return [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//DianXiaoEr Digital//LINE Booking//ZH-TW',
      'BEGIN:VEVENT',
      'UID:' + booking.id + '@dianxiaoer.tw',
      'DTSTART;TZID=Asia/Taipei:' + dtStart,
      'DTEND;TZID=Asia/Taipei:' + dtEnd,
      'SUMMARY:店小二數位｜' + svc.name,
      'DESCRIPTION:' + desc,
      'LOCATION:店小二數位官方 LINE（@053kpdzw）',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');
  }

  function buildGoogleCalendarUrl(booking) {
    var svc = getServiceById(booking.serviceId);
    var startParts = booking.date.split('-');
    var hm = booking.startTime.split(':');
    var endHm = minutesToTime(timeToMinutes(booking.startTime) + (Number(booking.duration) || svc.duration)).split(':');
    var dates = startParts.join('') + 'T' + hm[0] + hm[1] + '00/' + startParts.join('') + 'T' + endHm[0] + endHm[1] + '00';
    var details = '預約項目：' + svc.name + '\n店名：' + booking.storeName + '\n預約時間到時，將由專人直接透過店小二官方 LINE（@053kpdzw）訊息或語音與您聯繫。';
    var params = new URLSearchParams({
      action: 'TEMPLATE',
      text: '店小二數位｜' + svc.name,
      dates: dates,
      ctz: 'Asia/Taipei',
      details: details,
      location: '店小二數位官方 LINE（@053kpdzw）'
    });
    return 'https://calendar.google.com/calendar/render?' + params.toString();
  }

  window.OwnBookingDomain = {
    SERVICES: SERVICES,
    INDUSTRIES: INDUSTRIES,
    PAIN_POINT_OPTIONS: PAIN_POINT_OPTIONS,
    STATUS_META: STATUS_META,
    STATUS_ORDER: STATUS_ORDER,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    getTodayISO: getTodayISO,
    addDaysISO: addDaysISO,
    formatDateTW: formatDateTW,
    getWeekdayTW: getWeekdayTW,
    timeToMinutes: timeToMinutes,
    minutesToTime: minutesToTime,
    getServiceById: getServiceById,
    findActiveBlackout: findActiveBlackout,
    computeSlots: computeSlots,
    createInitialSeedData: createInitialSeedData,
    buildCustomersCsv: buildCustomersCsv,
    buildIcsContent: buildIcsContent,
    buildGoogleCalendarUrl: buildGoogleCalendarUrl
  };
})();
