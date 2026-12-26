/* LPJ Driver — format mengikuti sheet "LPJ Rincian Belanja Driver". Dimuat setelah fixes.js. */
(function () {
  /* ===== RAB RUTIN (ubah di sini bila RAB berubah). Angka = per bulan ===== */
  var BBM = [['Toyota Avanza', /avanza/i, 4000000], ['Toyota Innova', /in+ova/i, 4000000], ['Daihatsu Grandmax', /gran(d)?\s?max/i, 4000000],
             ['Toyota Hiace', /hiace/i, 2400000], ['4 Motor SB', /motor|beat|revo|vario|supra|scoopy|mio|listrik/i, 800000]];
  var TOL = [['Toyota Avanza', /avanza/i, 2000000], ['Toyota Innova', /in+ova/i, 2000000], ['Daihatsu Grandmax', /gran(d)?\s?max/i, 1200000],
             ['Toyota Hiace', /hiace/i, 800000]];
  /* uraian, pola, satuan, jumlah, harga */
  var RAWAT = [['Semir ban', /semir\s*ban/i, 'Pcs', 1, 100000], ['Sabun Kit mobil', /sabun|kit mobil/i, 'Botol', 1, 100000],
               ['Semir Body', /semir\s*body/i, 'Pcs', 1, 50000], ['Parfum Mobil', /parfum/i, 'Pcs', 3, 50000], ['Cfresh Pop', /fresh/i, 'Pcs', 3, 55000]];
  var NONRUTIN = { '2026-12': [['Servis Mobil Hiace (perawatan AC)', /./, 'Unit', 1, 1800000]] };

  var WARNA = ' style="background:#fce5cd;-webkit-print-color-adjust:exact;print-color-adjust:exact"';
  function n(v) { return Number(v || 0).toLocaleString('id-ID'); }
  function row(u, rab, sat, jml, hrg) { return { u: u, sat: sat || '', jml: jml || '', hrg: hrg || 0, rab: rab, real: 0, qty: 0, ket: [] }; }
  function sum(a, k) { return a.reduce(function (t, r) { return t + r[k]; }, 0); }

  function hitung(month, trx) {
    var motors = (S.vehicles || []).filter(function (v) { return v.JENIS === 'Motor'; }).map(function (v) { return String(v.NAMA_KENDARAAN); });
    function byVeh(def) { return def.map(function (d) { var r = row(d[0], d[2]); r.re = d[1]; return r; }); }
    function byItem(def) { return def.map(function (d) { var r = row(d[0], d[3] * d[4], d[2], d[3], d[4]); r.re = d[1]; return r; }); }
    var D = { bbm: byVeh(BBM), tol: byVeh(TOL), rawat: byItem(RAWAT), non: byItem(NONRUTIN[month] || []), luar: [] };
    function put(list, r, t, label) {
      if (!r) { r = list.filter(function (x) { return x.u === label; })[0]; if (!r) { r = row(label, 0); list.push(r); } }
      r.real += Number(t.NOMINAL || 0); r.qty += Number(t.JUMLAH_BARANG || 0);
      var k = t.ITEM_ANGGARAN || t.TUJUAN_KEPERLUAN; if (k && r.ket.indexOf(k) < 0) r.ket.push(k);
    }
    trx.forEach(function (t) {
      if (String(t.JENIS_TRANSAKSI).toUpperCase() === 'PEMASUKAN' || String(t.STATUS).toUpperCase() === 'DITOLAK') return;
      var kat = t.KATEGORI, veh = String(t.NAMA_KENDARAAN || ''), teks = (t.ITEM_ANGGARAN || '') + ' ' + (t.TUJUAN_KEPERLUAN || '');
      if (kat === 'BBM' || kat === 'E-TOLL') {
        var list = kat === 'BBM' ? D.bbm : D.tol;
        var r = list.filter(function (x) { return x.re && x.re.test(veh); })[0];
        if (!r && kat === 'BBM' && motors.indexOf(veh) >= 0) r = list[4];
        put(list, r, t, veh || 'Tanpa kendaraan');
      } else if (kat === 'SERVIS & PERAWATAN' || kat === 'SUKU CADANG') {
        put(D.non, D.non[0], t, 'Perbaikan kendaraan');
      } else if (kat === 'CUCI KENDARAAN' || kat === 'LAINNYA') {
        put(D.rawat, D.rawat.filter(function (x) { return x.re && x.re.test(teks); })[0], t, 'Lain-lain');
      } else D.luar.push(t);
    });
    D.umum = [['BBM', D.bbm], ['E-TOLL', D.tol], ['Kebersihan dan Perawatan Kendaraan', D.rawat], ['Perbaikan Kendaraan', D.non]]
      .map(function (g) { var a = sum(g[1], 'rab'), b = sum(g[1], 'real'); return { u: g[0], rab: a, real: b, saldo: a - b }; });
    D.luar.sort(function (a, b) { return String(a.TANGGAL).localeCompare(String(b.TANGGAL)); });
    D.luarTotal = D.luar.reduce(function (a, t) { return a + Number(t.NOMINAL || 0); }, 0);
    if (D.luarTotal) D.umum.push({ u: 'Lain-lain (di luar RAB)', rab: 0, real: D.luarTotal, saldo: -D.luarTotal, luar: true });
    return D;
  }

  function td(v, red) { return '<td class="num"' + (red && v < 0 ? ' style="color:#dc2626"' : '') + '>' + n(v) + '</td>'; }
  function ringkas(rows, judul) {
    var a = sum(rows, 'rab'), b = sum(rows, 'real');
    return '<h4>' + judul + '</h4><table><thead><tr><th>Uraian</th><th class="num">RAB</th><th class="num">Realisasi</th><th class="num">Saldo</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr' + (r.luar ? WARNA : '') + '><td>' + esc(r.u) + '</td>' + td(r.rab) + td(r.real) + td(r.rab - r.real, 1) + '</tr>'; }).join('') +
      '<tr class="tot"><td><b>TOTAL</b></td>' + td(a) + td(b) + td(a - b, 1) + '</tr></tbody></table>';
  }
  function tabelLuar(D) {
    if (!D.luar.length) return '';
    return '<h4>Pengeluaran di Luar 4 Pos RAB</h4><div style="overflow-x:auto"><table><thead><tr><th>No</th><th>Tanggal</th><th>Kendaraan</th><th>Kategori</th><th>Uraian</th><th class="num">Jumlah (Rp)</th></tr></thead><tbody>' +
      D.luar.map(function (t, i) { return '<tr' + WARNA + '><td>' + (i + 1) + '</td><td>' + esc(fDate(t.TANGGAL)) + '</td><td>' + esc(t.NAMA_KENDARAAN || 'Umum') + '</td><td>' + esc(t.KATEGORI) + '</td><td>' + esc(uraian(t)) + '</td>' + td(Number(t.NOMINAL || 0)) + '</tr>'; }).join('') +
      '<tr class="tot"><td colspan="5"><b>TOTAL DI LUAR RAB</b></td>' + td(D.luarTotal) + '</tr></tbody></table></div>';
  }
  function uraian(t) { return t.ITEM_ANGGARAN || t.TUJUAN_KEPERLUAN || t.CATATAN || ''; }

  /* Seluruh LPJ sebagai baris [jenis, sel...] untuk Excel, CSV, dan salin ke spreadsheet */
  function semuaBaris(D) {
    var out = [['judul', 'LPJ RINCIAN BELANJA DRIVER PONDOK SABS'], ['judul', 'BULAN ' + mLabel(D.month).toUpperCase()], [''],
      ['head', 'Rekap untuk LPJ Umum', 'RAB', 'Realisasi', 'Saldo']];
    function add(jenis, cells) { out.push([jenis].concat(cells)); }
    function rekap(rows) {
      rows.forEach(function (r) { add(r.luar ? 'luar' : '', [r.u, r.rab, r.real, r.rab - r.real]); });
      add('tot', ['TOTAL', sum(rows, 'rab'), sum(rows, 'real'), sum(rows, 'rab') - sum(rows, 'real')]);
    }
    rekap(D.umum);
    add('', []);
    add('head', ['Uraian', 'Satuan', 'Jumlah RAB', 'Harga RAB', 'RAB (Rp)', 'Jumlah Realisasi', 'Harga Realisasi', 'Realisasi (Rp)', 'Saldo', 'Ket']);
    [['RUTIN — Kebersihan dan Perawatan', D.rawat], ['NON-RUTIN — Perbaikan Kendaraan', D.non]].forEach(function (g) {
      add('tot', [g[0]]);
      g[1].forEach(function (r) { add('', [r.u, r.sat, r.jml, r.hrg, r.rab, r.qty || '', r.qty ? Math.round(r.real / r.qty) : 0, r.real, r.rab - r.real, r.ket.join(', ')]); });
    });
    [['BBM', D.bbm], ['E-TOLL', D.tol]].forEach(function (g) { add('', []); add('head', [g[0], 'RAB', 'Realisasi', 'Saldo']); rekap(g[1]); });
    if (D.luar.length) {
      add('', []); add('head', ['Tanggal', 'Kendaraan', 'Kategori', 'Uraian (di luar RAB)', 'Jumlah (Rp)']);
      D.luar.forEach(function (t) { add('luar', [String(t.TANGGAL).slice(0, 10), t.NAMA_KENDARAAN || 'Umum', t.KATEGORI, uraian(t), Number(t.NOMINAL || 0)]); });
      add('tot', ['TOTAL DI LUAR RAB', '', '', '', D.luarTotal]);
    }
    return out;
  }
  function htmlSheet(rows) {
    var gaya = { judul: 'font-weight:bold', head: 'font-weight:bold;background:#c9daf8;border:1px solid #000', tot: 'font-weight:bold;background:#ffff00;border:1px solid #000',
      luar: 'background:#fce5cd;border:1px solid #000', '': 'border:1px solid #000' };
    return '<meta charset="utf-8"><table style="border-collapse:collapse">' + rows.map(function (r) {
      return '<tr>' + r.slice(1).map(function (v) {
        return '<td style="' + gaya[r[0]] + (typeof v === 'number' ? ';mso-number-format:\'#,##0\'' : '') + '">' + esc(v) + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</table>';
  }
  window.lpjdExport = function (mode) {
    var D = window._lpjd; if (!D) return;
    var rows = semuaBaris(D), plain = rows.map(function (r) { return r.slice(1); }), nama = 'LPJ_Driver_' + D.month;
    if (mode === 'xls') return saveFile(nama + '.xls', '\ufeff' + htmlSheet(rows), 'application/vnd.ms-excel;charset=utf-8');
    if (mode === 'csv') return saveFile(nama + '.csv', toCsv(plain[0], plain.slice(1)), 'text/csv;charset=utf-8');
    var tsv = plain.map(function (r) { return r.map(function (v) { return String(v).replace(/[\t\r\n]+/g, ' '); }).join('\t'); }).join('\n');
    if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
      navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([htmlSheet(rows)], { type: 'text/html' }), 'text/plain': new Blob([tsv], { type: 'text/plain' }) })])
        .then(function () { toast('Disalin. Tempel di sel A1 sheet kosong.'); }, function () { copyText(tsv); });
    } else copyText(tsv);
  };

  function detail(rows) {
    return rows.map(function (r, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(r.u) + '</td><td>' + esc(r.sat) + '</td><td>' + r.jml + '</td>' + td(r.hrg) + td(r.rab) +
        '<td>' + (r.qty || '') + '</td>' + td(r.qty ? Math.round(r.real / r.qty) : 0) + td(r.real) + td(r.rab - r.real, 1) + '<td>' + esc(r.ket.join(', ')) + '</td></tr>';
    }).join('');
  }

  async function load() {
    var month = S.month, res = await call('apiTransactions', month);
    if (!res || month !== S.month) return;
    var D = window._lpjd = hitung(month, res.rows); D.month = month;
    var semua = D.rawat.concat(D.non);
    var head = '<tr><th rowspan="2">No</th><th colspan="5">RAB</th><th colspan="3">Realisasi</th><th rowspan="2">Saldo</th><th rowspan="2">Ket</th></tr>' +
      '<tr><th>Uraian</th><th>Satuan</th><th>Jumlah</th><th>Harga</th><th>Jumlah (Rp)</th><th>Jumlah</th><th>Harga</th><th>Jumlah (Rp)</th></tr>';
    function band(t) { return '<tr class="grp"><td colspan="11"><b>' + t + '</b></td></tr>'; }
    $('p-lpjdriver').innerHTML =
      '<div class="toolbar noprint" style="flex-wrap:wrap"><button class="primary" onclick="lpjdCopy(0)">' + I('copy') + ' Salin untuk LPJ Umum</button>' +
      '<button class="secondary" onclick="lpjdCopy(1)">Salin realisasi saja</button>' +
      '<button class="secondary" onclick="trxModal()">' + I('plus') + ' Catat belanja</button>' +
      '<button class="secondary" onclick="window.print()">Cetak / PDF</button>' +
      '<button class="secondary" onclick="lpjdExport(\'copy\')">' + I('copy') + ' Salin semua ke Spreadsheet</button>' +
      '<button class="secondary" onclick="lpjdExport(\'xls\')">' + I('download') + ' Excel</button>' +
      '<button class="secondary" onclick="lpjdExport(\'csv\')">' + I('download') + ' CSV</button></div>' +
      '<div class="hint noprint">Di sheet LPJ Umum, klik sel <b>RAB pada baris BBM</b> lalu tempel: 3 kolom (RAB, Realisasi, Saldo). "Realisasi saja": klik sel Realisasi baris BBM.</div>' +
      '<div class="paper"><h2>LPJ RINCIAN BELANJA DRIVER PONDOK SABS</h2><div class="center"><b>BULAN ' + esc(mLabel(month).toUpperCase()) + '</b></div>' +
      ringkas(D.umum, 'Rekap untuk LPJ Umum — KENDARAAN') +
      '<h4>Perawatan &amp; Perbaikan Kendaraan</h4><div style="overflow-x:auto"><table><thead>' + head + '</thead><tbody>' +
      band('RUTIN — Kebersihan dan Perawatan') + detail(D.rawat) + band('NON-RUTIN — Perbaikan Kendaraan') +
      (detail(D.non) || '<tr><td colspan="11">—</td></tr>') +
      '<tr class="tot"><td colspan="5"><b>JUMLAH</b></td>' + td(sum(semua, 'rab')) + '<td></td><td></td>' + td(sum(semua, 'real')) +
      td(sum(semua, 'rab') - sum(semua, 'real'), 1) + '<td></td></tr></tbody></table></div>' +
      ringkas(D.bbm, 'BBM') + ringkas(D.tol, 'E-TOLL') + tabelLuar(D) + '</div>';
  }

  window.lpjdCopy = function (realOnly) {
    var D = window._lpjd; if (!D) return;
    var rows = D.umum;
    if (D.luarTotal && !confirm('Sertakan baris "Lain-lain (di luar RAB)"?\n\nOK = sertakan (sisipkan dulu 1 baris kosong di bawah Perbaikan Kendaraan agar baris Olahraga tidak tertimpa).\nBatal = hanya 4 pos RAB.'))
      rows = rows.filter(function (r) { return !r.luar; });
    copyText(rows.map(function (r) { return realOnly ? r.real : [r.rab, r.real, r.saldo].join('\t'); }).join('\n'));
  };

  reg('lpjdriver', { ic: 'report', lb: 'LPJ Driver', sh: 'LPJ Driver', who: 'AB', per: true,
    t: ['LPJ Driver', 'RAB rutin vs realisasi, siap tempel ke LPJ Umum'], load: load });
  GROUPS[0][1].push('lpjdriver');
})();
