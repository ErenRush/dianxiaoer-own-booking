'use strict';

(function () {
  var state = {
    initialized: false,
    inClient: false,
    loggedIn: false,
    mode: 'demo',
    profile: {
      userId: 'U_DEMO_OWNER_001',
      displayName: '陳店長（示範）'
    }
  };

  function loadLiffSdk() {
    if (window.liff) return Promise.resolve(window.liff);
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'https://static.line-scdn.net/liff/edge/2/sdk.js';
      s.async = true;
      s.onload = function () { resolve(window.liff); };
      s.onerror = function () { reject(new Error('LIFF SDK 載入失敗')); };
      document.head.appendChild(s);
    });
  }

  function init() {
    var cfg = window.APP_CONFIG || {};
    var params = new URLSearchParams(window.location.search);
    var liffId = params.get('liffId') || cfg.liffId || '';
    if (!liffId) {
      state.initialized = true;
      state.mode = 'demo';
      return Promise.resolve(state);
    }
    return loadLiffSdk()
      .then(function (liff) {
        return liff.init({ liffId: liffId }).then(function () {
          state.initialized = true;
          state.inClient = !!liff.isInClient();
          state.loggedIn = !!liff.isLoggedIn();
          state.mode = state.inClient ? 'liff' : 'web';
          if (state.loggedIn) {
            return liff.getProfile().then(function (p) {
              state.profile = { userId: p.userId, displayName: p.displayName };
              return state;
            });
          }
          return state;
        });
      })
      .catch(function () {
        state.initialized = true;
        state.mode = 'demo';
        return state;
      });
  }

  function sendBookingSummary(text) {
    if (window.liff && state.inClient && typeof window.liff.sendMessages === 'function') {
      return window.liff.sendMessages([{ type: 'text', text: text }]).catch(function () {
        return { simulated: true };
      });
    }
    return Promise.resolve({ simulated: true, text: text });
  }

  window.LiffBridge = {
    init: init,
    getState: function () { return state; },
    getProfile: function () { return state.profile; },
    sendBookingSummary: sendBookingSummary
  };
})();
