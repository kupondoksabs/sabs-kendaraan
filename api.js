/* =====================================================================
 api.js — pengganti google.script.run agar aplikasi jalan di GitHub Pages.
 Ganti URL di bawah dengan URL Web App Apps Script Anda (berakhiran /exec).
 Bila aplikasi dibuka dari Apps Script sendiri, file ini otomatis tidak aktif.
 ===================================================================== */
window.SABS_API_URL = 'https://script.google.com/macros/s/AKfycbzdzQ5xYYFXl6tWt0RbzUFBE7Veng2MK63nJoAcwB5X8NKcEFVCrIEuR4ZUSr7BpVjF/exec';

(function () {
  if (window.google && window.google.script && window.google.script.run) return;

  function post(fn, args) {
    var url = window.SABS_API_URL;
    if (!url || url.indexOf('GANTI_') >= 0) return Promise.reject(new Error('URL API belum diisi di api.js.'));
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 120000);
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // "simple request": tanpa preflight CORS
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
