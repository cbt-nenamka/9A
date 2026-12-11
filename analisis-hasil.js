/* Nenamka CALAKAN - Analisis hasil belajar dan analisis butir (guru pengampu dan admin).
 * Bergantung pada: NC, XLSX (SheetJS, untuk unduhan Excel). Dipasang pada elemen #ah-akar.
 * Daftar paket memakai aksi rekap_paket_daftar; isi laporan dari analisis_muat (semua angka dihitung server). */
(function (root) {
  'use strict';
  var S = { id: null, d: null, tab: 'ringkasan', siswa: null };
  var WARNA = ['#dc2626', '#f59e0b', '#16a34a', '#2563eb', '#7c3aed'];
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function $(id) { return document.getElementById(id); }
  function esc(s) { return NC.esc(s); }
  function akar() { return $('ah-akar'); }
  function fmt(n, d) { if (n === null || n === undefined || n === '') return '-'; var x = d === undefined ? n : Math.round(n * Math.pow(10, d)) / Math.pow(10, d); return String(x).replace('.', ','); }
  function tgl(ms) { var t = new Date(ms); return t.getDate() + ' ' + BULAN[t.getMonth()] + ' ' + t.getFullYear(); }

  function gaya() {
    if ($('ah-gaya')) return;
    var g = document.createElement('style'); g.id = 'ah-gaya';
    g.textContent = '.ah-t{border-collapse:collapse;width:100%;font-size:13px}.ah-t th,.ah-t td{border:1px solid #d1d5db;padding:4px 6px;text-align:left;vertical-align:top}' +
      '.ah-t th{background:#f3f4f6;font-weight:600}.ah-t td.ang,.ah-t th.ang{text-align:right;white-space:nowrap}' +
      '.ah-bar{background:#e5e7eb;height:10px;border-radius:5px;min-width:80px;overflow:hidden}.ah-bar span{display:block;height:100%;border-radius:5px}' +
      '.ah-badge{display:inline-block;padding:1px 8px;border-radius:9999px;font-size:12px;color:#fff;white-space:nowrap}' +
      '.ah-kunci{font-weight:700;text-decoration:underline}.ah-lemah{color:#9ca3af}' +
      '#ah-cetak{display:none}@media print{body.ah-mencetak>*:not(#ah-cetak){display:none!important}body.ah-mencetak #ah-cetak{display:block!important}' +
      '#ah-cetak{font-family:"Times New Roman",serif;color:#000;font-size:11pt}#ah-cetak .halaman{page-break-after:always}#ah-cetak .halaman:last-child{page-break-after:auto}' +
      '#ah-cetak *{-webkit-print-color-adjust:exact;print-color-adjust:exact}#ah-cetak h3{font-size:12pt;font-weight:700;margin:12px 0 4px}@page{size:A4;margin:1.5cm}}';
    document.head.appendChild(g);
  }
  function warnaKat(nama) {
    var k = S.d.kategori, i = 0;
    k.forEach(function (c, j) { if (c.nama === nama) i = j; });
    var idx = k.length <= 1 ? 2 : Math.round(i * (Math.min(k.length, WARNA.length) - 1) / (k.length - 1));
    return WARNA[idx];
  }
  function badge(nama) { return nama ? '<span class="ah-badge" style="background:' + warnaKat(nama) + '">' + esc(nama) + '</span>' : '-'; }
  function bar(persen, nama) { return '<div class="ah-bar"><span style="width:' + Math.max(0, Math.min(100, persen || 0)) + '%;background:' + (nama ? warnaKat(nama) : '#2563eb') + '"></span></div>'; }
  function warnaKeputusan(k) { return { 'Dapat dipakai lagi': '#16a34a', 'Revisi ringan': '#f59e0b', 'Tinjau ulang': '#dc2626' }[k] || '#6b7280'; }

  // ---------- daftar paket ----------
  function muat() {
    gaya();
    NC.loader(true);
    return NC.api('rekap_paket_daftar').then(function (j) {
      if (!j.ok) { NC.toast(j.pesan || 'Gagal memuat.', 'galat'); return; }
      var h = '<h2 class="text-2xl font-bold text-blue-900 mb-1">Analisis Hasil Belajar</h2><p class="text-sm text-gray-600 mb-4">Capaian per materi, indikator, dan level; analisis butir soal; reliabilitas; rekomendasi tindak lanjut; serta laporan per siswa. Hanya hasil yang sudah final (semua uraian dinilai, tidak sedang ditinjau) yang dianalisis.</p>';
      if (!j.paket.length) h += '<div class="bg-white rounded-xl border p-8 text-center text-gray-500">Belum ada paket yang disetujui.</div>';
      else {
        h += '<div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm text-left"><thead class="bg-gray-50 text-gray-600 text-xs uppercase"><tr><th class="px-3 py-2">Paket</th><th class="px-3 py-2">Mapel</th><th class="px-3 py-2">Kelas</th><th class="px-3 py-2">Peserta</th><th class="px-3 py-2">Sudah selesai</th><th class="px-3 py-2"></th></tr></thead><tbody>';
        j.paket.forEach(function (p) {
          h += '<tr class="border-t"><td class="px-3 py-2"><div class="font-medium">' + esc(p.nama) + '</div><div class="text-xs text-gray-500">' + esc(p.id) + '</div></td><td class="px-3 py-2">' + esc(p.mapel) + '</td><td class="px-3 py-2">' + esc(p.kelas) +
            '</td><td class="px-3 py-2">' + p.peserta + '</td><td class="px-3 py-2">' + p.selesai + '</td><td class="px-3 py-2 text-right">' +
            '<button class="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm" data-ah-buka="' + esc(p.id) + '"' + (p.selesai ? '' : ' disabled title="Belum ada siswa yang selesai"') + '>Buka analisis</button></td></tr>';
        });
        h += '</tbody></table></div>';
      }
      akar().innerHTML = h;
    }).catch(function () { NC.toast('Tidak dapat terhubung ke server.', 'galat'); }).then(function () { NC.loader(false); });
  }

  function buka(id) {
    S.id = id; S.tab = 'ringkasan'; S.siswa = null;
    NC.loader(true, 'Menghitung analisis...');
    return NC.api('analisis_muat', { id_paket: id }, 60000).then(function (j) {
      if (!j.ok) { NC.toast(j.pesan || 'Gagal memuat analisis.', 'galat'); return; }
      S.d = j; tampil();
    }).catch(function () { NC.toast('Tidak dapat terhubung ke server.', 'galat'); }).then(function () { NC.loader(false); });
  }

  // ---------- kerangka laporan ----------
  function tampil() {
    var d = S.d, p = d.paket;
    var tabs = [['ringkasan', 'Ringkasan dan rekomendasi'], ['capaian', 'Capaian'], ['butir', 'Analisis butir'], ['siswa', 'Per siswa']];
    var h = '<button class="text-sm text-blue-700 hover:underline mb-2" data-ah-kembali="1"><i class="fa-solid fa-arrow-left mr-1"></i>Daftar paket</button>' +
      '<div class="flex flex-wrap items-start justify-between gap-2 mb-3"><div><h2 class="text-xl font-bold text-blue-900">' + esc(p.nama) + '</h2>' +
      '<div class="text-sm text-gray-600">' + esc(p.mapel) + ' &middot; kelas ' + esc(p.kelas) + (p.kktp !== null ? ' &middot; KKTP ' + p.kktp : '') + ' &middot; ' + d.ringkasan.dianalisis + ' dari ' + d.ringkasan.peserta_kelas + ' siswa dianalisis</div></div>' +
      '<div class="flex flex-wrap gap-2"><button id="ah-cetak-kelas" class="px-4 py-2 bg-white border border-gray-300 hover:bg-gray-50 rounded-lg text-sm font-medium"><i class="fa-solid fa-print mr-1"></i>Cetak laporan kelas</button>' +
      '<button id="ah-unduh" class="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium"><i class="fa-solid fa-file-excel mr-1"></i>Unduh Excel</button></div></div>';
    if (d.peringatan.length) h += '<div class="bg-amber-50 border border-amber-200 text-amber-900 rounded-lg p-3 mb-3 text-sm" id="ah-peringatan"><b><i class="fa-solid fa-triangle-exclamation mr-1"></i>Perhatikan sebelum menafsirkan:</b><ul class="list-disc pl-5 mt-1 space-y-0.5">' + d.peringatan.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
    h += '<div class="flex flex-wrap gap-1 mb-3 border-b">' + tabs.map(function (t) {
      return '<button class="px-3 py-2 text-sm font-medium border-b-2 ' + (S.tab === t[0] ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-600 hover:text-blue-700') + '" data-ah-tab="' + t[0] + '">' + t[1] + '</button>';
    }).join('') + '</div><div id="ah-isi"></div>';
    akar().innerHTML = h;
    isiTab();
  }

  function isiTab() {
    var f = { ringkasan: htmlRingkasan, capaian: htmlCapaian, butir: htmlButir, siswa: S.siswa ? function () { return htmlSiswa(S.siswa, true); } : htmlDaftarSiswa }[S.tab];
    $('ah-isi').innerHTML = '<div class="bg-white rounded-xl border p-4">' + f() + '</div>';
  }

  // ---------- isi: ringkasan ----------
  function htmlRingkasan(cetak) {
    var d = S.d, r = d.ringkasan, rl = d.reliabilitas;
    var kartu = function (l, v) { return '<td><div style="font-size:12px;color:#6b7280">' + l + '</div><div style="font-size:18px;font-weight:700">' + v + '</div></td>'; };
    var h = '<table class="ah-t" style="margin-bottom:12px"><tr>' + kartu('Dianalisis', r.dianalisis + ' / ' + r.peserta_kelas) + kartu('Rata-rata', fmt(r.rata_rata)) + kartu('Median', fmt(r.median)) + kartu('Simpangan baku', fmt(r.simpangan_baku)) +
      kartu('Tertinggi', fmt(r.tertinggi)) + kartu('Terendah', fmt(r.terendah)) + kartu('Tuntas KKTP', r.tuntas === null ? '-' : r.tuntas + ' / ' + r.dianalisis) + kartu('Reliabilitas (alpha)', fmt(rl.alpha) + ' <span style="font-size:12px;font-weight:400">' + esc(rl.kategori) + '</span>') + '</tr></table>';
    h += '<h3 class="font-bold text-blue-900 mb-1">Sebaran kategori nilai akhir</h3><table class="ah-t" style="margin-bottom:12px"><thead><tr><th>Kategori</th><th>Batas bawah</th><th class="ang">Siswa</th><th style="width:40%"></th></tr></thead><tbody>' +
      r.sebaran_kategori.map(function (s, i) { var pr = r.dianalisis ? s.jumlah / r.dianalisis * 100 : 0; return '<tr><td>' + badge(s.kategori) + '</td><td>' + d.kategori[i].batas + '</td><td class="ang">' + s.jumlah + ' (' + fmt(pr, 0) + '%)</td><td>' + bar(pr, s.kategori) + '</td></tr>'; }).join('') + '</tbody></table>';
    h += '<h3 class="font-bold text-blue-900 mb-1">Rekomendasi tindak lanjut</h3><p style="font-size:12px;color:#6b7280;margin-bottom:6px">Disusun otomatis dari aturan; angka tes adalah salah satu bukti. Keputusan tetap pada guru.</p>';
    ['Tindak lanjut pembelajaran', 'Perbaikan soal', 'Keandalan hasil'].forEach(function (bg) {
      var isi = d.rekomendasi.filter(function (x) { return x.bagian === bg; });
      if (!isi.length) return;
      h += '<div style="font-weight:600;margin:8px 0 4px">' + bg + '</div><ul style="margin:0 0 6px 0;padding:0;list-style:none" data-ah-rekom>' + isi.map(function (x) {
        return '<li style="border-left:4px solid ' + (x.tingkat === 'perhatian' ? '#f59e0b' : '#93c5fd') + ';padding:4px 8px;margin-bottom:4px;background:' + (x.tingkat === 'perhatian' ? '#fffbeb' : '#f8fafc') + '">' + esc(x.teks) + '</li>';
      }).join('') + '</ul>';
    });
    if (d.dikecualikan.length) h += '<h3 class="font-bold text-blue-900 mt-3 mb-1">Siswa yang belum dianalisis (' + d.dikecualikan.length + ')</h3><table class="ah-t"><thead><tr><th>No</th><th>NISN</th><th>Nama</th><th>Alasan</th></tr></thead><tbody>' +
      d.dikecualikan.map(function (x, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(x.nisn) + '</td><td>' + esc(x.nama) + '</td><td>' + esc(x.alasan) + '</td></tr>'; }).join('') + '</tbody></table>';
    return h;
  }

  // ---------- isi: capaian ----------
  function tabelCapaian(judul, daftar, kolomMateri) {
    var kat = S.d.kategori;
    return '<h3 class="font-bold text-blue-900 mt-2 mb-1">' + judul + '</h3><div style="overflow-x:auto"><table class="ah-t" style="margin-bottom:12px"><thead><tr><th>' + (kolomMateri ? 'Materi / Indikator' : 'Kelompok') + '</th><th>Butir (no.)</th><th class="ang">Capaian kelas</th><th style="width:18%"></th><th>Kategori</th>' +
      kat.map(function (c) { return '<th class="ang">' + esc(c.nama) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      daftar.map(function (g) {
        var bawah = g.sebaran[0];
        return '<tr><td>' + (kolomMateri ? '<div style="font-size:11px;color:#6b7280">' + esc(g.materi) + '</div>' : '') + esc(g.label) +
          (bawah.jumlah ? '<div style="font-size:11px;color:#b91c1c">' + esc(bawah.kategori) + ': ' + esc(bawah.nama.join(', ')) + '</div>' : '') + '</td>' +
          '<td>' + g.jumlah_butir + ' (' + g.nomor.join(', ') + ')</td><td class="ang">' + fmt(g.capaian) + '%</td><td>' + bar(g.capaian, g.kategori) + '</td><td>' + badge(g.kategori) + '</td>' +
          g.sebaran.map(function (s) { return '<td class="ang">' + s.jumlah + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function htmlCapaian() {
    var d = S.d;
    return '<p style="font-size:12px;color:#6b7280">Capaian = jumlah skor siswa / jumlah skor maksimal butir pada kelompok itu &times; 100. Kolom kategori menunjukkan banyak siswa pada tiap kategori capaian.</p>' +
      tabelCapaian('Capaian per materi', d.materi, false) + tabelCapaian('Capaian per indikator', d.indikator, true) + tabelCapaian('Capaian per level kognitif', d.level, false);
  }

  // ---------- isi: analisis butir ----------
  function sebaranTeks(b) {
    if (b.opsi) return b.opsi.map(function (o) {
      var lemah = b.pengecoh_lemah && b.pengecoh_lemah.indexOf(o.k) >= 0;
      return '<span class="' + (o.kunci ? 'ah-kunci' : lemah ? 'ah-lemah' : '') + '" title="atas ' + o.atas + ', bawah ' + o.bawah + '">' + o.k + ' ' + o.jumlah + '</span>';
    }).join(' &middot; ') + (b.kosong ? ' &middot; kosong ' + b.kosong : '') + (b.pengecoh_lemah && b.pengecoh_lemah.length ? '<div style="font-size:11px;color:#6b7280">pengecoh lemah: ' + b.pengecoh_lemah.join(', ') + '</div>' : '');
    if (b.pernyataan) return b.pernyataan.map(function (x, i) { return (i + 1) + ': ' + fmt(x.persen, 0) + '% benar'; }).join('<br>') + (b.kosong ? '<br>kosong ' + b.kosong : '');
    if (b.kriteria && b.kriteria.every(function (k) { return k.persen === null; })) return '<span style="color:#6b7280">dinilai dengan "isi total saja" (tanpa rincian kriteria)</span>';
    if (b.kriteria) return b.kriteria.map(function (k) { return esc(k.kriteria) + ': ' + (k.persen === null ? '-' : fmt(k.persen, 0) + '%'); }).join('<br>');
    return b.kosong ? 'kosong ' + b.kosong : '-';
  }
  function htmlButir() {
    var d = S.d;
    return '<p style="font-size:12px;color:#6b7280;margin-bottom:6px"><b>p</b> (tingkat kesukaran) = rata-rata skor / skor maksimal: &lt; 0,30 sukar, 0,30 sampai 0,70 sedang, &gt; 0,70 mudah. ' +
      '<b>Daya pembeda</b> = korelasi skor butir dengan skor total tanpa butir itu: &ge; 0,40 sangat baik, 0,30 sampai 0,39 baik, 0,20 sampai 0,29 cukup, &lt; 0,20 kurang, negatif berarti periksa kunci. ' +
      'Pada sebaran pilihan, kunci <span class="ah-kunci">bergaris bawah</span>; arahkan penunjuk ke angka untuk melihat pemilih dari kelompok atas dan bawah (27%).</p>' +
      '<div style="overflow-x:auto"><table class="ah-t" data-ah-butir><thead><tr><th>No</th><th>Tipe</th><th>Indikator</th><th>Level</th><th class="ang">Rata-rata / maks</th><th class="ang">p</th><th>Kesukaran</th><th class="ang">Daya pembeda</th><th>Kategori</th><th>Sebaran jawaban</th><th>Keputusan</th></tr></thead><tbody>' +
      d.butir.map(function (b) {
        return '<tr><td>' + b.no + '</td><td>' + esc(b.tipe) + '</td><td style="max-width:220px">' + esc(b.indikator) + '</td><td>' + esc(b.level) + '</td><td class="ang">' + fmt(b.rata) + ' / ' + fmt(b.maks) + '</td>' +
          '<td class="ang">' + fmt(b.p) + '</td><td>' + esc(b.kesukaran) + '</td><td class="ang">' + fmt(b.daya_pembeda) + '</td><td>' + esc(b.pembeda) + '</td><td>' + sebaranTeks(b) + '</td>' +
          '<td><span class="ah-badge" style="background:' + warnaKeputusan(b.keputusan) + '">' + esc(b.keputusan) + '</span></td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<p style="font-size:12px;margin-top:8px">Reliabilitas tes: Cronbach alpha <b>' + fmt(d.reliabilitas.alpha) + '</b> (' + esc(d.reliabilitas.kategori) + ')' +
      (d.reliabilitas.sem !== null ? '; kesalahan baku pengukuran sekitar &plusmn;' + fmt(d.reliabilitas.sem) + ' poin nilai' : '') + '.</p>';
  }

  // ---------- isi: per siswa ----------
  function htmlDaftarSiswa() {
    var d = S.d;
    return '<div class="flex flex-wrap items-center justify-between gap-2 mb-2"><p style="font-size:12px;color:#6b7280">Klik nama siswa untuk membuka laporan individu. Kolom indikator berisi capaian (%) siswa pada indikator itu.</p>' +
      '<button id="ah-cetak-semua" class="px-3 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 rounded-lg text-sm"><i class="fa-solid fa-print mr-1"></i>Cetak semua laporan siswa</button></div>' +
      '<div style="overflow-x:auto"><table class="ah-t" data-ah-siswa><thead><tr><th>No</th><th>NISN</th><th>Nama</th><th class="ang">Nilai</th><th>Kategori</th><th>KKTP</th>' +
      d.indikator.map(function (g, i) { return '<th class="ang" title="' + esc(g.label) + '">Ind. ' + (i + 1) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      d.siswa.map(function (s, i) {
        return '<tr><td>' + (i + 1) + '</td><td>' + esc(s.nisn) + '</td><td><a href="#" class="text-blue-700 hover:underline" data-ah-siswa-buka="' + esc(s.id_siswa) + '">' + esc(s.nama) + '</a>' + (s.percobaan > 1 ? ' <span style="font-size:11px;color:#6b7280">(susulan)</span>' : '') + '</td>' +
          '<td class="ang">' + fmt(s.nilai_akhir) + '</td><td>' + badge(s.kategori) + '</td><td>' + (s.tuntas === null ? '-' : s.tuntas ? 'Tuntas' : '<span style="color:#b91c1c">Belum</span>') + '</td>' +
          s.indikator.map(function (g) { return '<td class="ang" style="color:' + warnaKat(g.kategori) + '">' + fmt(g.capaian, 0) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>' +
      '<div style="font-size:11px;color:#6b7280;margin-top:6px">' + d.indikator.map(function (g, i) { return 'Ind. ' + (i + 1) + ' = ' + esc(g.label); }).join(' &middot; ') + '</div>';
  }

  function htmlSiswa(id, layar) {
    var d = S.d, s = d.siswa.filter(function (x) { return x.id_siswa === id; })[0];
    if (!s) return '';
    var h = (layar ? '<div class="flex flex-wrap items-center justify-between gap-2 mb-2"><button class="text-sm text-blue-700 hover:underline" data-ah-siswa-tutup="1"><i class="fa-solid fa-arrow-left mr-1"></i>Semua siswa</button>' +
      '<button id="ah-cetak-siswa" class="px-3 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 rounded-lg text-sm"><i class="fa-solid fa-print mr-1"></i>Cetak laporan siswa ini</button></div>' : '') +
      '<div style="font-weight:700;font-size:16px">' + esc(s.nama) + '</div><div style="font-size:12px;color:#6b7280;margin-bottom:8px">NISN ' + esc(s.nisn) + ' &middot; ' + esc(d.paket.nama) + ' &middot; ' + esc(d.paket.mapel) + (s.percobaan > 1 ? ' &middot; ujian susulan' : '') + '</div>' +
      '<table class="ah-t" style="margin-bottom:10px"><tr><td>Nilai akhir: <b>' + fmt(s.nilai_akhir) + '</b></td><td>Kategori: ' + badge(s.kategori) + '</td><td>KKTP: ' + (s.tuntas === null ? '-' : s.tuntas ? 'Tuntas' : 'Belum tuntas') + '</td><td>Rata-rata kelas: ' + fmt(d.ringkasan.rata_rata) + '</td></tr></table>';
    h += '<h3 class="font-bold text-blue-900 mb-1">Capaian per indikator</h3><table class="ah-t" style="margin-bottom:10px"><thead><tr><th>Materi</th><th>Indikator</th><th class="ang">Siswa</th><th class="ang">Kelas</th><th style="width:20%"></th><th>Kategori</th></tr></thead><tbody>' +
      s.indikator.map(function (g, i) { return '<tr><td>' + esc(g.materi) + '</td><td>' + esc(g.indikator) + '</td><td class="ang">' + fmt(g.capaian) + '%</td><td class="ang">' + fmt(d.indikator[i].capaian) + '%</td><td>' + bar(g.capaian, g.kategori) + '</td><td>' + badge(g.kategori) + '</td></tr>'; }).join('') + '</tbody></table>';
    h += '<table class="ah-t" style="margin-bottom:10px"><thead><tr><th>Level kognitif</th><th class="ang">Capaian</th><th style="width:30%"></th></tr></thead><tbody>' +
      s.level.map(function (g) { return '<tr><td>' + esc(g.level) + '</td><td class="ang">' + fmt(g.capaian) + '%</td><td>' + bar(g.capaian) + '</td></tr>'; }).join('') + '</tbody></table>';
    h += '<h3 class="font-bold text-blue-900 mb-1">Saran tindak lanjut</h3><ul style="margin:0 0 10px 18px;list-style:disc">' + s.saran.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    h += '<h3 class="font-bold text-blue-900 mb-1">Rincian per soal</h3><table class="ah-t"><thead><tr><th>No</th><th>Tipe</th><th>Indikator</th><th>Level</th><th class="ang">Skor</th><th>Jawaban</th><th>Kunci</th></tr></thead><tbody>' +
      d.soal.map(function (q, i) {
        var penuh = s.skor[i] >= q.maks - 1e-9, nol = s.skor[i] <= 0;
        return '<tr><td>' + q.no + '</td><td>' + esc(q.tipe) + '</td><td>' + esc(q.indikator) + '</td><td>' + esc(q.level) + '</td><td class="ang" style="color:' + (penuh ? '#15803d' : nol ? '#b91c1c' : '#b45309') + '">' + fmt(s.skor[i]) + ' / ' + fmt(q.maks) + '</td>' +
          '<td>' + (q.tipe === 'URAIAN' ? '<span style="color:#6b7280">(uraian)</span>' : esc(s.jawab[i]) || '<span style="color:#9ca3af">kosong</span>') + '</td><td>' + esc(q.kunci) + '</td></tr>';
      }).join('') + '</tbody></table>';
    return h;
  }

  // ---------- cetak ----------
  function kepala(judul) {
    var p = S.d.paket;
    return '<div style="text-align:center;margin-bottom:8px"><div style="font-weight:700;font-size:13pt">' + esc(judul) + '</div><div style="font-weight:700">' + esc(p.sekolah).toUpperCase() + '</div>' +
      '<div>' + esc(p.nama) + ' &middot; ' + esc(p.mapel) + ' &middot; Kelas ' + esc(p.kelas) + ' &middot; ' + esc(p.tahun_ajaran) + (p.semester ? ' ' + esc(p.semester) : '') + '</div></div><hr style="border-top:2px solid #000;margin-bottom:8px">';
  }
  function cetak(halaman) {
    var el = $('ah-cetak');
    if (!el) { el = document.createElement('div'); el.id = 'ah-cetak'; document.body.appendChild(el); }
    el.innerHTML = halaman.map(function (x) { return '<div class="halaman">' + x + '</div>'; }).join('');
    document.body.classList.add('ah-mencetak');
    var selesai = function () { document.body.classList.remove('ah-mencetak'); window.removeEventListener('afterprint', selesai); };
    window.addEventListener('afterprint', selesai);   // kelas ini hanya berpengaruh saat mencetak, jadi aman bila afterprint tidak terpicu
    window.print();
  }
  function ttd() { return '<div style="margin-top:24px;text-align:right">' + tgl(S.d.dibuat) + '<br>Guru Mata Pelajaran,<div style="height:56px"></div>(.................................)</div>'; }
  function cetakKelas() {
    var d = S.d;
    cetak([kepala('LAPORAN ANALISIS HASIL BELAJAR') + (d.peringatan.length ? '<div style="border:1px solid #999;padding:6px;margin-bottom:8px;font-size:10pt"><b>Catatan:</b><ul style="margin:2px 0 0 18px">' + d.peringatan.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') +
      htmlRingkasan(true), kepala('CAPAIAN PEMBELAJARAN') + htmlCapaian(), kepala('ANALISIS BUTIR SOAL') + htmlButir() + ttd()]);
  }
  function cetakSiswa(ids) { cetak(ids.map(function (id) { return kepala('LAPORAN HASIL BELAJAR SISWA') + htmlSiswa(id, false) + ttd(); })); }

  // ---------- unduh Excel ----------
  function unduh() {
    if (typeof XLSX === 'undefined') { NC.toast('Pustaka Excel belum termuat. Periksa internet lalu muat ulang halaman.', 'galat'); return; }
    var d = S.d, r = d.ringkasan, wb = XLSX.utils.book_new();
    function lembar(nama, aoa, lebar) { var ws = XLSX.utils.aoa_to_sheet(aoa); if (lebar) ws['!cols'] = lebar.map(function (w) { return { wch: w }; }); XLSX.utils.book_append_sheet(wb, ws, nama); }
    var ring = [['Paket', d.paket.nama], ['Mapel', d.paket.mapel], ['Kelas', d.paket.kelas], ['KKTP', d.paket.kktp === null ? '-' : d.paket.kktp], [],
      ['Siswa dianalisis', r.dianalisis], ['Siswa kelas peserta', r.peserta_kelas], ['Rata-rata', r.rata_rata], ['Median', r.median], ['Simpangan baku', r.simpangan_baku], ['Tertinggi', r.tertinggi], ['Terendah', r.terendah],
      ['Tuntas KKTP', r.tuntas === null ? '-' : r.tuntas], ['Reliabilitas (Cronbach alpha)', d.reliabilitas.alpha === null ? '-' : d.reliabilitas.alpha], ['Kategori reliabilitas', d.reliabilitas.kategori], [], ['Kategori', 'Batas bawah', 'Jumlah siswa']];
    r.sebaran_kategori.forEach(function (s, i) { ring.push([s.kategori, d.kategori[i].batas, s.jumlah]); });
    ring.push([], ['Catatan']); d.peringatan.forEach(function (x) { ring.push([x]); });
    ring.push([], ['Rekomendasi', 'Bagian', 'Tingkat']); d.rekomendasi.forEach(function (x) { ring.push([x.teks, x.bagian, x.tingkat]); });
    lembar('Ringkasan', ring, [70, 30, 14]);
    var cap = [['Kelompok', 'Materi', 'Indikator / Level', 'Jumlah butir', 'Nomor butir', 'Capaian kelas (%)', 'Kategori'].concat(d.kategori.map(function (c) { return 'Siswa ' + c.nama; }))];
    [['Materi', d.materi], ['Indikator', d.indikator], ['Level', d.level]].forEach(function (x) {
      x[1].forEach(function (g) { cap.push([x[0], x[0] === 'Level' ? '' : g.materi, x[0] === 'Materi' ? '' : g.label, g.jumlah_butir, g.nomor.join(', '), g.capaian, g.kategori].concat(g.sebaran.map(function (s) { return s.jumlah; }))); });
    });
    lembar('Capaian', cap, [10, 24, 50, 12, 14, 16, 16]);
    var bt = [['No', 'Tipe', 'Materi', 'Indikator', 'Level', 'Skor maks', 'Rata-rata', 'p', 'Kesukaran', 'Daya pembeda', 'Kategori pembeda', 'Keputusan', 'Kosong', 'Pengecoh lemah']];
    d.butir.forEach(function (b) { bt.push([b.no, b.tipe, b.materi, b.indikator, b.level, b.maks, b.rata, b.p, b.kesukaran, b.daya_pembeda, b.pembeda, b.keputusan, b.kosong, (b.pengecoh_lemah || []).join(', ')]); });
    lembar('Analisis Butir', bt, [5, 8, 20, 45, 6, 9, 9, 6, 10, 12, 16, 18, 8, 14]);
    var so = [['No', 'Tipe', 'Opsi / pernyataan / kriteria', 'Kunci', 'Jumlah / persen', 'Kelompok atas', 'Kelompok bawah']];
    d.butir.forEach(function (b) {
      (b.opsi || []).forEach(function (o) { so.push([b.no, b.tipe, o.k, o.kunci ? 'kunci' : '', o.jumlah, o.atas, o.bawah]); });
      (b.pernyataan || []).forEach(function (x, i) { so.push([b.no, b.tipe, 'Pernyataan ' + (i + 1), x.kunci, x.persen + '% benar', '', '']); });
      (b.kriteria || []).forEach(function (k) { so.push([b.no, b.tipe, k.kriteria, '', k.persen === null ? 'dinilai total saja' : k.persen + '%', '', '']); });
    });
    lembar('Sebaran Jawaban', so, [5, 8, 40, 14, 14, 14, 14]);
    var sw = [['No', 'NISN', 'Nama', 'Nilai akhir', 'Kategori', 'KKTP'].concat(d.indikator.map(function (g) { return g.label; })).concat(['Saran'])];
    d.siswa.forEach(function (s, i) { sw.push([i + 1, s.nisn, s.nama, s.nilai_akhir, s.kategori, s.tuntas === null ? '' : s.tuntas ? 'Tuntas' : 'Belum tuntas'].concat(s.indikator.map(function (g) { return g.capaian; })).concat([s.saran.join(' ')])); });
    lembar('Per Siswa', sw, [5, 14, 26, 10, 16, 12]);
    var sk = [['NISN', 'Nama'].concat(d.soal.map(function (q) { return 'No ' + q.no + ' (maks ' + q.maks + ')'; })).concat(['Total'])];
    d.siswa.forEach(function (s) { sk.push([s.nisn, s.nama].concat(s.skor).concat([s.total])); });
    lembar('Skor Butir', sk, [14, 26]);
    if (d.dikecualikan.length) lembar('Belum Dianalisis', [['NISN', 'Nama', 'Alasan']].concat(d.dikecualikan.map(function (x) { return [x.nisn, x.nama, x.alasan]; })), [14, 26, 40]);
    XLSX.writeFile(wb, 'Analisis_' + String(d.paket.id).replace(/[^A-Za-z0-9_-]/g, '') + '_' + String(d.paket.nama).replace(/[^A-Za-z0-9]+/g, '_').slice(0, 40) + '.xlsx');
  }

  function pasang() {
    var a = akar();
    if (a.getAttribute('data-ah-siap')) return;
    a.setAttribute('data-ah-siap', '1');
    a.addEventListener('click', function (e) {
      var t = e.target.closest('[data-ah-buka],[data-ah-kembali],[data-ah-tab],[data-ah-siswa-buka],[data-ah-siswa-tutup],#ah-unduh,#ah-cetak-kelas,#ah-cetak-semua,#ah-cetak-siswa'); if (!t) return;
      e.preventDefault();
      if (t.hasAttribute('data-ah-buka')) buka(t.getAttribute('data-ah-buka'));
      else if (t.hasAttribute('data-ah-kembali')) muat();
      else if (t.hasAttribute('data-ah-tab')) { S.tab = t.getAttribute('data-ah-tab'); S.siswa = null; tampil(); }
      else if (t.hasAttribute('data-ah-siswa-buka')) { S.siswa = t.getAttribute('data-ah-siswa-buka'); isiTab(); }
      else if (t.hasAttribute('data-ah-siswa-tutup')) { S.siswa = null; isiTab(); }
      else if (t.id === 'ah-unduh') unduh();
      else if (t.id === 'ah-cetak-kelas') cetakKelas();
      else if (t.id === 'ah-cetak-semua') cetakSiswa(S.d.siswa.map(function (x) { return x.id_siswa; }));
      else if (t.id === 'ah-cetak-siswa') cetakSiswa([S.siswa]);
    });
  }

  root.AnalisisHasil = { muat: function () { pasang(); return muat(); } };
})(window);
