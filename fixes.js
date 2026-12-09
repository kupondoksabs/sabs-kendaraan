/* =====================================================================
 fixes.js — Presentasi Jadwal berupa GAMBAR (PNG) yang bisa diunduh, dibagikan,
 dan ditampilkan layar penuh. Jadwal RUTIN & NON-RUTIN dibedakan warna.
 Dimuat SETELAH skrip utama di index.html.
 ===================================================================== */
(function () {
  var FONT = 'Inter, "Segoe UI", Roboto, Arial, sans-serif';
  var STORE = 'sabs_jenis_jadwal';

  /* Kata kunci pada kolom TUJUAN yang dianggap jadwal RUTIN (bila belum ditandai manual).
     Ubah sesuai kebutuhan. */
  var RUTIN_KW = /(antar|jemput|pengantaran|penjemputan|\bles\b|shuttle|rutin)/i;

  var PAL = {
    dark:  { bg: '#0f1420', panel: '#171d2c', hdr: '#202941', text: '#eef2fa', muted: '#9aa7c0', line: '#2b3654',
             rutin: '#38bdf8', non: '#fb923c', oth: '#a78bfa', on: '#0b1220', today: '#6d8cff' },
    light: { bg: '#ffffff', panel: '#f1f4fa', hdr: '#e1e7f3', text: '#111827', muted: '#586277', line: '#d3dae8',
             rutin: '#0284c7', non: '#ea580c', oth: '#7c3aed', on: '#ffffff', today: '#3b5bdb' }
  };

  var P9 = { mode: 'week', days: [], rows: [], items: [], theme: 'dark', cv: null, url: '' };

  /* Warna jenis jadwal di papan Jadwal: biru = Rutin, oranye = Non-rutin */
  (function () {
    if (document.getElementById('fase9css')) return;
    var st = document.createElement('style');
    st.id = 'fase9css';
    st.textContent =
      ':root{--jr:#0284c7;--jn:#ea580c;--jo:#7c3aed}[data-theme=dark]{--jr:#38bdf8;--jn:#fb923c;--jo:#a78bfa}' +
      '.rkd.jr{border-left:4px solid var(--jr);padding-left:8px}' +
      '.rkd.jn{border-left:4px solid var(--jn);padding-left:8px}' +
      '.rkd.jo{border-left:4px solid var(--jo);padding-left:8px}' +
      '.tk.jr,.tk.jn{color:var(--text)}' +
      '.tk.jr{background:color-mix(in srgb,var(--jr) 20%,transparent);border-left:5px solid var(--jr)}' +
      '.tk.jn{background:color-mix(in srgb,var(--jn) 20%,transparent);border-left:5px solid var(--jn)}' +
      '.tk.jr.BERJALAN,.tk.jn.BERJALAN{outline:2px solid var(--amber)}' +
      '.tk.jr.SELESAI,.tk.jn.SELESAI{opacity:.65}' +
      '.tk.jr.BATAL,.tk.jn.BATAL{opacity:.5}' +
      '.lrow.jr{border-left:4px solid var(--jr);padding-left:8px}' +
      '.lrow.jn{border-left:4px solid var(--jn);padding-left:8px}' +
      '#p9Legend b,#p9RLegend b{display:inline-block;width:12px;height:12px;border-radius:4px;vertical-align:-1px;margin-right:4px}';
    document.head.appendChild(st);
  })();

  /* ---------- Penanda rutin / non-rutin ---------- */
  function loadMap() { try { return JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (e) { return {}; } }
  function saveMap(m) { try { localStorage.setItem(STORE, JSON.stringify(m)); } catch (e) {} }
  function keyOf(r) {
    return String(r.ID || r.ID_JADWAL || r.id || [String(r.TANGGAL).slice(0, 10), r.JAM_MULAI, r.NO_POLISI].join('|'));
  }
  function isRutin(r) {
    var j = String(r.JENIS || '').toUpperCase().trim();          // 1) kolom JENIS di spreadsheet (sinkron di semua perangkat)
    if (j) return j.charAt(0) === 'R';
    var m = loadMap()[keyOf(r)];                                 // 2) tanda lokal (hanya bila server belum diperbarui)
    if (m) return m === 'R';
    return RUTIN_KW.test(String(r.TUJUAN || ''));                // 3) tebakan dari kata kunci pada Tujuan
  }

  /* ---------- Data ---------- */
  function dayRows(rows, x) {
    return rows.filter(function (r) { return String(r.TANGGAL).slice(0, 10) === x && r.STATUS !== 'BATAL'; })
      .sort(function (a, b) { return String(a.JAM_MULAI).localeCompare(String(b.JAM_MULAI)); });
  }
  function title() {
    if (P9.mode === 'today') return 'Jadwal hari ini · ' + fx4Label(P9.days[0]);
    if (P9.mode === 'tomorrow') return 'Jadwal besok · ' + fx4Label(P9.days[0]);
    return 'Jadwal minggu ' + fDate(P9.days[0]) + ' – ' + fDate(P9.days[P9.days.length - 1]);
  }
  function collect() {
    P9.items = [];
    P9.days.forEach(function (x) { dayRows(P9.rows, x).forEach(function (r) { P9.items.push(r); }); });
  }
  function counts() {
    var n = { R: 0, N: 0 };
    P9.items.forEach(function (r) { if (isRutin(r)) n.R++; else n.N++; });
    return n;
  }

  /* ---------- Menggambar PNG ---------- */
  function hexA(h, a) { var n = parseInt(h.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function wrap(c, text, maxW, maxLines) {
    var words = String(text || '').split(/\s+/).filter(Boolean), lines = [], cur = '';
    words.forEach(function (w) {
      var t = cur ? cur + ' ' + w : w;
      if (c.measureText(t).width <= maxW) { cur = t; return; }
      if (cur) lines.push(cur);
      while (c.measureText(w).width > maxW && w.length > 1) {
        var i = w.length; while (i > 1 && c.measureText(w.slice(0, i)).width > maxW) i--;
        lines.push(w.slice(0, i)); w = w.slice(i);
      }
      cur = w;
    });
    if (cur) lines.push(cur);
    if (maxLines && lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      var l = lines[maxLines - 1];
      while (l.length > 1 && c.measureText(l + '…').width > maxW) l = l.slice(0, -1);
      lines[maxLines - 1] = l + '…';
    }
    return lines;
  }

  function build() {
    var ready = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    return ready.then(function () {
      var T = PAL[P9.theme], W = 1920, PAD = 48, GAP = 16, N = P9.days.length;
      var colW = Math.min(Math.floor((W - 2 * PAD - GAP * (N - 1)) / N), 640);
      var k = colW >= 400 ? 1.35 : 1;
      var x0 = Math.round((W - (colW * N + GAP * (N - 1))) / 2);
      var s = (typeof S !== 'undefined' && S.settings) || {};
      var todayStr = (typeof S !== 'undefined' && S.wk && S.wk.today) || '';
      var m = document.createElement('canvas').getContext('2d');
      function F(w, sz) { return w + ' ' + Math.round(sz * k) + 'px ' + FONT; }
      function FH(w, sz) { return w + ' ' + sz + 'px ' + FONT; }

      /* ukur semua kartu */
      var iw = colW - Math.round(28 * k) - 6, maxCol = 0;
      var cols = P9.days.map(function (x) {
        var y = 0;
        var cards = dayRows(P9.rows, x).map(function (r) {
          m.font = F('700', 19); var veh = wrap(m, (r.NAMA_KENDARAAN || '') + ' · ' + (r.NO_POLISI || ''), iw, 2);
          m.font = F('400', 16); var drv = wrap(m, 'Driver: ' + (r.NAMA_DRIVER || '-'), iw, 2);
          m.font = F('500', 19); var tj = wrap(m, r.TUJUAN || '', iw, 4);
          m.font = F('400', 16); var pn = r.PENUMPANG ? wrap(m, 'Penumpang: ' + r.PENUMPANG, iw, 2) : [];
          var h = Math.round((12 + 28 + 26 + 4 + veh.length * 24 + drv.length * 21 + 4 + tj.length * 24 +
            (pn.length ? 4 + pn.length * 21 : 0) + 12) * k);
          var c = { r: r, veh: veh, drv: drv, tj: tj, pn: pn, h: h, y: y };
          y += h + Math.round(10 * k);
          return c;
        });
        maxCol = Math.max(maxCol, y);
        return { x: x, cards: cards };
      });

      var DH = Math.round(54 * k), colTop = PAD + 170;
      var emptyH = Math.round(60 * k);
      var colH = DH + 12 + Math.max(maxCol, emptyH) + 8;
      var H = Math.max(1080, colTop + colH + 70);

      var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      var c = cv.getContext('2d'); c.textBaseline = 'top';
      c.fillStyle = T.bg; c.fillRect(0, 0, W, H);

      /* header */
      c.fillStyle = T.muted; c.font = FH('600', 24);
      c.fillText((s.LEMBAGA ? s.LEMBAGA + (s.BIDANG ? ' · ' + s.BIDANG : '') : 'SABS Kendaraan'), PAD, PAD);
      c.fillStyle = T.text; c.font = FH('800', 52); c.fillText('JADWAL KENDARAAN & DRIVER', PAD, PAD + 34);
      c.fillStyle = T.muted; c.font = FH('500', 28); c.fillText(title(), PAD, PAD + 100);

      /* legenda */
      var n = counts(), lg = [['Non-rutin', n.N, T.non], ['Rutin', n.R, T.rutin]], rx = W - PAD;
      c.font = FH('700', 26);
      lg.forEach(function (it) {
        var label = it[0] + ' (' + it[1] + ')', tw = c.measureText(label).width;
        c.fillStyle = T.text; c.textAlign = 'right'; c.fillText(label, rx, PAD + 40);
        c.fillStyle = it[2]; rr(c, rx - tw - 34, PAD + 40, 24, 24, 7); c.fill();
        c.textAlign = 'left'; rx -= tw + 34 + 28;
      });

      /* kolom hari */
      cols.forEach(function (col, i) {
        var cx = x0 + i * (colW + GAP), isToday = col.x === todayStr;
        c.fillStyle = T.panel; rr(c, cx, colTop, colW, H - colTop - 70, 16); c.fill();
        c.fillStyle = isToday ? hexA(T.today, 0.35) : T.hdr; rr(c, cx, colTop, colW, DH, 16); c.fill();
        c.fillStyle = T.text; c.font = F('800', 20); c.textAlign = 'center';
        var lab = fx4Label(col.x); while (c.measureText(lab).width > colW - 16 && lab.length > 6) lab = lab.slice(0, -1);
        c.fillText(lab, cx + colW / 2, colTop + (DH - Math.round(20 * k)) / 2 - 1);
        c.textAlign = 'left';

        if (!col.cards.length) {
          c.fillStyle = T.muted; c.font = F('500', 17); c.textAlign = 'center';
          c.fillText('Tidak ada tugas', cx + colW / 2, colTop + DH + 24); c.textAlign = 'left';
        }
        col.cards.forEach(function (cd) {
          var r = cd.r, ru = isRutin(r), col2 = ru ? T.rutin : T.non;
          var px = cx + 8, pw = colW - 16, py = colTop + DH + 12 + cd.y, tx = px + 6 + Math.round(14 * k), yy = py + Math.round(12 * k);
          c.fillStyle = T.bg; rr(c, px, py, pw, cd.h, 12); c.fill();
          c.fillStyle = hexA(col2, 0.16); rr(c, px, py, pw, cd.h, 12); c.fill();
          c.fillStyle = col2; rr(c, px, py, 8, cd.h, 4); c.fill();

          c.fillStyle = T.text; c.font = F('800', 22);
          c.fillText((r.JAM_MULAI || '') + '–' + (r.JAM_SELESAI || ''), tx, yy); yy += Math.round(28 * k);

          var lbl = ru ? 'RUTIN' : 'NON-RUTIN'; c.font = F('800', 12.5);
          var lw = c.measureText(lbl).width + Math.round(18 * k), lh = Math.round(20 * k);
          c.fillStyle = col2; rr(c, tx, yy, lw, lh, lh / 2); c.fill();
          c.fillStyle = T.on; c.fillText(lbl, tx + Math.round(9 * k), yy + Math.round(3.5 * k));
          if (r.STATUS) {
            c.fillStyle = T.muted; c.font = F('600', 13.5); c.textAlign = 'right';
            c.fillText(String(r.STATUS), px + pw - Math.round(12 * k), yy + Math.round(3 * k)); c.textAlign = 'left';
          }
          yy += Math.round(26 * k) + Math.round(4 * k);

          c.fillStyle = T.text; c.font = F('700', 19);
          cd.veh.forEach(function (l) { c.fillText(l, tx, yy); yy += Math.round(24 * k); });
          c.fillStyle = T.muted; c.font = F('400', 16);
          cd.drv.forEach(function (l) { c.fillText(l, tx, yy); yy += Math.round(21 * k); });
          yy += Math.round(4 * k);
          c.fillStyle = T.text; c.font = F('500', 19);
          cd.tj.forEach(function (l) { c.fillText(l, tx, yy); yy += Math.round(24 * k); });
          if (cd.pn.length) {
            yy += Math.round(4 * k); c.fillStyle = T.muted; c.font = F('400', 16);
            cd.pn.forEach(function (l) { c.fillText(l, tx, yy); yy += Math.round(21 * k); });
          }
        });
      });

      /* footer */
      c.fillStyle = T.muted; c.font = FH('500', 18);
      c.fillText('Dibuat ' + new Date().toLocaleString('id-ID') + ' · SABS Kendaraan', PAD, H - 44);

      P9.cv = cv; P9.url = cv.toDataURL('image/png');
    });
  }

  /* ---------- Teks (WhatsApp) ---------- */
  function textOf() {
    var s = S.settings || {};
    var t = '🚗 *JADWAL KENDARAAN*\n' + (s.LEMBAGA ? '🏫 ' + s.LEMBAGA + (s.BIDANG ? ' · ' + s.BIDANG : '') + '\n' : '');
    P9.days.forEach(function (x) {
      var L = dayRows(P9.rows, x);
      t += '\n📅 *' + fx4Label(x) + '*\n' + WA_LINE + '\n';
      t += L.length ? L.map(function (r, i) { return (isRutin(r) ? '🔵 ' : '🟠 ') + p7WaBlock(r, i + 1, false); }).join('\n') : '_Tidak ada tugas._\n';
    });
    return t + '\n🔵 Rutin · 🟠 Non-rutin\n' + WA_PENUTUP;
  }

  /* ---------- Modal ---------- */
  function listHtml() {
    var T = PAL[P9.theme];
    return P9.items.map(function (r, i) {
      var ru = isRutin(r), col = ru ? T.rutin : T.non, d = String(r.TANGGAL).slice(0, 10);
      return '<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;padding:6px 0;border-bottom:1px solid rgba(128,128,128,.2)">' +
        '<div style="min-width:0;font-size:13px"><b>' + esc(d.slice(8, 10) + '/' + d.slice(5, 7)) + ' ' + esc(r.JAM_MULAI) + '</b> · ' + esc(r.TUJUAN) + '</div>' +
        '<button class="secondary" style="flex:none;border-color:' + col + ';color:' + col + '" onclick="p9Jenis(' + i + ')">' + (ru ? 'Rutin' : 'Non-rutin') + '</button></div>';
    }).join('') || '<div class="hint">Tidak ada tugas.</div>';
  }
  function redraw() {
    build().then(function () {
      var im = document.getElementById('p9Img'); if (im) im.src = P9.url;
      var l = document.getElementById('p9List'); if (l) l.innerHTML = listHtml();
      var lg = document.getElementById('p9Leg');
      if (lg) { var n = counts(), T = PAL[P9.theme];
        lg.innerHTML = '<span style="color:' + T.rutin + '">■</span> Rutin (' + n.R + ') &nbsp; <span style="color:' + T.non + '">■</span> Non-rutin (' + n.N + ')'; }
    });
  }
  function render() {
    var tab = function (m, l) { return '<button class="secondary ' + (P9.mode === m ? 'on' : '') + '" onclick="p9Open(\'' + m + '\')">' + l + '</button>'; };
    openModal('Presentasi Jadwal',
      '<div class="tabs">' + tab('today', 'Hari ini') + tab('tomorrow', 'Besok') + tab('week', 'Minggu') + '</div>' +
      '<div class="hint" style="margin:0 0 6px"><b>' + esc(title()) + '</b> &nbsp; <span id="p9Leg"></span></div>' +
      '<img id="p9Img" alt="Gambar jadwal" style="width:100%;display:block;border-radius:12px;border:1px solid rgba(128,128,128,.3);min-height:120px">' +
      '<div class="toolbar" style="margin-top:14px;flex-wrap:wrap">' +
      '<button class="primary" onclick="p9Download()">Unduh Gambar</button>' +
      '<button class="secondary" onclick="p9Full()">Layar Penuh</button>' +
      '<button class="secondary" onclick="p9Share()">Bagikan</button>' +
      '<button class="secondary" onclick="p9Copy()">' + I('copy') + ' Salin teks</button>' +
      '<button class="secondary" onclick="p9Print()">' + I('print') + ' Cetak / PDF</button>' +
      '<button class="secondary" onclick="p9Theme()">Tema gelap/terang</button></div>' +
      '<details style="margin-top:14px"><summary style="cursor:pointer"><b>Atur jenis Rutin / Non-rutin</b></summary>' +
      '<div class="hint" style="margin:6px 0">Ketuk tombol di kanan untuk mengganti. Perubahan tersimpan di spreadsheet dan berlaku di semua perangkat.</div>' +
      '<div id="p9List"></div></details>');
    redraw();
  }

  window.p9Open = async function (mode) {
    var wk = S.wk;
    if (!wk) { toast('Buka menu Jadwal dulu.', 'warn'); return; }
    P9.mode = mode;
    if (mode === 'today') { P9.days = [wk.today]; P9.rows = wk.hariIni || []; }
    else if (mode === 'tomorrow') {
      var tm = fx4Add(wk.today, 1), d = await call('apiWeek', tm);
      if (!d) return;
      P9.days = [tm]; P9.rows = d.rows;
    } else {
      P9.days = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return fx4Add(wk.from, i); });
      P9.rows = wk.rows;
    }
    collect();
    render();
  };
  function applyJenis(id, jenis) {
    [].concat(P9.rows || [], P9.items || [], (S.wk && S.wk.rows) || [], (S.wk && S.wk.hariIni) || []).forEach(function (x) {
      if (x && x.ID_JADWAL === id) x.JENIS = jenis;
    });
    if (S.rkw) S.rkw.drivers.forEach(function (d) {
      d.days.forEach(function (dy) { dy.tasks.forEach(function (t) { if (t.id === id) t.jenis = jenis; }); });
    });
  }
  window.p9Jenis = async function (i) {
    var r = P9.items[i]; if (!r) return;
    var ru = !isRutin(r), jenis = ru ? 'RUTIN' : 'NON-RUTIN';
    var ok = await api('apiSetJenis', S.token, { ids: [r.ID_JADWAL], jenis: jenis }).then(function () { return true; }, function () { return false; });
    if (ok) {
      applyJenis(r.ID_JADWAL, jenis);
    } else if (!String(r.JENIS || '').trim()) {
      var m = loadMap(); m[keyOf(r)] = ru ? 'R' : 'N'; saveMap(m);
      toast('Tersimpan di perangkat ini saja. Perbarui Code.gs (Fase9) agar tersimpan di server.', 'warn');
    } else {
      toast('Gagal menyimpan jenis jadwal. Coba lagi.', 'err');
      return;
    }
    tintBoard();
    redraw();
  };
  window.p9Theme = function () { P9.theme = P9.theme === 'dark' ? 'light' : 'dark'; redraw(); };
  window.p9Download = function () {
    if (!P9.cv) return;
    P9.cv.toBlob(function (b) {
      var a = document.createElement('a'), u = URL.createObjectURL(b);
      a.href = u;
      a.download = 'jadwal-kendaraan-' + P9.days[0] + (P9.days.length > 1 ? '_sd_' + P9.days[P9.days.length - 1] : '') + '.png';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
      toast('Gambar diunduh.');
    }, 'image/png');
  };
  window.p9Share = function () {
    if (!P9.cv) return;
    P9.cv.toBlob(function (b) {
      var f = new File([b], 'jadwal-kendaraan.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: 'Jadwal Kendaraan', text: title() }).catch(function () {});
      else window.p9Download();
    }, 'image/png');
  };
  function openFull(url, bg) {
    var o = document.createElement('div');
    o.style.cssText = 'position:fixed;inset:0;z-index:99999;overflow:auto;cursor:zoom-out;background:' + bg;
    var im = new Image(); im.src = url; im.style.cssText = 'width:100%;height:auto;display:block';
    o.appendChild(im);
    function close() {
      document.removeEventListener('keydown', onKey);
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
      o.remove();
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    o.onclick = close;
    o.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(o);
    if (o.requestFullscreen) o.requestFullscreen().catch(function () {});
  }
  window.p9Full = function () { if (P9.url) openFull(P9.url, PAL[P9.theme].bg); };
  window.p9Copy = function () {
    var t = textOf();
    var done = function () { toast('Jadwal disalin. Tempel di WhatsApp.'); };
    var fallback = function () {
      var ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('Gagal menyalin.', 'err'); }
      ta.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, fallback); else fallback();
  };
  window.p9Print = function () {
    var s = S.settings || {}, T = PAL.light, n = counts();
    var h = '<div class="paper"><div class="center"><b>' + esc(s.LEMBAGA || '') + '</b></div><h2>JADWAL KENDARAAN &amp; DRIVER</h2><div class="center">' + esc(title()) + '</div>' +
      '<div class="center" style="margin:6px 0"><span style="color:' + T.rutin + '">■</span> Rutin (' + n.R + ') &nbsp; <span style="color:' + T.non + '">■</span> Non-rutin (' + n.N + ')</div>';
    P9.days.forEach(function (x) {
      var L = dayRows(P9.rows, x);
      h += '<h4>' + fx4Label(x) + '</h4><table><thead><tr><th>Jam</th><th>Kendaraan</th><th>Driver</th><th>Tujuan</th><th>Penumpang</th></tr></thead><tbody>' +
        (L.map(function (r) {
          var ru = isRutin(r), col = ru ? T.rutin : T.non;
          return '<tr><td style="border-left:6px solid ' + col + '">' + esc(r.JAM_MULAI) + '–' + esc(r.JAM_SELESAI) + '<br><small style="color:' + col + '"><b>' + (ru ? 'RUTIN' : 'NON-RUTIN') + '</b></small></td><td>' +
            esc(r.NAMA_KENDARAAN) + '<br><small>' + esc(r.NO_POLISI) + '</small></td><td>' + esc(r.NAMA_DRIVER) + '</td><td>' + esc(r.TUJUAN) + '</td><td>' + esc(r.PENUMPANG || '') + '</td></tr>';
        }).join('') || '<tr><td colspan="5">—</td></tr>') + '</tbody></table>';
    });
    window._rcpt = h + '</div>';
    closeModal();
    setTimeout(printRcpt, 150);
  };

  /* ---------- Warna rutin / non-rutin di papan Jadwal ---------- */
  function tintBoard() {
    var root = document.getElementById('p-papan');
    if (!root || !S.wk) return;
    var all = (S.wk.rows || []).concat(S.wk.hariIni || []), byId = {};
    all.forEach(function (r) { byId[r.ID_JADWAL] = r; });

    root.querySelectorAll('button.tk').forEach(function (b) {
      var m = (b.getAttribute('onclick') || '').match(/schedModal\('([^']+)'/);
      var r = m && byId[m[1]];
      if (!r) return;
      b.classList.remove('jr', 'jn');
      b.classList.add(isRutin(r) ? 'jr' : 'jn');
    });

    var pan = null;
    root.querySelectorAll('.panel > h3').forEach(function (h) { if (/^Hari ini/.test(h.textContent)) pan = h.parentNode; });
    if (pan) {
      var hi = (S.wk.hariIni || []).filter(function (r) { return r.STATUS !== 'BATAL'; });
      pan.querySelectorAll('.lrow').forEach(function (el, i) {
        var r = hi[i]; if (!r) return;
        el.classList.remove('jr', 'jn');
        el.classList.add(isRutin(r) ? 'jr' : 'jn');
      });
    }

    var old = document.getElementById('p9Legend'); if (old) old.remove();
    var wk = root.querySelector('.wk');
    if (wk) {
      var n = { R: 0, N: 0 };
      (S.wk.rows || []).forEach(function (r) { if (r.STATUS === 'BATAL') return; if (isRutin(r)) n.R++; else n.N++; });
      wk.insertAdjacentHTML('afterend',
        '<div id="p9Legend" class="hint" style="margin:-4px 0 10px"><b style="background:var(--jr)"></b>Rutin (' + n.R +
        ') &nbsp; <b style="background:var(--jn)"></b>Non-rutin (' + n.N + ') minggu ini</div>');
    }
  }

  /* Pilihan Jenis di form tambah / ubah jadwal */
  var _p9SM = schedModal;
  schedModal = function (id, tgl, vid) {
    _p9SM(id, tgl, vid);
    var form = document.getElementById('schForm');
    var grid = form && form.querySelector('.formgrid');
    if (!grid) return;
    var r = null;
    if (id && S.wk) r = (S.wk.rows || []).concat(S.wk.hariIni || []).find(function (x) { return x.ID_JADWAL === id; });
    var cur = r ? (isRutin(r) ? 'RUTIN' : 'NON-RUTIN') : 'NON-RUTIN';
    grid.insertAdjacentHTML('beforeend',
      '<div class="field" style="grid-column:1/-1"><label>Jenis jadwal</label><select name="jenis">' +
      '<option value="RUTIN"' + (cur === 'RUTIN' ? ' selected' : '') + '>Rutin (berulang, mis. antar-jemput harian)</option>' +
      '<option value="NON-RUTIN"' + (cur === 'NON-RUTIN' ? ' selected' : '') + '>Non-rutin (sekali / khusus)</option></select></div>');
    form.addEventListener('change', function (e) {
      if (e.target && e.target.name === 'ulang' && e.target.checked && form.elements['jenis']) form.elements['jenis'].value = 'RUTIN';
    });
  };

  /* Tombol "Cetak" di menu Jadwal -> Presentasi */
  printPapan = function () { window.p9Open('week'); };
  var _p9RP = renderPapan;
  renderPapan = function () {
    _p9RP();
    var b = document.querySelector('#p-papan button[onclick="printPapan()"]');
    if (b) b.innerHTML = I('print') + ' Presentasi';
    tintBoard();
  };

  /* =====================================================================
     REKAP DRIVER — gambar presentasi kegiatan per driver (1 minggu) + foto driver
     ===================================================================== */
  var R9 = { driverId: '', theme: 'dark', cv: null, url: '', photos: {}, items: [] };

  function isRutinT(t) { return isRutin({ ID_JADWAL: t.id, JENIS: t.jenis, TUJUAN: t.tujuan }); }
  function r9Driver() {
    return S.rkw ? S.rkw.drivers.filter(function (d) { return d.id === R9.driverId; })[0] : null;
  }
  function r9Collect(x) {
    R9.items = [];
    x.days.forEach(function (dy) { dy.tasks.forEach(function (t) { R9.items.push({ tanggal: dy.tanggal, t: t }); }); });
  }
  function r9Counts(x) {
    var n = { R: 0, N: 0, O: 0, S: 0, T: 0 };
    x.days.forEach(function (dy) {
      dy.tasks.forEach(function (t) { n.T++; if (isRutinT(t)) n.R++; else n.N++; if (t.status === 'SELESAI') n.S++; });
      n.O += dy.others.length;
    });
    return n;
  }
  function r9Slug(s) { return String(s || 'driver').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'driver'; }
  function r9File(x) { return 'rekap-' + r9Slug(x.nama) + '-' + S.rkw.from + '_sd_' + S.rkw.to + '.png'; }
  function r9Status(t) {
    if (t.status === 'SELESAI') return t.verif === 'MENUNGGU' ? 'Menunggu' : 'Terverifikasi';
    if (t.status === 'BERJALAN') return 'Berjalan';
    return 'Terjadwal';
  }
  function loadImg(src) {
    return new Promise(function (ok) {
      if (!src) return ok(null);
      var im = new Image();
      im.onload = function () { ok(im); };
      im.onerror = function () { ok(null); };
      im.src = src;
    });
  }
  /* Foto driver diambil lewat server (data URL) agar canvas tidak "tercemar" dan PNG bisa diunduh */
  function ensurePhotos(ids) {
    var need = ids.filter(function (id) { return !(id in R9.photos); });
    if (!need.length) return Promise.resolve();
    return api('apiDriverPhotos', S.token, need).then(
      function (m) { need.forEach(function (id) { R9.photos[id] = (m && m[id]) || ''; }); },
      function () { need.forEach(function (id) { R9.photos[id] = ''; }); }
    );
  }

  function buildRekap(x) {
    var ready = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    return Promise.all([ready, ensurePhotos([x.id])])
      .then(function () { return loadImg(R9.photos[x.id]); })
      .then(function (photo) {
        var T = PAL[R9.theme], W = 1920, PAD = 48, GAP = 16, N = x.days.length;
        var colW = Math.floor((W - 2 * PAD - GAP * (N - 1)) / N), iw = colW - 28 - 6;
        var s = S.settings || {}, todayStr = (S.rkw && S.rkw.today) || '';
        var m = document.createElement('canvas').getContext('2d');
        function F(w, sz) { return w + ' ' + sz + 'px ' + FONT; }
        function FH(w, sz) { return w + ' ' + sz + 'px ' + FONT; }

        /* ukur kartu */
        var maxCol = 0;
        var cols = x.days.map(function (dy) {
          var y = 0, cards = [];
          dy.tasks.forEach(function (t) {
            m.font = F('700', 19); var veh = wrap(m, (t.kendaraan || '') + ' · ' + (t.plat || ''), iw, 2);
            m.font = F('500', 19); var tj = wrap(m, t.tujuan || '', iw, 4);
            var real = t.jamKeluar ? 1 : 0;
            var h = 12 + 28 + 26 + 4 + (real ? 22 : 0) + veh.length * 24 + 4 + tj.length * 24 + 12;
            cards.push({ kind: 't', t: t, veh: veh, tj: tj, real: real, h: h, y: y });
            y += h + 10;
          });
          dy.others.forEach(function (o) {
            m.font = F('800', 20); var ttl = wrap(m, o.jenis || '', iw, 1);
            m.font = F('500', 18); var ket = wrap(m, o.ket || '', iw, 4);
            var jam = (o.mulai || o.selesai) ? 1 : 0;
            var h = 12 + 30 + (jam ? 22 : 0) + ket.length * 23 + 12;
            cards.push({ kind: 'o', o: o, ttl: ttl, ket: ket, jam: jam, h: h, y: y });
            y += h + 10;
          });
          maxCol = Math.max(maxCol, y);
          return { dy: dy, cards: cards };
        });

        var colTop = PAD + 200, DH = 54;
        var H = Math.max(1080, colTop + DH + 12 + Math.max(maxCol, 60) + 8 + 70);
        var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        var c = cv.getContext('2d'); c.textBaseline = 'top';
        c.fillStyle = T.bg; c.fillRect(0, 0, W, H);

        /* foto driver (lingkaran) */
        var R = 80, cx0 = PAD + R, cy0 = PAD + R + 6;
        c.save(); c.beginPath(); c.arc(cx0, cy0, R, 0, Math.PI * 2); c.closePath(); c.clip();
        if (photo) {
          var sc = Math.max(2 * R / photo.width, 2 * R / photo.height), dw = photo.width * sc, dh = photo.height * sc;
          c.drawImage(photo, cx0 - dw / 2, cy0 - dh / 2, dw, dh);
        } else {
          c.fillStyle = hexA(T.today, 0.35); c.fillRect(cx0 - R, cy0 - R, 2 * R, 2 * R);
          var ini = String(x.nama || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
          c.fillStyle = T.text; c.font = FH('800', 64); c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(ini, cx0, cy0 + 3); c.textAlign = 'left'; c.textBaseline = 'top';
        }
        c.restore();
        c.beginPath(); c.arc(cx0, cy0, R, 0, Math.PI * 2); c.lineWidth = 6; c.strokeStyle = T.today; c.stroke();

        /* teks header */
        var tx = PAD + 2 * R + 36, nCount = r9Counts(x);
        c.fillStyle = T.muted; c.font = FH('600', 24);
        c.fillText(s.LEMBAGA ? s.LEMBAGA + (s.BIDANG ? ' · ' + s.BIDANG : '') : 'SABS Kendaraan', tx, PAD + 6);
        c.fillStyle = T.text; c.font = FH('800', 58);
        var nm = String(x.nama || ''); while (c.measureText(nm).width > 900 && nm.length > 4) nm = nm.slice(0, -1);
        c.fillText(nm === x.nama ? nm : nm + '…', tx, PAD + 38);
        c.fillStyle = T.muted; c.font = FH('500', 28);
        c.fillText('Rekap kegiatan · ' + fDate(S.rkw.from) + ' – ' + fDate(S.rkw.to), tx, PAD + 112);
        c.font = FH('500', 24);
        c.fillText(nCount.T + ' tugas · ' + nCount.S + ' selesai · ' + nCount.O + ' kegiatan lain', tx, PAD + 152);

        /* legenda */
        var lg = [['Kegiatan lain', nCount.O, T.oth], ['Non-rutin', nCount.N, T.non], ['Rutin', nCount.R, T.rutin]], rx = W - PAD;
        c.font = FH('700', 26);
        lg.forEach(function (it) {
          var label = it[0] + ' (' + it[1] + ')', tw = c.measureText(label).width;
          c.fillStyle = T.text; c.textAlign = 'right'; c.fillText(label, rx, PAD + 40);
          c.fillStyle = it[2]; rr(c, rx - tw - 34, PAD + 40, 24, 24, 7); c.fill();
          c.textAlign = 'left'; rx -= tw + 34 + 28;
        });

        /* kolom hari */
        cols.forEach(function (col, i) {
          var cx = PAD + i * (colW + GAP), isToday = col.dy.tanggal === todayStr;
          c.fillStyle = T.panel; rr(c, cx, colTop, colW, H - colTop - 70, 16); c.fill();
          c.fillStyle = isToday ? hexA(T.today, 0.35) : T.hdr; rr(c, cx, colTop, colW, DH, 16); c.fill();
          c.fillStyle = T.text; c.font = F('800', 20); c.textAlign = 'center';
          var lab = fx4Label(col.dy.tanggal); while (c.measureText(lab).width > colW - 16 && lab.length > 6) lab = lab.slice(0, -1);
          c.fillText(lab, cx + colW / 2, colTop + (DH - 20) / 2 - 1); c.textAlign = 'left';

          if (!col.cards.length) {
            c.fillStyle = T.muted; c.font = F('500', 17); c.textAlign = 'center';
            c.fillText('Kosong', cx + colW / 2, colTop + DH + 24); c.textAlign = 'left';
          }
          col.cards.forEach(function (cd) {
            var px = cx + 8, pw = colW - 16, py = colTop + DH + 12 + cd.y, tx2 = px + 6 + 14, yy = py + 12;
            var col2 = cd.kind === 'o' ? T.oth : (isRutinT(cd.t) ? T.rutin : T.non);
            c.fillStyle = T.bg; rr(c, px, py, pw, cd.h, 12); c.fill();
            c.fillStyle = hexA(col2, 0.16); rr(c, px, py, pw, cd.h, 12); c.fill();
            c.fillStyle = col2; rr(c, px, py, 8, cd.h, 4); c.fill();

            if (cd.kind === 't') {
              var t = cd.t;
              c.fillStyle = T.text; c.font = F('800', 22);
              c.fillText(String(t.jadwal || '').replace('-', '–'), tx2, yy); yy += 28;
              var lbl = isRutinT(t) ? 'RUTIN' : 'NON-RUTIN'; c.font = F('800', 12.5);
              var lw = c.measureText(lbl).width + 18;
              c.fillStyle = col2; rr(c, tx2, yy, lw, 20, 10); c.fill();
              c.fillStyle = T.on; c.fillText(lbl, tx2 + 9, yy + 3.5);
              c.fillStyle = T.muted; c.font = F('600', 13.5); c.textAlign = 'right';
              c.fillText(r9Status(t), px + pw - 12, yy + 3); c.textAlign = 'left';
              yy += 30;
              c.fillStyle = T.text; c.font = F('700', 19);
              cd.veh.forEach(function (l) { c.fillText(l, tx2, yy); yy += 24; });
              if (cd.real) {
                c.fillStyle = T.muted; c.font = F('500', 15);
                c.fillText('Realisasi ' + t.jamKeluar + '–' + (t.jamMasuk || '…'), tx2, yy + 2); yy += 22;
              }
              yy += 4; c.fillStyle = T.text; c.font = F('500', 19);
              cd.tj.forEach(function (l) { c.fillText(l, tx2, yy); yy += 24; });
            } else {
              var o = cd.o;
              c.fillStyle = T.text; c.font = F('800', 20);
              c.fillText(cd.ttl[0] || '', tx2, yy); yy += 30;
              if (cd.jam) {
                c.fillStyle = T.muted; c.font = F('500', 15);
                c.fillText((o.mulai || '') + (o.selesai ? '–' + o.selesai : ''), tx2, yy + 2); yy += 22;
              }
              c.fillStyle = T.muted; c.font = F('500', 18);
              cd.ket.forEach(function (l) { c.fillText(l, tx2, yy); yy += 23; });
            }
          });
        });

        c.fillStyle = T.muted; c.font = FH('500', 18);
        c.fillText('Dibuat ' + new Date().toLocaleString('id-ID') + ' · SABS Kendaraan', PAD, H - 44);

        R9.cv = cv; R9.url = cv.toDataURL('image/png');
      });
  }

  /* ---------- Modal presentasi rekap ---------- */
  function r9ListHtml() {
    var T = PAL[R9.theme];
    return R9.items.map(function (it, i) {
      var ru = isRutinT(it.t), col = ru ? T.rutin : T.non, d = String(it.tanggal);
      return '<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;padding:6px 0;border-bottom:1px solid rgba(128,128,128,.2)">' +
        '<div style="min-width:0;font-size:13px"><b>' + esc(d.slice(8, 10) + '/' + d.slice(5, 7)) + ' ' + esc(String(it.t.jadwal).slice(0, 5)) + '</b> · ' + esc(it.t.tujuan) + '</div>' +
        '<button class="secondary" style="flex:none;border-color:' + col + ';color:' + col + '" onclick="r9Jenis(' + i + ')">' + (ru ? 'Rutin' : 'Non-rutin') + '</button></div>';
    }).join('') || '<div class="hint">Tidak ada tugas terjadwal minggu ini.</div>';
  }
  function r9Redraw() {
    var x = r9Driver();
    if (!x) return Promise.resolve();
    r9Collect(x);
    return buildRekap(x).then(function () {
      var im = document.getElementById('r9Img'); if (im) im.src = R9.url;
      var l = document.getElementById('r9List'); if (l) l.innerHTML = r9ListHtml();
      var lg = document.getElementById('r9Leg');
      if (lg) {
        var n = r9Counts(x), T = PAL[R9.theme];
        lg.innerHTML = '<span style="color:' + T.rutin + '">■</span> Rutin (' + n.R + ') &nbsp; <span style="color:' + T.non + '">■</span> Non-rutin (' + n.N +
          ') &nbsp; <span style="color:' + T.oth + '">■</span> Kegiatan lain (' + n.O + ')';
      }
      var nt = document.getElementById('r9Note');
      if (nt) nt.textContent = !x.foto ? 'Driver ini belum punya foto. Tambahkan di menu Data Driver.' :
        (!R9.photos[x.id] ? 'Foto belum dapat dimuat ke gambar (perbarui Code.gs Fase10). Sementara memakai inisial.' : '');
    });
  }
  window.p9RekapOpen = function (id) {
    if (!S.rkw || !S.rkw.drivers.length) { toast('Buka menu Rekap Driver dulu.', 'warn'); return; }
    if (id) R9.driverId = id;
    if (!r9Driver()) R9.driverId = S.rkw.drivers[0].id;
    var opts9 = S.rkw.drivers.map(function (d) {
      return '<option value="' + esc(d.id) + '"' + (d.id === R9.driverId ? ' selected' : '') + '>' + esc(d.nama) + '</option>';
    }).join('');
    openModal('Presentasi Rekap Driver',
      '<div class="field"><label>Driver</label><select id="r9Sel" onchange="r9Pick(this.value)">' + opts9 + '</select></div>' +
      '<div class="hint" style="margin:0 0 6px"><b>Minggu ' + esc(fDate(S.rkw.from)) + ' – ' + esc(fDate(S.rkw.to)) + '</b> &nbsp; <span id="r9Leg"></span></div>' +
      '<img id="r9Img" alt="Gambar rekap driver" style="width:100%;display:block;border-radius:12px;border:1px solid rgba(128,128,128,.3);min-height:120px">' +
      '<div class="hint" id="r9Note" style="margin-top:6px"></div>' +
      '<div class="toolbar" style="margin-top:12px;flex-wrap:wrap">' +
      '<button class="primary" onclick="r9Download()">Unduh Gambar</button>' +
      '<button class="secondary" onclick="r9Full()">Layar Penuh</button>' +
      '<button class="secondary" onclick="r9Share()">Bagikan</button>' +
      '<button class="secondary" onclick="r9All()">Unduh semua driver</button>' +
      '<button class="secondary" onclick="r9Theme()">Tema gelap/terang</button></div>' +
      '<details style="margin-top:14px"><summary style="cursor:pointer"><b>Atur jenis Rutin / Non-rutin</b></summary>' +
      '<div class="hint" style="margin:6px 0">Ketuk tombol di kanan untuk mengganti. Berlaku di semua perangkat.</div>' +
      '<div id="r9List"></div></details>');
    r9Redraw();
  };
  window.r9Pick = function (id) { R9.driverId = id; r9Redraw(); };
  window.r9Theme = function () { R9.theme = R9.theme === 'dark' ? 'light' : 'dark'; r9Redraw(); };
  window.r9Full = function () { if (R9.url) openFull(R9.url, PAL[R9.theme].bg); };

  function saveCanvas(cv, name) {
    return new Promise(function (ok) {
      cv.toBlob(function (b) {
        var a = document.createElement('a'), u = URL.createObjectURL(b);
        a.href = u; a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
        ok();
      }, 'image/png');
    });
  }
  window.r9Download = function () {
    var x = r9Driver(); if (!x || !R9.cv) return;
    saveCanvas(R9.cv, r9File(x)).then(function () { toast('Gambar diunduh.'); });
  };
  window.r9Share = function () {
    var x = r9Driver(); if (!x || !R9.cv) return;
    R9.cv.toBlob(function (b) {
      var f = new File([b], r9File(x), { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: 'Rekap ' + x.nama }).catch(function () {});
      else window.r9Download();
    }, 'image/png');
  };
  window.r9All = async function () {
    var cur = R9.driverId;
    var list = S.rkw.drivers.filter(function (d) { return d.days.some(function (dy) { return dy.tasks.length || dy.others.length; }); });
    if (!list.length) { toast('Tidak ada kegiatan untuk diunduh.', 'warn'); return; }
    loading(1);
    try {
      for (var i = 0; i < list.length; i++) {
        R9.driverId = list[i].id; r9Collect(list[i]);
        await buildRekap(list[i]);
        await saveCanvas(R9.cv, r9File(list[i]));
        await new Promise(function (r) { setTimeout(r, 500); });
      }
      toast(list.length + ' gambar diunduh.');
    } finally {
      loading(-1);
      R9.driverId = cur;
      r9Redraw();
    }
  };
  window.r9Jenis = async function (i) {
    var it = R9.items[i]; if (!it) return;
    var t = it.t, ru = !isRutinT(t), jenis = ru ? 'RUTIN' : 'NON-RUTIN';
    var ok = await api('apiSetJenis', S.token, { ids: [t.id], jenis: jenis }).then(function () { return true; }, function () { return false; });
    if (ok) {
      applyJenis(t.id, jenis);
    } else if (!String(t.jenis || '').trim()) {
      var mp = loadMap(); mp[keyOf({ ID_JADWAL: t.id })] = ru ? 'R' : 'N'; saveMap(mp);
      toast('Tersimpan di perangkat ini saja. Perbarui Code.gs (Fase9) agar tersimpan di server.', 'warn');
    } else {
      toast('Gagal menyimpan jenis jadwal. Coba lagi.', 'err');
      return;
    }
    tintRekap();
    r9Redraw();
  };

  /* ---------- Warna & tombol di halaman Rekap Driver ---------- */
  function tintRekap() {
    var root = document.getElementById('p-rekap');
    if (!root || !S.rkw) return;
    var panels = [].filter.call(root.querySelectorAll('.panel'), function (p) { return p.querySelector('table.rkt'); });
    S.rkw.drivers.forEach(function (x, pi) {
      var p = panels[pi]; if (!p) return;
      var rows = p.querySelectorAll('tbody tr');
      x.days.forEach(function (dy, di) {
        var tr = rows[di]; if (!tr) return;
        var els = tr.querySelectorAll('td[data-label="Kegiatan"] .rkd');
        dy.tasks.forEach(function (t, k) {
          var el = els[k]; if (!el) return;
          el.classList.remove('jr', 'jn', 'jo'); el.classList.add(isRutinT(t) ? 'jr' : 'jn');
        });
        dy.others.forEach(function (o, k) {
          var el = els[dy.tasks.length + k]; if (!el) return;
          el.classList.remove('jr', 'jn', 'jo'); el.classList.add('jo');
        });
      });
      var h = p.querySelector('.rkh');
      if (h && !h.querySelector('.r9btn')) {
        h.insertAdjacentHTML('beforeend', '<button class="secondary mini noprint r9btn" style="margin-left:auto" onclick="p9RekapOpen(\'' + esc(x.id) + '\')">Presentasi</button>');
      }
    });
  }
  function rekapEnhance() {
    var root = document.getElementById('p-rekap');
    if (!root) return;
    tintRekap();
    var wk = root.querySelector('.wk');
    if (wk && !wk.querySelector('.r9top')) wk.insertAdjacentHTML('beforeend', '<button class="secondary r9top" onclick="p9RekapOpen()">Presentasi</button>');
    var old = document.getElementById('p9RLegend'); if (old) old.remove();
    if (wk) wk.insertAdjacentHTML('afterend',
      '<div id="p9RLegend" class="hint noprint" style="margin:-4px 0 10px"><b style="background:var(--jr)"></b>Rutin &nbsp; <b style="background:var(--jn)"></b>Non-rutin &nbsp; <b style="background:var(--jo)"></b>Kegiatan lain</div>');
  }
  var _p9RW = p6RenderWeek;
  p6RenderWeek = function () { _p9RW(); rekapEnhance(); };

  /* Kirim ke WhatsApp: pakai tautan (tidak diblokir popup blocker) */
  p7WaBase = 'https://wa.me/?text=';
  p7WaOpen = function () {
    var a = document.createElement('a');
    a.href = p7WaBase + encodeURIComponent($('p7WaTxt').value);
    a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  };
})();
/* =====================================================================
 fixes.js — Presentasi Jadwal berupa GAMBAR (PNG) yang bisa diunduh, dibagikan,
 dan ditampilkan layar penuh. Jadwal RUTIN & NON-RUTIN dibedakan warna.
 Dimuat SETELAH skrip utama di index.html.
 ===================================================================== */
(function () {
  var FONT = 'Inter, "Segoe UI", Roboto, Arial, sans-serif';
  var STORE = 'sabs_jenis_jadwal';

  /* Kata kunci pada kolom TUJUAN yang dianggap jadwal RUTIN (bila belum ditandai manual).
     Ubah sesuai kebutuhan. */
  var RUTIN_KW = /(antar|jemput|pengantaran|penjemputan|\bles\b|shuttle|rutin)/i;

  var PAL = {
    dark:  { bg: '#0f1420', panel: '#171d2c', hdr: '#202941', text: '#eef2fa', muted: '#9aa7c0', line: '#2b3654',
             rutin: '#38bdf8', non: '#fb923c', oth: '#a78bfa', on: '#0b1220', today: '#6d8cff' },
    light: { bg: '#ffffff', panel: '#f1f4fa', hdr: '#e1e7f3', text: '#111827', muted: '#586277', line: '#d3dae8',
             rutin: '#0284c7', non: '#ea580c', oth: '#7c3aed', on: '#ffffff', today: '#3b5bdb' }
  };

  var P9 = { mode: 'week', days: [], rows: [], items: [], theme: 'dark', cv: null, url: '' };

  /* Warna jenis jadwal di papan Jadwal: biru = Rutin, oranye = Non-rutin */
  (function () {
    if (document.getElementById('fase9css')) return;
    var st = document.createElement('style');
    st.id = 'fase9css';
    st.textContent =
      ':root{--jr:#0284c7;--jn:#ea580c;--jo:#7c3aed}[data-theme=dark]{--jr:#38bdf8;--jn:#fb923c;--jo:#a78bfa}' +
      '.rkd.jr{border-left:4px solid var(--jr);padding-left:8px}' +
      '.rkd.jn{border-left:4px solid var(--jn);padding-left:8px}' +
      '.rkd.jo{border-left:4px solid var(--jo);padding-left:8px}' +
      '.tk.jr,.tk.jn{color:var(--text)}' +
      '.tk.jr{background:color-mix(in srgb,var(--jr) 20%,transparent);border-left:5px solid var(--jr)}' +
      '.tk.jn{background:color-mix(in srgb,var(--jn) 20%,transparent);border-left:5px solid var(--jn)}' +
      '.tk.jr.BERJALAN,.tk.jn.BERJALAN{outline:2px solid var(--amber)}' +
      '.tk.jr.SELESAI,.tk.jn.SELESAI{opacity:.65}' +
      '.tk.jr.BATAL,.tk.jn.BATAL{opacity:.5}' +
      '.lrow.jr{border-left:4px solid var(--jr);padding-left:8px}' +
      '.lrow.jn{border-left:4px solid var(--jn);padding-left:8px}' +
      '#p9Legend b,#p9RLegend b{display:inline-block;width:12px;height:12px;border-radius:4px;vertical-align:-1px;margin-right:4px}';
    document.head.appendChild(st);
  })();

  /* ---------- Penanda rutin / non-rutin ---------- */
  function loadMap() { try { return JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (e) { return {}; } }
  function saveMap(m) { try { localStorage.setItem(STORE, JSON.stringify(m)); } catch (e) {} }
  function keyOf(r) {
    return String(r.ID || r.ID_JADWAL || r.id || [String(r.TANGGAL).slice(0, 10), r.JAM_MULAI, r.NO_POLISI].join('|'));
  }
  function isRutin(r) {
    var j = String(r.JENIS || '').toUpperCase().trim();          // 1) kolom JENIS di spreadsheet (sinkron di semua perangkat)
    if (j) return j.charAt(0) === 'R';
    var m = loadMap()[keyOf(r)];                                 // 2) tanda lokal (hanya bila server belum diperbarui)
    if (m) return m === 'R';
    return RUTIN_KW.test(String(r.TUJUAN || ''));                // 3) tebakan dari kata kunci pada Tujuan
  }

  /* ---------- Data ---------- */
  function dayRows(rows, x) {
    return rows.filter(function (r) { return String(r.TANGGAL).slice(0, 10) === x && r.STATUS !== 'BATAL'; })
      .sort(function (a, b) { return String(a.JAM_MULAI).localeCompare(String(b.JAM_MULAI)); });
  }
  function title() {
    if (P9.mode === 'today') return 'Jadwal hari ini · ' + fx4Label(P9.days[0]);
    if (P9.mode === 'tomorrow') return 'Jadwal besok · ' + fx4Label(P9.days[0]);
    return 'Jadwal minggu ' + fDate(P9.days[0]) + ' – ' + fDate(P9.days[P9.days.length - 1]);
  }
  function collect() {
    P9.items = [];
    P9.days.forEach(function (x) { dayRows(P9.rows, x).forEach(function (r) { P9.items.push(r); }); });
  }
  function counts() {
    var n = { R: 0, N: 0 };
    P9.items.forEach(function (r) { if (isRutin(r)) n.R++; else n.N++; });
    return n;
  }

  /* ---------- Menggambar PNG ---------- */
  function hexA(h, a) { var n = parseInt(h.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function wrap(c, text, maxW, maxLines) {
    var words = String(text || '').split(/\s+/).filter(Boolean), lines = [], cur = '';
    words.forEach(function (w) {
      var t = cur ? cur + ' ' + w : w;
      if (c.measureText(t).width <= maxW) { cur = t; return; }
      if (cur) lines.push(cur);
      while (c.measureText(w).width > maxW && w.length > 1) {
        var i = w.length; while (i > 1 && c.measureText(w.slice(0, i)).width > maxW) i--;
        lines.push(w.slice(0, i)); w = w.slice(i);
      }
      cur = w;
    });
    if (cur) lines.push(cur);
    if (maxLines && lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      var l = lines[maxLines - 1];
      while (l.length > 1 && c.measureText(l + '…').width > maxW) l = l.slice(0, -1);
      lines[maxLines - 1] = l + '…';
    }
    return lines;
  }

  function build() {
    var ready = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    return ready.then(function () {
      var T = PAL[P9.theme], W = 1920, PAD = 48, GAP = 16, N = P9.days.length;
      var colW = Math.min(Math.floor((W - 2 * PAD - GAP * (N - 1)) / N), 640);
      var k = colW >= 400 ? 1.35 : 1;
      var x0 = Math.round((W - (colW * N + GAP * (N - 1))) / 2);
      var s = (typeof S !== 'undefined' && S.settings) || {};
      var todayStr = (typeof S !== 'undefined' && S.wk && S.wk.today) || '';
      var m = document.createElement('canvas').getContext('2d');
      function F(w, sz) { return w + ' ' + Math.round(sz * k) + 'px ' + FONT; }
      function FH(w, sz) { return w + ' ' + sz + 'px ' + FONT; }

      /* ukur semua kartu */
      var iw = colW - Math.round(28 * k) - 6, maxCol = 0;
      var cols = P9.days.map(function (x) {
        var y = 0;
        var cards = dayRows(P9.rows, x).map(function (r) {
          m.font = F('700', 19); var veh = wrap(m, (r.NAMA_KENDARAAN || '') + ' · ' + (r.NO_POLISI || ''), iw, 2);
          m.font = F('400', 16); var drv = wrap(m, 'Driver: ' + (r.NAMA_DRIVER || '-'), iw, 2);
          m.font = F('500', 19); var tj = wrap(m, r.TUJUAN || '', iw, 4);
          m.font = F('400', 16); var pn = r.PENUMPANG ? wrap(m, 'Penumpang: ' + r.PENUMPANG, iw, 2) : [];
          var h = Math.round((12 + 28 + 26 + 4 + veh.length * 24 + drv.length * 21 + 4 + tj.length * 24 +
            (pn.length ? 4 + pn.length * 21 : 0) + 12) * k);
          var c = { r: r, veh: veh, drv: drv, tj: tj, pn: pn, h: h, y: y };
          y += h + Math.round(10 * k);
          return c;
        });
        maxCol = Math.max(maxCol, y);
        return { x: x, cards: cards };
      });

      var DH = Math.round(54 * k), colTop = PAD + 170;
      var emptyH = Math.round(60 * k);
      var colH = DH + 12 + Math.max(maxCol, emptyH) + 8;
      var H = Math.max(1080, colTop + colH + 70);

      var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      var c = cv.getContext('2d'); c.textBaseline = 'top';
      c.fillStyle = T.bg; c.fillRect(0, 0, W, H);

      /* header */
      c.fillStyle = T.muted; c.font = FH('600', 24);
      c.fillText((s.LEMBAGA ? s.LEMBAGA + (s.BIDANG ? ' · ' + s.BIDANG : '') : 'SABS Kendaraan'), PAD, PAD);
      c.fillStyle = T.text; c.font = FH('800', 52); c.fillText('JADWAL KENDARAAN & DRIVER', PAD, PAD + 34);
      c.fillStyle = T.muted; c.font = FH('500', 28); c.fillText(title(), PAD, PAD + 100);

      /* legenda */
      var n = counts(), lg = [['Non-rutin', n.N, T.non], ['Rutin', n.R, T.rutin]], rx = W - PAD;
      c.font = FH('700', 26);
      lg.forEach(function (it) {
        var label = it[0] + ' (' + it[1] + ')', tw = c.measureText(label).width;
        c.fillStyle = T.text; c.textAlign = 'right'; c.fillText(label, rx, PAD + 40);
        c.fillStyle = it[2]; rr(c, rx - tw - 34, PAD + 40, 24, 24, 7); c.fill();
        c.textAlign = 'left'; rx -= tw + 34 + 28;
      });

      /* kolom hari */
      cols.forEach(function (col, i) {
        var cx = x0 + i * (colW + GAP), isToday = col.x === todayStr;
        c.fillStyle = T.panel; rr(c, cx, colTop, colW, H - colTop - 70, 16); c.fill();
        c.fillStyle = isToday ? hexA(T.today, 0.35) : T.hdr; rr(c, cx, colTop, colW, DH, 16); c.fill();
        c.fillStyle = T.text; c.font = F('800', 20); c.textAlign = 'center';
        var lab = fx4Label(col.x); while (c.measureText(lab).width > colW - 16 && lab.length > 6) lab = lab.slice(0, -1);
        c.fillText(lab, cx + colW / 2, colTop + (DH - Math.round(20 * k)) / 2 - 1);
        c.textAlign = 'left';

        if (!col.cards.length) {
          c.fillStyle = T.muted; c.font = F('500', 17); c.textAlign = 'center';
          c.fillText('Tidak ada tugas', cx + colW / 2, colTop + DH + 24); c.textAlign = 'left';
        }
        col.cards.forEach(function (cd) {
          var r = cd.r, ru = isRutin(r), col2 = ru ? T.rutin : T.non;
          var px = cx + 8, pw = colW - 16, py = colTop + DH + 12 + cd.y, tx = px + 6 + Math.round(14 * k), yy = py + Math.round(12 * k);
          c.fillStyle = T.bg; rr(c, px, py, pw, cd.h, 12); c.fill();
          c.fillStyle = hexA(col2, 0.16); rr(c, px, py, pw, cd.h, 12); c.fill();
          c.fillStyle = col2; rr(c, px, py, 8, cd.h, 4); c.fill();

          c.fillStyle = T.text; c.font = F('800', 22);
          c.fillText((r.JAM_MULAI || '') + '–' + (r.JAM_SELESAI || ''), tx, yy); yy += Math.round(28 * k);

          var lbl = ru ? 'RUTIN' : 'NON-RUTIN'; c.font = F('800', 12.5);
          var lw = c.measureText(lbl).width + Math.round(18 * k), lh = Math.round(20 * k);
          c.fillStyle = col2; rr(c, tx, yy, lw, lh, lh / 2); c.fill();
          c.fillStyle = T.on; c.fillText(lbl, tx + Math.round(9 * k), yy + Math.round(3.5 * k));
          if (r.STATUS) {
            c.fillStyle = T.muted; c.font = F('600', 13.5); c.textAlign = 'right';
            c.fillText(String(r.STATUS), px + pw - Math.round(12 * k), yy + Math.round(3 * k)); c.textAlign = 'left';
          }
          yy += Math.round(26 * k) + Math.round(4 * k);

          c.fillStyle = T.text; c.font = F('700', 19);
          cd.veh.forEach(function (l) { c.fillText(l, tx, yy); yy += Math.round(24 * k); });
          c.fillStyle = T.muted; c.font = F('400', 16);
          cd.drv.forEach(function (l) { c.fillText(l, tx, yy); yy += Math.round(21 * k); });
          yy += Math.round(4 * k);
          c.fillStyle = T.text; c.font = F('500', 19);
          cd.tj.forEach(function (l) { c.fillText(l, tx, yy); yy += Math.round(24 * k); });
          if (cd.pn.length) {
            yy += Math.round(4 * k); c.fillStyle = T.muted; c.font = F('400', 16);
            cd.pn.forEach(function (l) { c.fillText(l, tx, yy); yy += Math.round(21 * k); });
          }
        });
      });

      /* footer */
      c.fillStyle = T.muted; c.font = FH('500', 18);
      c.fillText('Dibuat ' + new Date().toLocaleString('id-ID') + ' · SABS Kendaraan', PAD, H - 44);

      P9.cv = cv; P9.url = cv.toDataURL('image/png');
    });
  }

  /* ---------- Teks (WhatsApp) ---------- */
  function textOf() {
    var s = S.settings || {};
    var t = '🚗 *JADWAL KENDARAAN*\n' + (s.LEMBAGA ? '🏫 ' + s.LEMBAGA + (s.BIDANG ? ' · ' + s.BIDANG : '') + '\n' : '');
    P9.days.forEach(function (x) {
      var L = dayRows(P9.rows, x);
      t += '\n📅 *' + fx4Label(x) + '*\n' + WA_LINE + '\n';
      t += L.length ? L.map(function (r, i) { return (isRutin(r) ? '🔵 ' : '🟠 ') + p7WaBlock(r, i + 1, false); }).join('\n') : '_Tidak ada tugas._\n';
    });
    return t + '\n🔵 Rutin · 🟠 Non-rutin\n' + WA_PENUTUP;
  }

  /* ---------- Modal ---------- */
  function listHtml() {
    var T = PAL[P9.theme];
    return P9.items.map(function (r, i) {
      var ru = isRutin(r), col = ru ? T.rutin : T.non, d = String(r.TANGGAL).slice(0, 10);
      return '<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;padding:6px 0;border-bottom:1px solid rgba(128,128,128,.2)">' +
        '<div style="min-width:0;font-size:13px"><b>' + esc(d.slice(8, 10) + '/' + d.slice(5, 7)) + ' ' + esc(r.JAM_MULAI) + '</b> · ' + esc(r.TUJUAN) + '</div>' +
        '<button class="secondary" style="flex:none;border-color:' + col + ';color:' + col + '" onclick="p9Jenis(' + i + ')">' + (ru ? 'Rutin' : 'Non-rutin') + '</button></div>';
    }).join('') || '<div class="hint">Tidak ada tugas.</div>';
  }
  function redraw() {
    build().then(function () {
      var im = document.getElementById('p9Img'); if (im) im.src = P9.url;
      var l = document.getElementById('p9List'); if (l) l.innerHTML = listHtml();
      var lg = document.getElementById('p9Leg');
      if (lg) { var n = counts(), T = PAL[P9.theme];
        lg.innerHTML = '<span style="color:' + T.rutin + '">■</span> Rutin (' + n.R + ') &nbsp; <span style="color:' + T.non + '">■</span> Non-rutin (' + n.N + ')'; }
    });
  }
  function render() {
    var tab = function (m, l) { return '<button class="secondary ' + (P9.mode === m ? 'on' : '') + '" onclick="p9Open(\'' + m + '\')">' + l + '</button>'; };
    openModal('Presentasi Jadwal',
      '<div class="tabs">' + tab('today', 'Hari ini') + tab('tomorrow', 'Besok') + tab('week', 'Minggu') + '</div>' +
      '<div class="hint" style="margin:0 0 6px"><b>' + esc(title()) + '</b> &nbsp; <span id="p9Leg"></span></div>' +
      '<img id="p9Img" alt="Gambar jadwal" style="width:100%;display:block;border-radius:12px;border:1px solid rgba(128,128,128,.3);min-height:120px">' +
      '<div class="toolbar" style="margin-top:14px;flex-wrap:wrap">' +
      '<button class="primary" onclick="p9Download()">Unduh Gambar</button>' +
      '<button class="secondary" onclick="p9Full()">Layar Penuh</button>' +
      '<button class="secondary" onclick="p9Share()">Bagikan</button>' +
      '<button class="secondary" onclick="p9Copy()">' + I('copy') + ' Salin teks</button>' +
      '<button class="secondary" onclick="p9Print()">' + I('print') + ' Cetak / PDF</button>' +
      '<button class="secondary" onclick="p9Theme()">Tema gelap/terang</button></div>' +
      '<details style="margin-top:14px"><summary style="cursor:pointer"><b>Atur jenis Rutin / Non-rutin</b></summary>' +
      '<div class="hint" style="margin:6px 0">Ketuk tombol di kanan untuk mengganti. Perubahan tersimpan di spreadsheet dan berlaku di semua perangkat.</div>' +
      '<div id="p9List"></div></details>');
    redraw();
  }

  window.p9Open = async function (mode) {
    var wk = S.wk;
    if (!wk) { toast('Buka menu Jadwal dulu.', 'warn'); return; }
    P9.mode = mode;
    if (mode === 'today') { P9.days = [wk.today]; P9.rows = wk.hariIni || []; }
    else if (mode === 'tomorrow') {
      var tm = fx4Add(wk.today, 1), d = await call('apiWeek', tm);
      if (!d) return;
      P9.days = [tm]; P9.rows = d.rows;
    } else {
      P9.days = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return fx4Add(wk.from, i); });
      P9.rows = wk.rows;
    }
    collect();
    render();
  };
  function applyJenis(id, jenis) {
    [].concat(P9.rows || [], P9.items || [], (S.wk && S.wk.rows) || [], (S.wk && S.wk.hariIni) || []).forEach(function (x) {
      if (x && x.ID_JADWAL === id) x.JENIS = jenis;
    });
    if (S.rkw) S.rkw.drivers.forEach(function (d) {
      d.days.forEach(function (dy) { dy.tasks.forEach(function (t) { if (t.id === id) t.jenis = jenis; }); });
    });
  }
  window.p9Jenis = async function (i) {
    var r = P9.items[i]; if (!r) return;
    var ru = !isRutin(r), jenis = ru ? 'RUTIN' : 'NON-RUTIN';
    var ok = await api('apiSetJenis', S.token, { ids: [r.ID_JADWAL], jenis: jenis }).then(function () { return true; }, function () { return false; });
    if (ok) {
      applyJenis(r.ID_JADWAL, jenis);
    } else if (!String(r.JENIS || '').trim()) {
      var m = loadMap(); m[keyOf(r)] = ru ? 'R' : 'N'; saveMap(m);
      toast('Tersimpan di perangkat ini saja. Perbarui Code.gs (Fase9) agar tersimpan di server.', 'warn');
    } else {
      toast('Gagal menyimpan jenis jadwal. Coba lagi.', 'err');
      return;
    }
    tintBoard();
    redraw();
  };
  window.p9Theme = function () { P9.theme = P9.theme === 'dark' ? 'light' : 'dark'; redraw(); };
  window.p9Download = function () {
    if (!P9.cv) return;
    P9.cv.toBlob(function (b) {
      var a = document.createElement('a'), u = URL.createObjectURL(b);
      a.href = u;
      a.download = 'jadwal-kendaraan-' + P9.days[0] + (P9.days.length > 1 ? '_sd_' + P9.days[P9.days.length - 1] : '') + '.png';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
      toast('Gambar diunduh.');
    }, 'image/png');
  };
  window.p9Share = function () {
    if (!P9.cv) return;
    P9.cv.toBlob(function (b) {
      var f = new File([b], 'jadwal-kendaraan.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: 'Jadwal Kendaraan', text: title() }).catch(function () {});
      else window.p9Download();
    }, 'image/png');
  };
  function openFull(url, bg) {
    var o = document.createElement('div');
    o.style.cssText = 'position:fixed;inset:0;z-index:99999;overflow:auto;cursor:zoom-out;background:' + bg;
    var im = new Image(); im.src = url; im.style.cssText = 'width:100%;height:auto;display:block';
    o.appendChild(im);
    function close() {
      document.removeEventListener('keydown', onKey);
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
      o.remove();
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    o.onclick = close;
    o.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(o);
    if (o.requestFullscreen) o.requestFullscreen().catch(function () {});
  }
  window.p9Full = function () { if (P9.url) openFull(P9.url, PAL[P9.theme].bg); };
  window.p9Copy = function () {
    var t = textOf();
    var done = function () { toast('Jadwal disalin. Tempel di WhatsApp.'); };
    var fallback = function () {
      var ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('Gagal menyalin.', 'err'); }
      ta.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, fallback); else fallback();
  };
  window.p9Print = function () {
    var s = S.settings || {}, T = PAL.light, n = counts();
    var h = '<div class="paper"><div class="center"><b>' + esc(s.LEMBAGA || '') + '</b></div><h2>JADWAL KENDARAAN &amp; DRIVER</h2><div class="center">' + esc(title()) + '</div>' +
      '<div class="center" style="margin:6px 0"><span style="color:' + T.rutin + '">■</span> Rutin (' + n.R + ') &nbsp; <span style="color:' + T.non + '">■</span> Non-rutin (' + n.N + ')</div>';
    P9.days.forEach(function (x) {
      var L = dayRows(P9.rows, x);
      h += '<h4>' + fx4Label(x) + '</h4><table><thead><tr><th>Jam</th><th>Kendaraan</th><th>Driver</th><th>Tujuan</th><th>Penumpang</th></tr></thead><tbody>' +
        (L.map(function (r) {
          var ru = isRutin(r), col = ru ? T.rutin : T.non;
          return '<tr><td style="border-left:6px solid ' + col + '">' + esc(r.JAM_MULAI) + '–' + esc(r.JAM_SELESAI) + '<br><small style="color:' + col + '"><b>' + (ru ? 'RUTIN' : 'NON-RUTIN') + '</b></small></td><td>' +
            esc(r.NAMA_KENDARAAN) + '<br><small>' + esc(r.NO_POLISI) + '</small></td><td>' + esc(r.NAMA_DRIVER) + '</td><td>' + esc(r.TUJUAN) + '</td><td>' + esc(r.PENUMPANG || '') + '</td></tr>';
        }).join('') || '<tr><td colspan="5">—</td></tr>') + '</tbody></table>';
    });
    window._rcpt = h + '</div>';
    closeModal();
    setTimeout(printRcpt, 150);
  };

  /* ---------- Warna rutin / non-rutin di papan Jadwal ---------- */
  function tintBoard() {
    var root = document.getElementById('p-papan');
    if (!root || !S.wk) return;
    var all = (S.wk.rows || []).concat(S.wk.hariIni || []), byId = {};
    all.forEach(function (r) { byId[r.ID_JADWAL] = r; });

    root.querySelectorAll('button.tk').forEach(function (b) {
      var m = (b.getAttribute('onclick') || '').match(/schedModal\('([^']+)'/);
      var r = m && byId[m[1]];
      if (!r) return;
      b.classList.remove('jr', 'jn');
      b.classList.add(isRutin(r) ? 'jr' : 'jn');
    });

    var pan = null;
    root.querySelectorAll('.panel > h3').forEach(function (h) { if (/^Hari ini/.test(h.textContent)) pan = h.parentNode; });
    if (pan) {
      var hi = (S.wk.hariIni || []).filter(function (r) { return r.STATUS !== 'BATAL'; });
      pan.querySelectorAll('.lrow').forEach(function (el, i) {
        var r = hi[i]; if (!r) return;
        el.classList.remove('jr', 'jn');
        el.classList.add(isRutin(r) ? 'jr' : 'jn');
      });
    }

    var old = document.getElementById('p9Legend'); if (old) old.remove();
    var wk = root.querySelector('.wk');
    if (wk) {
      var n = { R: 0, N: 0 };
      (S.wk.rows || []).forEach(function (r) { if (r.STATUS === 'BATAL') return; if (isRutin(r)) n.R++; else n.N++; });
      wk.insertAdjacentHTML('afterend',
        '<div id="p9Legend" class="hint" style="margin:-4px 0 10px"><b style="background:var(--jr)"></b>Rutin (' + n.R +
        ') &nbsp; <b style="background:var(--jn)"></b>Non-rutin (' + n.N + ') minggu ini</div>');
    }
  }

  /* Pilihan Jenis di form tambah / ubah jadwal */
  var _p9SM = schedModal;
  schedModal = function (id, tgl, vid) {
    _p9SM(id, tgl, vid);
    var form = document.getElementById('schForm');
    var grid = form && form.querySelector('.formgrid');
    if (!grid) return;
    var r = null;
    if (id && S.wk) r = (S.wk.rows || []).concat(S.wk.hariIni || []).find(function (x) { return x.ID_JADWAL === id; });
    var cur = r ? (isRutin(r) ? 'RUTIN' : 'NON-RUTIN') : 'NON-RUTIN';
    grid.insertAdjacentHTML('beforeend',
      '<div class="field" style="grid-column:1/-1"><label>Jenis jadwal</label><select name="jenis">' +
      '<option value="RUTIN"' + (cur === 'RUTIN' ? ' selected' : '') + '>Rutin (berulang, mis. antar-jemput harian)</option>' +
      '<option value="NON-RUTIN"' + (cur === 'NON-RUTIN' ? ' selected' : '') + '>Non-rutin (sekali / khusus)</option></select></div>');
    form.addEventListener('change', function (e) {
      if (e.target && e.target.name === 'ulang' && e.target.checked && form.elements['jenis']) form.elements['jenis'].value = 'RUTIN';
    });
  };

  /* Tombol "Cetak" di menu Jadwal -> Presentasi */
  printPapan = function () { window.p9Open('week'); };
  var _p9RP = renderPapan;
  renderPapan = function () {
    _p9RP();
    var b = document.querySelector('#p-papan button[onclick="printPapan()"]');
    if (b) b.innerHTML = I('print') + ' Presentasi';
    tintBoard();
  };

  /* =====================================================================
     REKAP DRIVER — gambar presentasi kegiatan per driver (1 minggu) + foto driver
     ===================================================================== */
  var R9 = { driverId: '', theme: 'dark', cv: null, url: '', photos: {}, items: [] };

  function isRutinT(t) { return isRutin({ ID_JADWAL: t.id, JENIS: t.jenis, TUJUAN: t.tujuan }); }
  function r9Driver() {
    return S.rkw ? S.rkw.drivers.filter(function (d) { return d.id === R9.driverId; })[0] : null;
  }
  function r9Collect(x) {
    R9.items = [];
    x.days.forEach(function (dy) { dy.tasks.forEach(function (t) { R9.items.push({ tanggal: dy.tanggal, t: t }); }); });
  }
  function r9Counts(x) {
    var n = { R: 0, N: 0, O: 0, S: 0, T: 0 };
    x.days.forEach(function (dy) {
      dy.tasks.forEach(function (t) { n.T++; if (isRutinT(t)) n.R++; else n.N++; if (t.status === 'SELESAI') n.S++; });
      n.O += dy.others.length;
    });
    return n;
  }
  function r9Slug(s) { return String(s || 'driver').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'driver'; }
  function r9File(x) { return 'rekap-' + r9Slug(x.nama) + '-' + S.rkw.from + '_sd_' + S.rkw.to + '.png'; }
  function r9Status(t) {
    if (t.status === 'SELESAI') return t.verif === 'MENUNGGU' ? 'Menunggu' : 'Terverifikasi';
    if (t.status === 'BERJALAN') return 'Berjalan';
    return 'Terjadwal';
  }
  function loadImg(src) {
    return new Promise(function (ok) {
      if (!src) return ok(null);
      var im = new Image();
      im.onload = function () { ok(im); };
      im.onerror = function () { ok(null); };
      im.src = src;
    });
  }
  /* Foto driver diambil lewat server (data URL) agar canvas tidak "tercemar" dan PNG bisa diunduh */
  function ensurePhotos(ids) {
    var need = ids.filter(function (id) { return !(id in R9.photos); });
    if (!need.length) return Promise.resolve();
    return api('apiDriverPhotos', S.token, need).then(
      function (m) { need.forEach(function (id) { R9.photos[id] = (m && m[id]) || ''; }); },
      function () { need.forEach(function (id) { R9.photos[id] = ''; }); }
    );
  }

  function buildRekap(x) {
    var ready = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    return Promise.all([ready, ensurePhotos([x.id])])
      .then(function () { return loadImg(R9.photos[x.id]); })
      .then(function (photo) {
        var T = PAL[R9.theme], W = 1920, PAD = 48, GAP = 16, N = x.days.length;
        var colW = Math.floor((W - 2 * PAD - GAP * (N - 1)) / N), iw = colW - 28 - 6;
        var s = S.settings || {}, todayStr = (S.rkw && S.rkw.today) || '';
        var m = document.createElement('canvas').getContext('2d');
        function F(w, sz) { return w + ' ' + sz + 'px ' + FONT; }
        function FH(w, sz) { return w + ' ' + sz + 'px ' + FONT; }

        /* ukur kartu */
        var maxCol = 0;
        var cols = x.days.map(function (dy) {
          var y = 0, cards = [];
          dy.tasks.forEach(function (t) {
            m.font = F('700', 19); var veh = wrap(m, (t.kendaraan || '') + ' · ' + (t.plat || ''), iw, 2);
            m.font = F('500', 19); var tj = wrap(m, t.tujuan || '', iw, 4);
            var real = t.jamKeluar ? 1 : 0;
            var h = 12 + 28 + 26 + 4 + (real ? 22 : 0) + veh.length * 24 + 4 + tj.length * 24 + 12;
            cards.push({ kind: 't', t: t, veh: veh, tj: tj, real: real, h: h, y: y });
            y += h + 10;
          });
          dy.others.forEach(function (o) {
            m.font = F('800', 20); var ttl = wrap(m, o.jenis || '', iw, 1);
            m.font = F('500', 18); var ket = wrap(m, o.ket || '', iw, 4);
            var jam = (o.mulai || o.selesai) ? 1 : 0;
            var h = 12 + 30 + (jam ? 22 : 0) + ket.length * 23 + 12;
            cards.push({ kind: 'o', o: o, ttl: ttl, ket: ket, jam: jam, h: h, y: y });
            y += h + 10;
          });
          maxCol = Math.max(maxCol, y);
          return { dy: dy, cards: cards };
        });

        var colTop = PAD + 200, DH = 54;
        var H = Math.max(1080, colTop + DH + 12 + Math.max(maxCol, 60) + 8 + 70);
        var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        var c = cv.getContext('2d'); c.textBaseline = 'top';
        c.fillStyle = T.bg; c.fillRect(0, 0, W, H);

        /* foto driver (lingkaran) */
        var R = 80, cx0 = PAD + R, cy0 = PAD + R + 6;
        c.save(); c.beginPath(); c.arc(cx0, cy0, R, 0, Math.PI * 2); c.closePath(); c.clip();
        if (photo) {
          var sc = Math.max(2 * R / photo.width, 2 * R / photo.height), dw = photo.width * sc, dh = photo.height * sc;
          c.drawImage(photo, cx0 - dw / 2, cy0 - dh / 2, dw, dh);
        } else {
          c.fillStyle = hexA(T.today, 0.35); c.fillRect(cx0 - R, cy0 - R, 2 * R, 2 * R);
          var ini = String(x.nama || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
          c.fillStyle = T.text; c.font = FH('800', 64); c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(ini, cx0, cy0 + 3); c.textAlign = 'left'; c.textBaseline = 'top';
        }
        c.restore();
        c.beginPath(); c.arc(cx0, cy0, R, 0, Math.PI * 2); c.lineWidth = 6; c.strokeStyle = T.today; c.stroke();

        /* teks header */
        var tx = PAD + 2 * R + 36, nCount = r9Counts(x);
        c.fillStyle = T.muted; c.font = FH('600', 24);
        c.fillText(s.LEMBAGA ? s.LEMBAGA + (s.BIDANG ? ' · ' + s.BIDANG : '') : 'SABS Kendaraan', tx, PAD + 6);
        c.fillStyle = T.text; c.font = FH('800', 58);
        var nm = String(x.nama || ''); while (c.measureText(nm).width > 900 && nm.length > 4) nm = nm.slice(0, -1);
        c.fillText(nm === x.nama ? nm : nm + '…', tx, PAD + 38);
        c.fillStyle = T.muted; c.font = FH('500', 28);
        c.fillText('Rekap kegiatan · ' + fDate(S.rkw.from) + ' – ' + fDate(S.rkw.to), tx, PAD + 112);
        c.font = FH('500', 24);
        c.fillText(nCount.T + ' tugas · ' + nCount.S + ' selesai · ' + nCount.O + ' kegiatan lain', tx, PAD + 152);

        /* legenda */
        var lg = [['Kegiatan lain', nCount.O, T.oth], ['Non-rutin', nCount.N, T.non], ['Rutin', nCount.R, T.rutin]], rx = W - PAD;
        c.font = FH('700', 26);
        lg.forEach(function (it) {
          var label = it[0] + ' (' + it[1] + ')', tw = c.measureText(label).width;
          c.fillStyle = T.text; c.textAlign = 'right'; c.fillText(label, rx, PAD + 40);
          c.fillStyle = it[2]; rr(c, rx - tw - 34, PAD + 40, 24, 24, 7); c.fill();
          c.textAlign = 'left'; rx -= tw + 34 + 28;
        });

        /* kolom hari */
        cols.forEach(function (col, i) {
          var cx = PAD + i * (colW + GAP), isToday = col.dy.tanggal === todayStr;
          c.fillStyle = T.panel; rr(c, cx, colTop, colW, H - colTop - 70, 16); c.fill();
          c.fillStyle = isToday ? hexA(T.today, 0.35) : T.hdr; rr(c, cx, colTop, colW, DH, 16); c.fill();
          c.fillStyle = T.text; c.font = F('800', 20); c.textAlign = 'center';
          var lab = fx4Label(col.dy.tanggal); while (c.measureText(lab).width > colW - 16 && lab.length > 6) lab = lab.slice(0, -1);
          c.fillText(lab, cx + colW / 2, colTop + (DH - 20) / 2 - 1); c.textAlign = 'left';

          if (!col.cards.length) {
            c.fillStyle = T.muted; c.font = F('500', 17); c.textAlign = 'center';
            c.fillText('Kosong', cx + colW / 2, colTop + DH + 24); c.textAlign = 'left';
          }
          col.cards.forEach(function (cd) {
            var px = cx + 8, pw = colW - 16, py = colTop + DH + 12 + cd.y, tx2 = px + 6 + 14, yy = py + 12;
            var col2 = cd.kind === 'o' ? T.oth : (isRutinT(cd.t) ? T.rutin : T.non);
            c.fillStyle = T.bg; rr(c, px, py, pw, cd.h, 12); c.fill();
            c.fillStyle = hexA(col2, 0.16); rr(c, px, py, pw, cd.h, 12); c.fill();
            c.fillStyle = col2; rr(c, px, py, 8, cd.h, 4); c.fill();

            if (cd.kind === 't') {
              var t = cd.t;
              c.fillStyle = T.text; c.font = F('800', 22);
              c.fillText(String(t.jadwal || '').replace('-', '–'), tx2, yy); yy += 28;
              var lbl = isRutinT(t) ? 'RUTIN' : 'NON-RUTIN'; c.font = F('800', 12.5);
              var lw = c.measureText(lbl).width + 18;
              c.fillStyle = col2; rr(c, tx2, yy, lw, 20, 10); c.fill();
              c.fillStyle = T.on; c.fillText(lbl, tx2 + 9, yy + 3.5);
              c.fillStyle = T.muted; c.font = F('600', 13.5); c.textAlign = 'right';
              c.fillText(r9Status(t), px + pw - 12, yy + 3); c.textAlign = 'left';
              yy += 30;
              c.fillStyle = T.text; c.font = F('700', 19);
              cd.veh.forEach(function (l) { c.fillText(l, tx2, yy); yy += 24; });
              if (cd.real) {
                c.fillStyle = T.muted; c.font = F('500', 15);
                c.fillText('Realisasi ' + t.jamKeluar + '–' + (t.jamMasuk || '…'), tx2, yy + 2); yy += 22;
              }
              yy += 4; c.fillStyle = T.text; c.font = F('500', 19);
              cd.tj.forEach(function (l) { c.fillText(l, tx2, yy); yy += 24; });
            } else {
              var o = cd.o;
              c.fillStyle = T.text; c.font = F('800', 20);
              c.fillText(cd.ttl[0] || '', tx2, yy); yy += 30;
              if (cd.jam) {
                c.fillStyle = T.muted; c.font = F('500', 15);
                c.fillText((o.mulai || '') + (o.selesai ? '–' + o.selesai : ''), tx2, yy + 2); yy += 22;
              }
              c.fillStyle = T.muted; c.font = F('500', 18);
              cd.ket.forEach(function (l) { c.fillText(l, tx2, yy); yy += 23; });
            }
          });
        });

        c.fillStyle = T.muted; c.font = FH('500', 18);
        c.fillText('Dibuat ' + new Date().toLocaleString('id-ID') + ' · SABS Kendaraan', PAD, H - 44);

        R9.cv = cv; R9.url = cv.toDataURL('image/png');
      });
  }

  /* ---------- Modal presentasi rekap ---------- */
  function r9ListHtml() {
    var T = PAL[R9.theme];
    return R9.items.map(function (it, i) {
      var ru = isRutinT(it.t), col = ru ? T.rutin : T.non, d = String(it.tanggal);
      return '<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;padding:6px 0;border-bottom:1px solid rgba(128,128,128,.2)">' +
        '<div style="min-width:0;font-size:13px"><b>' + esc(d.slice(8, 10) + '/' + d.slice(5, 7)) + ' ' + esc(String(it.t.jadwal).slice(0, 5)) + '</b> · ' + esc(it.t.tujuan) + '</div>' +
        '<button class="secondary" style="flex:none;border-color:' + col + ';color:' + col + '" onclick="r9Jenis(' + i + ')">' + (ru ? 'Rutin' : 'Non-rutin') + '</button></div>';
    }).join('') || '<div class="hint">Tidak ada tugas terjadwal minggu ini.</div>';
  }
  function r9Redraw() {
    var x = r9Driver();
    if (!x) return Promise.resolve();
    r9Collect(x);
    return buildRekap(x).then(function () {
      var im = document.getElementById('r9Img'); if (im) im.src = R9.url;
      var l = document.getElementById('r9List'); if (l) l.innerHTML = r9ListHtml();
      var lg = document.getElementById('r9Leg');
      if (lg) {
        var n = r9Counts(x), T = PAL[R9.theme];
        lg.innerHTML = '<span style="color:' + T.rutin + '">■</span> Rutin (' + n.R + ') &nbsp; <span style="color:' + T.non + '">■</span> Non-rutin (' + n.N +
          ') &nbsp; <span style="color:' + T.oth + '">■</span> Kegiatan lain (' + n.O + ')';
      }
      var nt = document.getElementById('r9Note');
      if (nt) nt.textContent = !x.foto ? 'Driver ini belum punya foto. Tambahkan di menu Data Driver.' :
        (!R9.photos[x.id] ? 'Foto belum dapat dimuat ke gambar (perbarui Code.gs Fase10). Sementara memakai inisial.' : '');
    });
  }
  window.p9RekapOpen = function (id) {
    if (!S.rkw || !S.rkw.drivers.length) { toast('Buka menu Rekap Driver dulu.', 'warn'); return; }
    if (id) R9.driverId = id;
    if (!r9Driver()) R9.driverId = S.rkw.drivers[0].id;
    var opts9 = S.rkw.drivers.map(function (d) {
      return '<option value="' + esc(d.id) + '"' + (d.id === R9.driverId ? ' selected' : '') + '>' + esc(d.nama) + '</option>';
    }).join('');
    openModal('Presentasi Rekap Driver',
      '<div class="field"><label>Driver</label><select id="r9Sel" onchange="r9Pick(this.value)">' + opts9 + '</select></div>' +
      '<div class="hint" style="margin:0 0 6px"><b>Minggu ' + esc(fDate(S.rkw.from)) + ' – ' + esc(fDate(S.rkw.to)) + '</b> &nbsp; <span id="r9Leg"></span></div>' +
      '<img id="r9Img" alt="Gambar rekap driver" style="width:100%;display:block;border-radius:12px;border:1px solid rgba(128,128,128,.3);min-height:120px">' +
      '<div class="hint" id="r9Note" style="margin-top:6px"></div>' +
      '<div class="toolbar" style="margin-top:12px;flex-wrap:wrap">' +
      '<button class="primary" onclick="r9Download()">Unduh Gambar</button>' +
      '<button class="secondary" onclick="r9Full()">Layar Penuh</button>' +
      '<button class="secondary" onclick="r9Share()">Bagikan</button>' +
      '<button class="secondary" onclick="r9All()">Unduh semua driver</button>' +
      '<button class="secondary" onclick="r9Theme()">Tema gelap/terang</button></div>' +
      '<details style="margin-top:14px"><summary style="cursor:pointer"><b>Atur jenis Rutin / Non-rutin</b></summary>' +
      '<div class="hint" style="margin:6px 0">Ketuk tombol di kanan untuk mengganti. Berlaku di semua perangkat.</div>' +
      '<div id="r9List"></div></details>');
    r9Redraw();
  };
  window.r9Pick = function (id) { R9.driverId = id; r9Redraw(); };
  window.r9Theme = function () { R9.theme = R9.theme === 'dark' ? 'light' : 'dark'; r9Redraw(); };
  window.r9Full = function () { if (R9.url) openFull(R9.url, PAL[R9.theme].bg); };

  function saveCanvas(cv, name) {
    return new Promise(function (ok) {
      cv.toBlob(function (b) {
        var a = document.createElement('a'), u = URL.createObjectURL(b);
        a.href = u; a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
        ok();
      }, 'image/png');
    });
  }
  window.r9Download = function () {
    var x = r9Driver(); if (!x || !R9.cv) return;
    saveCanvas(R9.cv, r9File(x)).then(function () { toast('Gambar diunduh.'); });
  };
  window.r9Share = function () {
    var x = r9Driver(); if (!x || !R9.cv) return;
    R9.cv.toBlob(function (b) {
      var f = new File([b], r9File(x), { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: 'Rekap ' + x.nama }).catch(function () {});
      else window.r9Download();
    }, 'image/png');
  };
  window.r9All = async function () {
    var cur = R9.driverId;
    var list = S.rkw.drivers.filter(function (d) { return d.days.some(function (dy) { return dy.tasks.length || dy.others.length; }); });
    if (!list.length) { toast('Tidak ada kegiatan untuk diunduh.', 'warn'); return; }
    loading(1);
    try {
      for (var i = 0; i < list.length; i++) {
        R9.driverId = list[i].id; r9Collect(list[i]);
        await buildRekap(list[i]);
        await saveCanvas(R9.cv, r9File(list[i]));
        await new Promise(function (r) { setTimeout(r, 500); });
      }
      toast(list.length + ' gambar diunduh.');
    } finally {
      loading(-1);
      R9.driverId = cur;
      r9Redraw();
    }
  };
  window.r9Jenis = async function (i) {
    var it = R9.items[i]; if (!it) return;
    var t = it.t, ru = !isRutinT(t), jenis = ru ? 'RUTIN' : 'NON-RUTIN';
    var ok = await api('apiSetJenis', S.token, { ids: [t.id], jenis: jenis }).then(function () { return true; }, function () { return false; });
    if (ok) {
      applyJenis(t.id, jenis);
    } else if (!String(t.jenis || '').trim()) {
      var mp = loadMap(); mp[keyOf({ ID_JADWAL: t.id })] = ru ? 'R' : 'N'; saveMap(mp);
      toast('Tersimpan di perangkat ini saja. Perbarui Code.gs (Fase9) agar tersimpan di server.', 'warn');
    } else {
      toast('Gagal menyimpan jenis jadwal. Coba lagi.', 'err');
      return;
    }
    tintRekap();
    r9Redraw();
  };

  /* ---------- Warna & tombol di halaman Rekap Driver ---------- */
  function tintRekap() {
    var root = document.getElementById('p-rekap');
    if (!root || !S.rkw) return;
    var panels = [].filter.call(root.querySelectorAll('.panel'), function (p) { return p.querySelector('table.rkt'); });
    S.rkw.drivers.forEach(function (x, pi) {
      var p = panels[pi]; if (!p) return;
      var rows = p.querySelectorAll('tbody tr');
      x.days.forEach(function (dy, di) {
        var tr = rows[di]; if (!tr) return;
        var els = tr.querySelectorAll('td[data-label="Kegiatan"] .rkd');
        dy.tasks.forEach(function (t, k) {
          var el = els[k]; if (!el) return;
          el.classList.remove('jr', 'jn', 'jo'); el.classList.add(isRutinT(t) ? 'jr' : 'jn');
        });
        dy.others.forEach(function (o, k) {
          var el = els[dy.tasks.length + k]; if (!el) return;
          el.classList.remove('jr', 'jn', 'jo'); el.classList.add('jo');
        });
      });
      var h = p.querySelector('.rkh');
      if (h && !h.querySelector('.r9btn')) {
        h.insertAdjacentHTML('beforeend', '<button class="secondary mini noprint r9btn" style="margin-left:auto" onclick="p9RekapOpen(\'' + esc(x.id) + '\')">Presentasi</button>');
      }
    });
  }
  function rekapEnhance() {
    var root = document.getElementById('p-rekap');
    if (!root) return;
    tintRekap();
    var wk = root.querySelector('.wk');
    if (wk && !wk.querySelector('.r9top')) wk.insertAdjacentHTML('beforeend', '<button class="secondary r9top" onclick="p9RekapOpen()">Presentasi</button>');
    var old = document.getElementById('p9RLegend'); if (old) old.remove();
    if (wk) wk.insertAdjacentHTML('afterend',
      '<div id="p9RLegend" class="hint noprint" style="margin:-4px 0 10px"><b style="background:var(--jr)"></b>Rutin &nbsp; <b style="background:var(--jn)"></b>Non-rutin &nbsp; <b style="background:var(--jo)"></b>Kegiatan lain</div>');
  }
  var _p9RW = p6RenderWeek;
  p6RenderWeek = function () { _p9RW(); rekapEnhance(); };

  /* Kirim ke WhatsApp: pakai tautan (tidak diblokir popup blocker) */
  p7WaBase = 'https://wa.me/?text=';
  p7WaOpen = function () {
    var a = document.createElement('a');
    a.href = p7WaBase + encodeURIComponent($('p7WaTxt').value);
    a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  };
})();
