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

  function n(v) { return Number(v || 0).toLocaleString('id-ID'); }
  function row(u, rab, sat, jml, hrg) { return { u: u, sat: sat || '', jml: jml || '', hrg: hrg || 0, rab: rab, real: 0, qty: 0, ket: [] }; }
  function sum(a, k) { return a.reduce(function (t, r) { return t + r[k]; }, 0); }

  function hitung(month, trx) {
    var motors = (S.vehicles || []).filter(function (v) { return v.JENIS === 'Motor'; }).map(function (v) { return String(v.NAMA_KENDARAAN); });
    function byVeh(def) { return def.map(function (d) { var r = row(d[0], d[2]); r.re = d[1]; return r; }); }
    function byItem(def) { return def.map(function (d) { var r = row(d[0], d[3] * d[4], d[2], d[3], d[4]); r.re = d[1]; return r; }); }
    var D = { bbm: byVeh(BBM), tol: byVeh(TOL), rawat: byItem(RAWAT), non: byItem(NONRUTIN[month] || []), luar: 0 };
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
      } else D.luar += Number(t.NOMINAL || 0);
    });
    D.umum = [['BBM', D.bbm], ['E-TOLL', D.tol], ['Kebersihan dan Perawatan Kendaraan', D.rawat], ['Perbaikan Kendaraan', D.non]]
      .map(function (g) { var a = sum(g[1], 'rab'), b = sum(g[1], 'real'); return { u: g[0], rab: a, real: b, saldo: a - b }; });
    return D;
  }

  function td(v, red) { return '<td class="num"' + (red && v < 0 ? ' style="color:#dc2626"' : '') + '>' + n(v) + '</td>'; }
  function ringkas(rows, judul) {
    var a = sum(rows, 'rab'), b = sum(rows, 'real');
    return '<h4>' + judul + '</h4><table><thead><tr><th>Uraian</th><th class="num">RAB</th><th class="num">Realisasi</th><th class="num">Saldo</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td>' + esc(r.u) + '</td>' + td(r.rab) + td(r.real) + td(r.rab - r.real, 1) + '</tr>'; }).join('') +
      '<tr class="tot"><td><b>TOTAL</b></td>' + td(a) + td(b) + td(a - b, 1) + '</tr></tbody></table>';
  }
  function detail(rows) {
    return rows.map(function (r, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(r.u) + '</td><td>' + esc(r.sat) + '</td><td>' + r.jml + '</td>' + td(r.hrg) + td(r.rab) +
        '<td>' + (r.qty || '') + '</td>' + td(r.qty ? Math.round(r.real / r.qty) : 0) + td(r.real) + td(r.rab - r.real, 1) + '<td>' + esc(r.ket.join(', ')) + '</td></tr>';
    }).join('');
  }

  async function load() {
    var month = S.month, res = await call('apiTransactions', month);
    if (!res || month !== S.month) return;
    var D = window._lpjd = hitung(month, res.rows), semua = D.rawat.concat(D.non);
    var head = '<tr><th rowspan="2">No</th><th colspan="5">RAB</th><th colspan="3">Realisasi</th><th rowspan="2">Saldo</th><th rowspan="2">Ket</th></tr>' +
      '<tr><th>Uraian</th><th>Satuan</th><th>Jumlah</th><th>Harga</th><th>Jumlah (Rp)</th><th>Jumlah</th><th>Harga</th><th>Jumlah (Rp)</th></tr>';
    function band(t) { return '<tr class="grp"><td colspan="11"><b>' + t + '</b></td></tr>'; }
    $('p-lpjdriver').innerHTML =
      '<div class="toolbar noprint" style="flex-wrap:wrap"><button class="primary" onclick="lpjdCopy(0)">' + I('copy') + ' Salin untuk LPJ Umum</button>' +
      '<button class="secondary" onclick="lpjdCopy(1)">Salin realisasi saja</button>' +
      '<button class="secondary" onclick="trxModal()">' + I('plus') + ' Catat belanja</button>' +
      '<button class="secondary" onclick="window.print()">Cetak / PDF</button></div>' +
      '<div class="hint noprint">Di sheet LPJ Umum, klik sel <b>RAB pada baris BBM</b> lalu tempel: 4 baris × 3 kolom (RAB, Realisasi, Saldo). "Realisasi saja": klik sel Realisasi baris BBM.</div>' +
      (D.luar ? '<div class="notice warn noprint">Ada ' + rupiah(D.luar) + ' belanja di luar 4 pos RAB (mis. parkir/pajak); belum masuk rekap ini.</div>' : '') +
      '<div class="paper"><h2>LPJ RINCIAN BELANJA DRIVER PONDOK SABS</h2><div class="center"><b>BULAN ' + esc(mLabel(month).toUpperCase()) + '</b></div>' +
      ringkas(D.umum, 'Rekap untuk LPJ Umum — KENDARAAN') +
      '<h4>Perawatan &amp; Perbaikan Kendaraan</h4><div style="overflow-x:auto"><table><thead>' + head + '</thead><tbody>' +
      band('RUTIN — Kebersihan dan Perawatan') + detail(D.rawat) + band('NON-RUTIN — Perbaikan Kendaraan') +
      (detail(D.non) || '<tr><td colspan="11">—</td></tr>') +
      '<tr class="tot"><td colspan="5"><b>JUMLAH</b></td>' + td(sum(semua, 'rab')) + '<td></td><td></td>' + td(sum(semua, 'real')) +
      td(sum(semua, 'rab') - sum(semua, 'real'), 1) + '<td></td></tr></tbody></table></div>' +
      ringkas(D.bbm, 'BBM') + ringkas(D.tol, 'E-TOLL') + '</div>';
  }

  window.lpjdCopy = function (realOnly) {
    var D = window._lpjd; if (!D) return;
    copyText(D.umum.map(function (r) { return realOnly ? r.real : [r.rab, r.real, r.saldo].join('\t'); }).join('\n'));
  };

  reg('lpjdriver', { ic: 'report', lb: 'LPJ Driver', sh: 'LPJ Driver', who: 'AB', per: true,
    t: ['LPJ Driver', 'RAB rutin vs realisasi, siap tempel ke LPJ Umum'], load: load });
  GROUPS[0][1].push('lpjdriver');
})();
