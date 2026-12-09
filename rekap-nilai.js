/* Nenamka CALAKAN - Rekap nilai per paket dan peninjauan hasil yang ditahan (guru dan admin).
 * Bergantung pada: NC, XLSX (SheetJS, untuk unduhan Excel). Dipasang pada elemen #rk-akar. */
(function (root) {
  'use strict';
  var S = { id: null, data: null, urut: 'nama', saring: '' };
  var STATUS = {
    selesai: ['Selesai', 'bg-green-100 text-green-800'],
    menunggu_uraian: ['Menunggu penilaian uraian', 'bg-amber-100 text-amber-800'],
    perlu_ditinjau: ['Perlu ditinjau', 'bg-red-100 text-red-800'],
    mengerjakan: ['Sedang mengerjakan', 'bg-blue-100 text-blue-800'],
    belum_mengerjakan: ['Belum mengerjakan', 'bg-gray-100 text-gray-600']
  };
  function $(id) { return document.getElementById(id); }
  function esc(s) { return NC.esc(s); }
  function akar() { return $('rk-akar'); }
  function fmt(n) { return n === null || n === undefined ? '-' : String(n).replace('.', ','); }
  function tgl(ms) { return ms ? new Date(ms).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'; }
  function jamDetik(ms) { return new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); }

  // ---------- daftar paket ----------
  function muat() {
    NC.loader(true);
    return NC.api('rekap_paket_daftar').then(function (j) {
      if (!j.ok) { NC.toast(j.pesan || 'Gagal memuat.', 'galat'); return; }
      var h = '<h2 class="text-2xl font-bold text-blue-900 mb-1">Rekap Nilai</h2><p class="text-sm text-gray-600 mb-4">Pilih paket untuk melihat nilai seluruh siswa. Siswa yang belum mengerjakan tampil tetapi tidak dihitung di rata-rata.</p>';
      if (!j.paket.length) h += '<div class="bg-white rounded-xl border p-8 text-center text-gray-500">Belum ada paket yang disetujui.</div>';
      else {
        h += '<div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm text-left"><thead class="bg-gray-50 text-gray-600 text-xs uppercase"><tr><th class="px-3 py-2">Paket</th><th class="px-3 py-2">Mapel</th><th class="px-3 py-2">Kelas</th><th class="px-3 py-2">Peserta</th><th class="px-3 py-2">Sudah selesai</th><th class="px-3 py-2">Perlu ditinjau</th><th class="px-3 py-2"></th></tr></thead><tbody>';
        j.paket.forEach(function (p) {
          h += '<tr class="border-t"><td class="px-3 py-2"><div class="font-medium">' + esc(p.nama) + '</div><div class="text-xs text-gray-500">' + esc(p.id) + '</div></td><td class="px-3 py-2">' + esc(p.mapel) + '</td><td class="px-3 py-2">' + esc(p.kelas) +
            '</td><td class="px-3 py-2">' + p.peserta + '</td><td class="px-3 py-2">' + p.selesai + '</td><td class="px-3 py-2">' + (p.perlu_ditinjau ? '<span class="px-2 py-0.5 rounded-full text-xs bg-red-100 text-red-800">' + p.perlu_ditinjau + '</span>' : '0') +
            '</td><td class="px-3 py-2 text-right"><button class="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm" data-rk-buka="' + esc(p.id) + '">Buka rekap</button></td></tr>';
        });
        h += '</tbody></table></div>';
      }
      akar().innerHTML = h;
    }).catch(function () { NC.toast('Tidak dapat terhubung ke server.', 'galat'); }).then(function () { NC.loader(false); });
  }

  // ---------- rekap satu paket ----------
  function buka(id, diam) {
    S.id = id;
    if (!diam) NC.loader(true);
    return NC.api('rekap_muat', { id_paket: id }).then(function (j) {
      if (!j.ok) { NC.toast(j.pesan || 'Gagal memuat rekap.', 'galat'); return; }
      S.data = j; tampil();
    }).catch(function () { NC.toast('Tidak dapat terhubung ke server.', 'galat'); }).then(function () { if (!diam) NC.loader(false); });
  }

  function kartu(label, nilai, kelas) {
    return '<div class="bg-white rounded-xl border p-3"><div class="text-xs text-gray-500">' + label + '</div><div class="text-xl font-bold ' + (kelas || 'text-blue-900') + '">' + nilai + '</div></div>';
  }

  function urutkan(daftar) {
    var u = S.urut, salin = daftar.slice();
    var nilai = function (r) { return r.nilai_akhir === null ? null : r.nilai_akhir; };
    var perhatian = { perlu_ditinjau: 0, menunggu_uraian: 1, mengerjakan: 2, belum_mengerjakan: 3, selesai: 4 };
    salin.sort(function (a, b) {
      if (u === 'terendah' || u === 'tertinggi') {
        var x = nilai(a), y = nilai(b);
        if (x === null && y === null) return a.nama < b.nama ? -1 : 1;
        if (x === null) return 1; if (y === null) return -1;
        return u === 'terendah' ? x - y : y - x;
      }
      if (u === 'status') return perhatian[a.status] - perhatian[b.status] || (a.nama < b.nama ? -1 : 1);
      return a.nama < b.nama ? -1 : a.nama > b.nama ? 1 : 0;
    });
    return salin;
  }

  function tampil() {
    var d = S.data, rg = d.ringkasan, kk = d.paket.kktp;
    var h = '<button class="text-sm text-blue-700 hover:underline mb-2" data-rk-kembali="1"><i class="fa-solid fa-arrow-left mr-1"></i>Daftar paket</button>' +
      '<div class="flex flex-wrap items-center justify-between gap-2 mb-3"><h2 class="text-xl font-bold text-blue-900">' + esc(d.paket.nama) + ' <span class="text-sm font-normal text-gray-500">(kelas ' + esc(d.paket.kelas) + (kk !== null ? ', KKTP ' + kk : '') + ')</span></h2>' +
      '<div class="flex flex-wrap gap-2">' + (root.BeritaAcara ? '<button id="rk-ba" class="px-4 py-2 bg-white border border-gray-300 hover:bg-gray-50 rounded-lg text-sm font-medium"><i class="fa-solid fa-file-signature mr-1"></i>Berita acara</button>' : '') +
      '<button id="rk-unduh" class="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium"><i class="fa-solid fa-file-excel mr-1"></i>Unduh Excel</button></div></div>' +
      '<div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 mb-4">' +
      kartu('Peserta', rg.peserta) + kartu('Dihitung', rg.dihitung) + kartu('Rata-rata', fmt(rg.rata_rata), 'text-green-700') + kartu('Tertinggi', fmt(rg.tertinggi)) + kartu('Terendah', fmt(rg.terendah)) +
      kartu('Tuntas', rg.tuntas === null ? '-' : rg.tuntas) + kartu('Belum tuntas', rg.belum_tuntas === null ? '-' : rg.belum_tuntas, 'text-red-700') + kartu('Belum mengerjakan', rg.belum_mengerjakan, 'text-gray-700') + '</div>';
    var catatan = [];
    if (rg.perlu_ditinjau) catatan.push('<b>' + rg.perlu_ditinjau + '</b> hasil ditahan karena pelanggaran dan perlu ditinjau');
    if (rg.menunggu_uraian) catatan.push('<b>' + rg.menunggu_uraian + '</b> menunggu penilaian uraian');
    if (rg.sedang_mengerjakan) catatan.push('<b>' + rg.sedang_mengerjakan + '</b> sedang mengerjakan');
    if (catatan.length) h += '<div class="bg-amber-50 border border-amber-200 text-amber-900 rounded-lg p-3 mb-3 text-sm">' + catatan.join('; ') + '. Hasil-hasil ini belum masuk rata-rata.</div>';
    h += '<div class="flex flex-wrap items-center gap-2 mb-2"><label class="text-sm">Urutkan <select id="rk-urut" class="border border-gray-300 rounded-lg px-2 py-1 ml-1">' +
      [['nama', 'Nama (A-Z)'], ['terendah', 'Nilai terendah'], ['tertinggi', 'Nilai tertinggi'], ['status', 'Perlu perhatian dulu']].map(function (o) { return '<option value="' + o[0] + '"' + (S.urut === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<input id="rk-cari" type="search" placeholder="Cari nama atau NISN" value="' + esc(S.saring) + '" class="border border-gray-300 rounded-lg px-3 py-1 text-sm"></div>';
    h += '<div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm text-left"><thead class="bg-gray-50 text-gray-600 text-xs uppercase"><tr><th class="px-3 py-2">No</th><th class="px-3 py-2">NISN</th><th class="px-3 py-2">Nama</th><th class="px-3 py-2">PG</th><th class="px-3 py-2">Uraian</th><th class="px-3 py-2">Nilai akhir</th><th class="px-3 py-2">Status</th><th class="px-3 py-2">Pindah tab</th><th class="px-3 py-2">Tambahan waktu</th><th class="px-3 py-2"></th></tr></thead><tbody id="rk-tbody"></tbody></table></div>';
    akar().innerHTML = h;
    isiTabel();
  }

  function isiTabel() {
    var d = S.data, kk = d.paket.kktp, q = S.saring.toLowerCase();
    var daftar = urutkan(d.siswa).filter(function (r) { return !q || r.nama.toLowerCase().indexOf(q) >= 0 || r.nisn.indexOf(q) >= 0; });
    var h = '';
    daftar.forEach(function (r, i) {
      var st = STATUS[r.status] || [r.status, 'bg-gray-100'];
      var rendah = r.tuntas === false;
      h += '<tr class="border-t ' + (rendah ? 'bg-red-50' : '') + '" data-rk-baris="' + esc(r.id_sesi) + '"><td class="px-3 py-2">' + (i + 1) + '</td><td class="px-3 py-2 font-mono text-xs">' + esc(r.nisn) + '</td><td class="px-3 py-2 font-medium">' + esc(r.nama) +
        (r.percobaan > 1 ? ' <span class="text-xs text-gray-500">(susulan ke-' + (r.percobaan - 1) + ')</span>' : '') + '</td><td class="px-3 py-2">' + fmt(r.nilai_pg) + '</td><td class="px-3 py-2">' + fmt(r.nilai_uraian) + '</td>' +
        '<td class="px-3 py-2 font-bold ' + (rendah ? 'text-red-700' : '') + '">' + fmt(r.nilai_akhir) + (r.tuntas === true ? ' <span class="text-xs font-normal text-green-700">Tuntas</span>' : r.tuntas === false ? ' <span class="text-xs font-normal text-red-700">Belum tuntas</span>' : '') + '</td>' +
        '<td class="px-3 py-2"><span class="px-2 py-0.5 rounded-full text-xs ' + st[1] + '">' + st[0] + '</span></td><td class="px-3 py-2">' + (r.pindah_tab ? '<span class="' + (r.pindah_tab >= d.paket.batas_pelanggaran ? 'text-red-700 font-semibold' : '') + '">' + r.pindah_tab + '</span>' : '0') + '</td>' +
        '<td class="px-3 py-2">' + (r.tambahan_menit ? '<span class="text-amber-800 cursor-help" title="' + esc(r.tambahan_rincian) + '" data-rk-tambah>+' + r.tambahan_menit + ' mnt <i class="fa-solid fa-circle-info"></i></span>' : '-') + '</td>' +
        '<td class="px-3 py-2 text-right">' + (r.status === 'perlu_ditinjau' ? '<button class="px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs" data-rk-tinjau="' + esc(r.id_sesi) + '">Tinjau</button>' : '') + '</td></tr>';
    });
    $('rk-tbody').innerHTML = h || '<tr><td colspan="10" class="px-3 py-6 text-center text-gray-500">Tidak ada siswa yang cocok.</td></tr>';
  }

  // ---------- unduh Excel ----------
  function unduh() {
    if (typeof XLSX === 'undefined') { NC.toast('Pustaka Excel belum termuat. Periksa internet lalu muat ulang halaman.', 'galat'); return; }
    var d = S.data, rg = d.ringkasan;
    var tabel = [['No', 'NISN', 'Nama', 'Kelas', 'Nilai PG', 'Nilai Uraian', 'Nilai Akhir', 'Status', 'Ketuntasan', 'Pindah tab', 'Soal terjawab', 'Total soal', 'Waktu selesai', 'Tambahan waktu (menit)', 'Rincian tambahan waktu']];
    urutkan(d.siswa).forEach(function (r, i) {
      tabel.push([i + 1, r.nisn, r.nama, r.kelas, r.nilai_pg, r.nilai_uraian, r.nilai_akhir, (STATUS[r.status] || [r.status])[0],
        r.tuntas === true ? 'Tuntas' : r.tuntas === false ? 'Belum tuntas' : '', r.pindah_tab, r.terjawab, r.total_soal, r.waktu_selesai ? new Date(r.waktu_selesai).toLocaleString('id-ID') : '', r.tambahan_menit || 0, r.tambahan_rincian || '']);
    });
    var ring = [['Paket', d.paket.nama], ['Kelas', d.paket.kelas], ['KKTP', d.paket.kktp === null ? '-' : d.paket.kktp], [], ['Peserta (seluruh siswa kelas)', rg.peserta], ['Nilai yang dihitung', rg.dihitung], ['Rata-rata', rg.rata_rata === null ? '-' : rg.rata_rata], ['Tertinggi', rg.tertinggi === null ? '-' : rg.tertinggi],
      ['Terendah', rg.terendah === null ? '-' : rg.terendah], ['Tuntas', rg.tuntas === null ? '-' : rg.tuntas], ['Belum tuntas', rg.belum_tuntas === null ? '-' : rg.belum_tuntas], ['Belum mengerjakan (tidak dihitung)', rg.belum_mengerjakan],
      ['Sedang mengerjakan', rg.sedang_mengerjakan], ['Menunggu penilaian uraian', rg.menunggu_uraian], ['Perlu ditinjau (tidak dihitung)', rg.perlu_ditinjau]];
    var wb = XLSX.utils.book_new();
    var ws = XLSX.utils.aoa_to_sheet(tabel); ws['!cols'] = [{ wch: 5 }, { wch: 14 }, { wch: 28 }, { wch: 8 }, { wch: 9 }, { wch: 11 }, { wch: 11 }, { wch: 26 }, { wch: 14 }, { wch: 10 }, { wch: 13 }, { wch: 10 }, { wch: 20 }, { wch: 12 }, { wch: 60 }];
    XLSX.utils.book_append_sheet(wb, ws, 'Rekap');
    var w2 = XLSX.utils.aoa_to_sheet(ring); w2['!cols'] = [{ wch: 36 }, { wch: 40 }];
    XLSX.utils.book_append_sheet(wb, w2, 'Ringkasan');
    XLSX.writeFile(wb, 'Rekap_' + String(d.paket.id).replace(/[^A-Za-z0-9_-]/g, '') + '_' + String(d.paket.nama).replace(/[^A-Za-z0-9]+/g, '_').slice(0, 40) + '.xlsx');
  }

  // ---------- peninjauan hasil yang ditahan ----------
  function modalTinjau() {
    if ($('rk-modal')) return;
    var m = document.createElement('div');
    m.id = 'rk-modal'; m.className = 'fixed inset-0 bg-black/60 z-[85] hidden flex items-center justify-center p-4';
    m.innerHTML = '<div class="bg-white p-6 rounded-2xl max-w-lg w-full shadow-2xl max-h-[90vh] overflow-y-auto"><h3 id="rk-m-judul" class="text-lg font-bold text-gray-800 mb-1"></h3><div id="rk-m-isi" class="text-sm text-gray-700 mb-3"></div>' +
      '<label class="block text-sm font-medium mb-1" for="rk-m-catatan">Catatan keputusan (opsional)</label><textarea id="rk-m-catatan" maxlength="500" rows="2" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm mb-3"></textarea>' +
      '<p id="rk-m-galat" class="hidden text-sm text-red-600 mb-3"></p><div class="flex flex-col sm:flex-row gap-2">' +
      '<button id="rk-m-batal" type="button" class="sm:flex-none px-4 py-2.5 bg-gray-200 hover:bg-gray-300 rounded-lg font-medium">Tutup</button>' +
      '<button id="rk-m-susulan" type="button" class="flex-1 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg font-semibold">Beri ujian susulan</button>' +
      '<button id="rk-m-terima" type="button" class="flex-1 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold">Terima nilai</button></div></div>';
    document.body.appendChild(m);
    $('rk-m-batal').addEventListener('click', function () { m.classList.add('hidden'); });
  }

  function tinjau(idSesi) {
    modalTinjau();
    NC.loader(true);
    NC.api('tinjau_detail', { id_sesi: idSesi }).then(function (j) {
      if (!j.ok) { NC.toast(j.pesan || 'Gagal memuat bukti.', 'galat'); return; }
      $('rk-m-judul').textContent = 'Tinjau hasil: ' + j.nama;
      var h = '<div class="text-xs text-gray-500 mb-2">NISN ' + esc(j.nisn) + ' &middot; ' + esc(j.paket) + '</div>' +
        '<div class="grid grid-cols-2 gap-2 mb-3"><div class="bg-gray-50 rounded-lg p-2">Mulai: <b>' + tgl(j.waktu_mulai) + '</b></div><div class="bg-gray-50 rounded-lg p-2">Kirim: <b>' + tgl(j.waktu_selesai) + '</b></div>' +
        '<div class="bg-gray-50 rounded-lg p-2">Soal terjawab: <b>' + j.terjawab + ' dari ' + j.total_soal + '</b></div><div class="bg-gray-50 rounded-lg p-2">Nilai sementara (PG): <b>' + fmt(j.nilai_pg) + '</b></div></div>';
      var durasi = j.waktu_selesai && j.waktu_mulai ? Math.round((j.waktu_selesai - j.waktu_mulai) / 600) / 100 : null;
      h += '<div class="mb-1 font-semibold">Pelanggaran tercatat server (' + j.pelanggaran.length + ' dari batas ' + j.batas + ')</div>';
      if (durasi !== null) h += '<div class="text-xs text-gray-600 mb-1">Lama ujian: ' + String(durasi).replace('.', ',') + ' menit dari ' + j.durasi_menit + ' menit.</div>';
      h += '<table class="w-full text-xs mb-2"><thead class="text-gray-500"><tr><th class="text-left py-1">#</th><th class="text-left">Jam</th><th class="text-left">Menit ke-</th><th class="text-left">Lama di luar</th></tr></thead><tbody>';
      j.pelanggaran.forEach(function (p, i) { h += '<tr class="border-t"><td class="py-1">' + (i + 1) + '</td><td>' + jamDetik(p.waktu) + '</td><td>' + (p.menit_ke === null ? '-' : String(p.menit_ke).replace('.', ',')) + '</td><td>' + (p.lama_detik === null ? '-' : p.lama_detik + ' dtk') + '</td></tr>'; });
      h += '</tbody></table><div class="text-xs text-gray-500">Pola yang rapat dalam waktu singkat di awal ujian patut dicurigai sebagai upaya mengirim lebih awal; pola yang tersebar sepanjang ujian lebih mungkin gangguan atau pencarian jawaban. Keputusan ada pada guru.</div>';
      $('rk-m-isi').innerHTML = h;
      $('rk-m-catatan').value = ''; $('rk-m-galat').classList.add('hidden');
      var putus = function (keputusan) {
        NC.loader(true);
        NC.api('tinjau_putuskan', { id_sesi: idSesi, keputusan: keputusan, catatan: $('rk-m-catatan').value }).then(function (r) {
          if (!r.ok) { $('rk-m-galat').textContent = r.pesan || 'Gagal menyimpan keputusan.'; $('rk-m-galat').classList.remove('hidden'); return; }
          $('rk-modal').classList.add('hidden');
          NC.toast(keputusan === 'terima' ? 'Nilai diterima.' : 'Ujian susulan diberikan. Pastikan jadwal paket masih berlangsung (atur di Paket Soal).');
          buka(S.id, true);
        }).catch(function () { $('rk-m-galat').textContent = 'Tidak dapat terhubung ke server.'; $('rk-m-galat').classList.remove('hidden'); }).then(function () { NC.loader(false); });
      };
      $('rk-m-terima').onclick = function () { putus('terima'); };
      $('rk-m-susulan').onclick = function () { putus('susulan'); };
      $('rk-modal').classList.remove('hidden');
    }).catch(function () { NC.toast('Tidak dapat terhubung ke server.', 'galat'); }).then(function () { NC.loader(false); });
  }

  function pasang() {
    var a = akar();
    if (a.getAttribute('data-rk-siap')) return;
    a.setAttribute('data-rk-siap', '1');
    a.addEventListener('click', function (e) {
      var t = e.target.closest('[data-rk-buka],[data-rk-kembali],[data-rk-tinjau],[data-rk-tambah],#rk-unduh,#rk-ba'); if (!t) return;
      if (t.id === 'rk-ba') { root.BeritaAcara.buka(S.id); return; }
      if (t.hasAttribute('data-rk-tambah')) { NC.toast('Tambahan waktu: ' + t.getAttribute('title')); return; }
      if (t.hasAttribute('data-rk-buka')) buka(t.getAttribute('data-rk-buka'));
      else if (t.hasAttribute('data-rk-kembali')) muat();
      else if (t.hasAttribute('data-rk-tinjau')) tinjau(t.getAttribute('data-rk-tinjau'));
      else unduh();
    });
    a.addEventListener('change', function (e) { if (e.target.id === 'rk-urut') { S.urut = e.target.value; isiTabel(); } });
    a.addEventListener('input', function (e) { if (e.target.id === 'rk-cari') { S.saring = e.target.value; isiTabel(); } });
  }

  root.RekapNilai = { muat: function () { pasang(); return muat(); } };
})(window);
