/* =====================================================================
 api.js — konfigurasi endpoint Web App Apps Script, health-check, dan
 kompatibilitas google.script.run untuk PWA / GitHub Pages.
 Bila aplikasi dibuka langsung dari Apps Script, shim ini tidak aktif.
 ===================================================================== */
(function () {
  var DEFAULT_API_URL = 'https://script.google.com/macros/s/AKfycbzdzQ5xYYFXl6tWt0RbzUFBE7Veng2MK63nJoAcwB5X8NKcEFVCrIEuR4ZUSr7BpVjF/exec';
  var STORAGE_KEY = 'sabs_api_url';
  var EXEC_RE = /^https:\/\/script\.google\.com\/(?:a\/macros\/[^/]+\/|macros\/)s\/[A-Za-z0-9_-]+\/exec$/;

  function readStoredUrl() {
    try {
      return String(localStorage.getItem(STORAGE_KEY) || '').trim();
    } catch (e) {
      return '';
    }
  }

  function resolveApiUrl() {
    return readStoredUrl() || DEFAULT_API_URL;
  }

  function isValidExecUrl(url) {
    var u = String(url || '').trim();
    return !!u && u.indexOf('GANTI_') < 0 && EXEC_RE.test(u);
  }

  window.SABS_API_URL = resolveApiUrl();

  window.SABS_API_CONFIGURED = function () {
    return isValidExecUrl(window.SABS_API_URL);
  };

  window.SABS_SET_API_URL = function (url) {
    var clean = String(url || '').trim().split(/[?#]/)[0];
    if (!clean) {
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
      window.SABS_API_URL = DEFAULT_API_URL;
      return window.SABS_API_URL;
    }
    if (!isValidExecUrl(clean)) {
      throw new Error('URL tidak valid. Harus berupa URL Web App Apps Script yang berakhiran /exec.');
    }
    try { localStorage.setItem(STORAGE_KEY, clean); } catch (e) {}
    window.SABS_API_URL = clean;
    return clean;
  };

  window.sabsApiHealth = function () {
    var endpoint = String(window.SABS_API_URL || '').trim();
    if (!isValidExecUrl(endpoint)) {
      var cfgErr = new Error('CONFIG_MISSING');
      cfgErr.code = 'CONFIG_MISSING';
      return Promise.reject(cfgErr);
    }

    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 15000);
    var healthUrl = endpoint + (endpoint.indexOf('?') >= 0 ? '&' : '?') + 'health=1';

    return fetch(healthUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: ctl.signal
    })
      .then(async function (response) {
        if (!response.ok) {
          var httpErr = new Error('HTTP_' + response.status);
          httpErr.code = 'HTTP_' + response.status;
          throw httpErr;
        }
        var text = await response.text();
        var payload;
        try {
          payload = JSON.parse(text);
        } catch (e) {
          var parseErr = new Error('INVALID_HEALTH_RESPONSE');
          parseErr.code = 'INVALID_HEALTH_RESPONSE';
          throw parseErr;
        }
        if (!payload || payload.ok !== true || payload.service !== 'sabs-kendaraan-api') {
          var badErr = new Error('INVALID_HEALTH_RESPONSE');
          badErr.code = 'INVALID_HEALTH_RESPONSE';
          throw badErr;
        }
        return payload;
      })
      .finally(function () {
        clearTimeout(timer);
      });
  };

  // Fallback shim untuk skrip lama yang memanggil google.script.run secara langsung.
  if (window.google && window.google.script && window.google.script.run) return;
  window.__SABS_SHIM_RUNNER__ = true;

  function post(fn, args) {
    var url = String(window.SABS_API_URL || '').trim();
    if (!isValidExecUrl(url)) {
      var err = new Error('CONFIG_MISSING');
      err.code = 'CONFIG_MISSING';
      return Promise.reject(err);
    }
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 120000);
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // simple request tanpa preflight CORS
      body: JSON.stringify({ fn: fn, args: args }),
      redirect: 'follow',
      signal: ctl.signal
    })
      .then(function (r) { return r.text(); })
      .then(function (txt) {
        var j;
        try { j = JSON.parse(txt); }
        catch (e) { throw new Error('Respons server tidak valid. Pastikan Web App di-deploy untuk "Anyone" dan URL-nya benar.'); }
        if (!j.ok) throw new Error(j.error || 'Terjadi kesalahan di server.');
        return j.data;
      })
      .catch(function (e) {
        if (e && e.name === 'AbortError') throw new Error('Server terlalu lama merespons. Coba lagi.');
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
/* =====================================================================
 api.js — konfigurasi endpoint Web App Apps Script, health-check, dan
 kompatibilitas google.script.run untuk PWA / GitHub Pages.
 Bila aplikasi dibuka langsung dari Apps Script, shim ini tidak aktif.
 ===================================================================== */
(function () {
  var DEFAULT_API_URL = 'https://script.google.com/macros/s/AKfycbzdzQ5xYYFXl6tWt0RbzUFBE7Veng2MK63nJoAcwB5X8NKcEFVCrIEuR4ZUSr7BpVjF/exec';
  var STORAGE_KEY = 'sabs_api_url';
  var EXEC_RE = /^https:\/\/script\.google\.com\/(?:a\/macros\/[^/]+\/|macros\/)s\/[A-Za-z0-9_-]+\/exec$/;

  function readStoredUrl() {
    try {
      return String(localStorage.getItem(STORAGE_KEY) || '').trim();
    } catch (e) {
      return '';
    }
  }

  function resolveApiUrl() {
    return readStoredUrl() || DEFAULT_API_URL;
  }

  function isValidExecUrl(url) {
    var u = String(url || '').trim();
    return !!u && u.indexOf('GANTI_') < 0 && EXEC_RE.test(u);
  }

  window.SABS_API_URL = resolveApiUrl();

  window.SABS_API_CONFIGURED = function () {
    return isValidExecUrl(window.SABS_API_URL);
  };

  window.SABS_SET_API_URL = function (url) {
    var clean = String(url || '').trim().split(/[?#]/)[0];
    if (!clean) {
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
      window.SABS_API_URL = DEFAULT_API_URL;
      return window.SABS_API_URL;
    }
    if (!isValidExecUrl(clean)) {
      throw new Error('URL tidak valid. Harus berupa URL Web App Apps Script yang berakhiran /exec.');
    }
    try { localStorage.setItem(STORAGE_KEY, clean); } catch (e) {}
    window.SABS_API_URL = clean;
    return clean;
  };

  window.sabsApiHealth = function () {
    var endpoint = String(window.SABS_API_URL || '').trim();
    if (!isValidExecUrl(endpoint)) {
      var cfgErr = new Error('CONFIG_MISSING');
      cfgErr.code = 'CONFIG_MISSING';
      return Promise.reject(cfgErr);
    }

    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 15000);
    var healthUrl = endpoint + (endpoint.indexOf('?') >= 0 ? '&' : '?') + 'health=1';

    return fetch(healthUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: ctl.signal
    })
      .then(async function (response) {
        if (!response.ok) {
          var httpErr = new Error('HTTP_' + response.status);
          httpErr.code = 'HTTP_' + response.status;
          throw httpErr;
        }
        var text = await response.text();
        var payload;
        try {
          payload = JSON.parse(text);
        } catch (e) {
          var parseErr = new Error('INVALID_HEALTH_RESPONSE');
          parseErr.code = 'INVALID_HEALTH_RESPONSE';
          throw parseErr;
        }
        if (!payload || payload.ok !== true || payload.service !== 'sabs-kendaraan-api') {
          var badErr = new Error('INVALID_HEALTH_RESPONSE');
          badErr.code = 'INVALID_HEALTH_RESPONSE';
          throw badErr;
        }
        return payload;
      })
      .finally(function () {
        clearTimeout(timer);
      });
  };

  // Fallback shim untuk skrip lama yang memanggil google.script.run secara langsung.
  if (window.google && window.google.script && window.google.script.run) return;
  window.__SABS_SHIM_RUNNER__ = true;

  function post(fn, args) {
    var url = String(window.SABS_API_URL || '').trim();
    if (!isValidExecUrl(url)) {
      var err = new Error('CONFIG_MISSING');
      err.code = 'CONFIG_MISSING';
      return Promise.reject(err);
    }
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 120000);
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // simple request tanpa preflight CORS
      body: JSON.stringify({ fn: fn, args: args }),
      redirect: 'follow',
      signal: ctl.signal
    })
      .then(function (r) { return r.text(); })
      .then(function (txt) {
        var j;
        try { j = JSON.parse(txt); }
        catch (e) { throw new Error('Respons server tidak valid. Pastikan Web App di-deploy untuk "Anyone" dan URL-nya benar.'); }
        if (!j.ok) throw new Error(j.error || 'Terjadi kesalahan di server.');
        return j.data;
      })
      .catch(function (e) {
        if (e && e.name === 'AbortError') throw new Error('Server terlalu lama merespons. Coba lagi.');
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
/* =====================================================================
 api.js — konfigurasi endpoint Web App Apps Script, health-check, dan
 kompatibilitas google.script.run untuk PWA / GitHub Pages.
 Bila aplikasi dibuka langsung dari Apps Script, shim ini tidak aktif.
 ===================================================================== */
(function () {
  var DEFAULT_API_URL = 'https://script.google.com/macros/s/AKfycbzdzQ5xYYFXl6tWt0RbzUFBE7Veng2MK63nJoAcwB5X8NKcEFVCrIEuR4ZUSr7BpVjF/exec';
  var STORAGE_KEY = 'sabs_api_url';
  var EXEC_RE = /^https:\/\/script\.google\.com\/(?:a\/macros\/[^/]+\/|macros\/)s\/[A-Za-z0-9_-]+\/exec$/;

  function readStoredUrl() {
    try {
      return String(localStorage.getItem(STORAGE_KEY) || '').trim();
    } catch (e) {
      return '';
    }
  }

  function resolveApiUrl() {
    return readStoredUrl() || DEFAULT_API_URL;
  }

  function isValidExecUrl(url) {
    var u = String(url || '').trim();
    return !!u && u.indexOf('GANTI_') < 0 && EXEC_RE.test(u);
  }

  window.SABS_API_URL = resolveApiUrl();

  window.SABS_API_CONFIGURED = function () {
    return isValidExecUrl(window.SABS_API_URL);
  };

  window.SABS_SET_API_URL = function (url) {
    var clean = String(url || '').trim().split(/[?#]/)[0];
    if (!clean) {
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
      window.SABS_API_URL = DEFAULT_API_URL;
      return window.SABS_API_URL;
    }
    if (!isValidExecUrl(clean)) {
      throw new Error('URL tidak valid. Harus berupa URL Web App Apps Script yang berakhiran /exec.');
    }
    try { localStorage.setItem(STORAGE_KEY, clean); } catch (e) {}
    window.SABS_API_URL = clean;
    return clean;
  };

  window.sabsApiHealth = function () {
    var endpoint = String(window.SABS_API_URL || '').trim();
    if (!isValidExecUrl(endpoint)) {
      var cfgErr = new Error('CONFIG_MISSING');
      cfgErr.code = 'CONFIG_MISSING';
      return Promise.reject(cfgErr);
    }

    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 15000);
    var healthUrl = endpoint + (endpoint.indexOf('?') >= 0 ? '&' : '?') + 'health=1';

    return fetch(healthUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: ctl.signal
    })
      .then(async function (response) {
        if (!response.ok) {
          var httpErr = new Error('HTTP_' + response.status);
          httpErr.code = 'HTTP_' + response.status;
          throw httpErr;
        }
        var text = await response.text();
        var payload;
        try {
          payload = JSON.parse(text);
        } catch (e) {
          var parseErr = new Error('INVALID_HEALTH_RESPONSE');
          parseErr.code = 'INVALID_HEALTH_RESPONSE';
          throw parseErr;
        }
        if (!payload || payload.ok !== true || payload.service !== 'sabs-kendaraan-api') {
          var badErr = new Error('INVALID_HEALTH_RESPONSE');
          badErr.code = 'INVALID_HEALTH_RESPONSE';
          throw badErr;
        }
        return payload;
      })
      .finally(function () {
        clearTimeout(timer);
      });
  };

  // Fallback shim untuk skrip lama yang memanggil google.script.run secara langsung.
  if (window.google && window.google.script && window.google.script.run) return;
  window.__SABS_SHIM_RUNNER__ = true;

  function post(fn, args) {
    var url = String(window.SABS_API_URL || '').trim();
    if (!isValidExecUrl(url)) {
      var err = new Error('CONFIG_MISSING');
      err.code = 'CONFIG_MISSING';
      return Promise.reject(err);
    }
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 120000);
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // simple request tanpa preflight CORS
      body: JSON.stringify({ fn: fn, args: args }),
      redirect: 'follow',
      signal: ctl.signal
    })
      .then(function (r) { return r.text(); })
      .then(function (txt) {
        var j;
        try { j = JSON.parse(txt); }
        catch (e) { throw new Error('Respons server tidak valid. Pastikan Web App di-deploy untuk "Anyone" dan URL-nya benar.'); }
        if (!j.ok) throw new Error(j.error || 'Terjadi kesalahan di server.');
        return j.data;
      })
      .catch(function (e) {
        if (e && e.name === 'AbortError') throw new Error('Server terlalu lama merespons. Coba lagi.');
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
