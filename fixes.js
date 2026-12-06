/* =====================================================================
 fixes.js — Presentasi Jadwal yang andal di HP & PWA.
 Dimuat SETELAH skrip utama di index.html. Menggantikan tombol "Cetak" di menu Jadwal
 dengan tampilan presentasi (Hari ini / Besok / Minggu) + Bagikan, Salin, dan Cetak/PDF.
 ===================================================================== */
(function () {
  var P9 = { mode: 'week', days: [], rows: [] };

  function dayRows(rows, x) {
    return rows.filter(function (r) { return String(r.TANGGAL).slice(0, 10) === x && r.STATUS !== 'BATAL'; })
      .sort(function (a, b) { return String(a.JAM_MULAI).localeCompare(String(b.JAM_MULAI)); });
  }
  function title() {
    if (P9.mode === 'today') return 'Jadwal hari ini';
    if (P9.mode === 'tomorrow') return 'Jadwal besok';
    return 'Jadwal minggu ' + fDate(P9.days[0]) + ' – ' + fDate(P9.days[6]);
  }
  function textOf() {
    var s = S.settings || {};
    var t = '🚗 *JADWAL KENDARAAN*\n' + (s.LEMBAGA ? '🏫 ' + s.LEMBAGA + (s.BIDANG ? ' · ' + s.BIDANG : '') + '\n' : '');
    P9.days.forEach(function (x) {
      var L = dayRows(P9.rows, x);
      t += '\n📅 *' + fx4Label(x) + '*\n' + WA_LINE + '\n';
      t += L.length ? L.map(function (r, i) { return p7WaBlock(r, i + 1, false); }).join('\n') : '_Tidak ada tugas._\n';
    });
    return t + '\n' + WA_PENUTUP;
  }
  function cardsHtml() {
    return P9.days.map(function (x) {
      var L = dayRows(P9.rows, x);
      return '<h3 style="margin:14px 0 6px;font-size:15px">' + fx4Label(x) + '</h3>' + (L.map(function (r) {
        return '<div class="tcard" style="padding:12px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center">' +
          '<div class="tm" style="font-size:18px">' + esc(r.JAM_MULAI) + '–' + esc(r.JAM_SELESAI) + '</div>' + fx4Pill(r.STATUS) + '</div>' +
          '<div style="margin-top:6px"><b>' + esc(r.NAMA_KENDARAAN) + '</b> · ' + esc(r.NO_POLISI) + '</div>' +
          '<div class="hint">Driver: ' + esc(r.NAMA_DRIVER) + '</div>' +
          '<div style="margin-top:4px">' + esc(r.TUJUAN) + '</div>' +
          (r.PENUMPANG ? '<div class="hint">Penumpang: ' + esc(r.PENUMPANG) + '</div>' : '') + '</div>';
      }).join('') || '<div class="hint">Tidak ada tugas.</div>');
    }).join('');
  }
  function render() {
    var tab = function (m, l) { return '<button class="secondary ' + (P9.mode === m ? 'on' : '') + '" onclick="p9Open(\'' + m + '\')">' + l + '</button>'; };
    openModal('Presentasi Jadwal',
      '<div class="tabs">' + tab('today', 'Hari ini') + tab('tomorrow', 'Besok') + tab('week', 'Minggu') + '</div>' +
      '<div class="hint" style="margin:0 0 4px"><b>' + esc(title()) + '</b></div>' + cardsHtml() +
      '<div class="toolbar" style="margin-top:14px"><button class="primary" onclick="p9Share()">Bagikan</button>' +
      '<button class="secondary" onclick="p9Copy()">' + I('copy') + ' Salin teks</button>' +
      '<button class="secondary" onclick="p9Print()">' + I('print') + ' Cetak / PDF</button></div>');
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
    render();
  };
  window.p9Share = function () {
    var t = textOf();
    if (navigator.share) navigator.share({ title: 'Jadwal Kendaraan', text: t }).catch(function () {});
    else p9Copy();
  };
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
    var s = S.settings || {};
    var h = '<div class="paper"><div class="center"><b>' + esc(s.LEMBAGA || '') + '</b></div><h2>JADWAL KENDARAAN &amp; DRIVER</h2><div class="center">' + esc(title()) + '</div>';
    P9.days.forEach(function (x) {
      var L = dayRows(P9.rows, x);
      h += '<h4>' + fx4Label(x) + '</h4><table><thead><tr><th>Jam</th><th>Kendaraan</th><th>Driver</th><th>Tujuan</th><th>Penumpang</th></tr></thead><tbody>' +
        (L.map(function (r) {
          return '<tr><td>' + esc(r.JAM_MULAI) + '–' + esc(r.JAM_SELESAI) + '</td><td>' + esc(r.NAMA_KENDARAAN) + '<br><small>' + esc(r.NO_POLISI) +
            '</small></td><td>' + esc(r.NAMA_DRIVER) + '</td><td>' + esc(r.TUJUAN) + '</td><td>' + esc(r.PENUMPANG || '') + '</td></tr>';
        }).join('') || '<tr><td colspan="5">—</td></tr>') + '</tbody></table>';
    });
    window._rcpt = h + '</div>';
    closeModal();
    setTimeout(printRcpt, 150);
  };

  /* Tombol "Cetak" di menu Jadwal -> Presentasi */
  printPapan = function () { window.p9Open('week'); };
  var _p9RP = renderPapan;
  renderPapan = function () {
    _p9RP();
    var b = document.querySelector('#p-papan button[onclick="printPapan()"]');
    if (b) b.innerHTML = I('print') + ' Presentasi';
  };

  /* Kirim ke WhatsApp: pakai tautan (tidak diblokir popup blocker) */
  p7WaBase = 'https://wa.me/?text=';
  p7WaOpen = function () {
    var a = document.createElement('a');
    a.href = p7WaBase + encodeURIComponent($('p7WaTxt').value);
    a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  };
})();
