/* =====================================================================
 api.js — bridge google.script.run / Apps Script Web App untuk GitHub Pages.
 Isi URL Web App Anda di bawah setelah deployment pertama (akhiri /exec).
 URL deployment lama sengaja tidak disimpan agar login tidak diam-diam
 mengarah ke project Apps Script yang sudah tidak aktif.
 ===================================================================== */
(function () {
  var saved = '';
  try { saved = localStorage.getItem('sabs_api_url') || ''; } catch (e) {}
  window.SABS_API_URL = saved.trim();
  window.SABS_API_PLACEHOLDER = 'https://script.google.com/macros/s/AKfycbzdzQ5xYYFXl6tWt0RbzUFBE7Veng2MK63nJoAcwB5X8NKcEFVCrIEuR4ZUSr7BpVjF/exec';
  window.SABS_API_CONFIGURED = function () {
    var u = String(window.SABS_API_URL || '').trim();
    return /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec(?:[?#].*)?$/.test(u);
  };
  window.SABS_SET_API_URL = function (url) {
    var u = String(url || '').trim().replace(/\/+$/, '');
    if (u && !/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec(?:[?#].*)?$/.test(u)) {
      throw new Error('URL harus berupa Web App Apps Script berakhiran /exec.');
    }
    try {
      if (u) localStorage.setItem('sabs_api_url', u);
      else localStorage.removeItem('sabs_api_url');
    } catch (e) {}
    window.SABS_API_URL = u;
    return u;
  };
  window.SABS_API_STATUS = function () {
    if (!window.SABS_API_CONFIGURED()) return { state: 'missing', label: 'Konfigurasi diperlukan' };
    return { state: 'unknown', label: 'Memeriksa API…' };
  };
  window.sabsApiHealth = function () {
    if (!window.SABS_API_CONFIGURED()) return Promise.reject(new Error('CONFIG_MISSING'));
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 10000);
    return fetch(window.SABS_API_URL, { method: 'GET', redirect: 'follow', signal: ctl.signal })
      .then(function (r) {
        return r.text().then(function (text) {
          var body = null;
          try { body = JSON.parse(text); } catch (e) {}
          if (!r.ok) throw new Error('HTTP_' + r.status);
          if (!body || body.ok !== true) throw new Error('INVALID_HEALTH_RESPONSE');
          return body;
        });
      })
      .finally(function () { clearTimeout(timer); });
  };
})();

(function () {
  if (window.google && window.google.script && window.google.script.run) {
    window.__SABS_NATIVE_RUNNER__ = true;
    return;
  }

  function post(fn, args) {
    var url = window.SABS_API_URL;
    if (!window.SABS_API_CONFIGURED()) return Promise.reject(new Error('CONFIG_MISSING'));
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 120000);
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // "simple request": tanpa preflight CORS
      body: JSON.stringify({ fn: fn, args: args }),
      redirect: 'follow',
      signal: ctl.signal
    })
      .then(function (r) {
        return r.text().then(function (txt) {
          if (!r.ok) {
            var httpError = new Error('HTTP_' + r.status);
            httpError.code = 'HTTP_' + r.status;
            throw httpError;
          }
          return txt;
        });
      })
      .then(function (txt) {
        var j;
        try { j = JSON.parse(txt); }
        catch (e) { throw new Error('Respons server tidak valid. Pastikan Web App di-deploy untuk "Anyone" dan URL-nya benar.'); }
        if (!j.ok) {
          var code = typeof j.error === 'object' ? j.error.code : j.error;
          var err = new Error(code || 'SERVER_ERROR');
          err.code = code || 'SERVER_ERROR';
          throw err;
        }
        return j.data;
      })
      .catch(function (e) {
        if (e && e.name === 'AbortError') throw new Error('Server terlalu lama merespons. Coba lagi.');
        if (e && e.message === 'CONFIG_MISSING') throw new Error('CONFIG_MISSING');
        if (e instanceof TypeError) throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet.');
        throw e;
      })
      .finally(function () { clearTimeout(timer); });
  }

  function make(ok, no) {
    return new Proxy({}, {
      get: function (_, name) {
        if (name === 'withSuccessHandler') return function (f) { return make(f, no); };
        if (name === 'withFailureHandler') return function (f) { return make(ok, f); };
        if (name === 'withUserObject') return function () { return make(ok, no); };
        return function () {
          var args = Array.prototype.slice.call(arguments);
          post(String(name), args).then(
            function (d) { if (ok) ok(d); },
            function (e) { if (no) no(e); else console.error(e); }
          );
        };
      }
    });
  }

  window.google = { script: { run: make(null, null), host: { close: function () {} } } };
})();
