/* Nenamka CALAKAN - Antarmuka unggah paket soal (ZIP) untuk dashboard admin (Tahap 4B-2).
 * Bergantung pada: NC, PaketValidasi, XLSX (SheetJS), JSZip. */
(function (root) {
  'use strict';
  var MAKS_GAMBAR = 3 * 1024 * 1024;
  var EKS_GAMBAR = /\.(png|jpe?g|gif|webp)$/i;

  function dasar(path) { return String(path).split('/').pop(); }
  function galat(lembar, pesan) { return { lembar: lembar, baris: 0, kolom: '', pesan: pesan }; }

  /** Membaca ZIP paket: satu berkas Excel + folder gambar/. Mengembalikan hasil pemeriksaan lengkap. */
  function bacaZip(zip, dep) {
    var PV = dep.PaketValidasi, XL = dep.XLSX;
    var berkas = Object.keys(zip.files).filter(function (n) {
      return !zip.files[n].dir && !/(^|\/)__MACOSX\//.test(n) && dasar(n).charAt(0) !== '.';
    });
    var excel = berkas.filter(function (n) { return /\.xlsx$/i.test(n) && dasar(n).indexOf('~$') !== 0; });
    var gambar = {}, ganda = {}, lain = [];
    berkas.forEach(function (n) {
      if (!EKS_GAMBAR.test(n)) return;
      if (!/(^|\/)gambar\//i.test(n)) { lain.push(n); return; }
      var k = dasar(n).toLowerCase();
      if (gambar[k]) ganda[dasar(n)] = true;
      gambar[k] = { nama: dasar(n), entri: zip.files[n] };
    });
    var g0 = [];
    if (excel.length !== 1) {
      g0.push(galat('ZIP', excel.length ? 'ZIP berisi lebih dari satu berkas Excel (' + excel.length + '). Satu ZIP hanya boleh memuat satu paket.' : 'Berkas Excel (.xlsx) tidak ditemukan di dalam ZIP.'));
      return Promise.resolve({ galat: g0, peringatan: [], data: null, ringkasan: null, gambar: {} });
    }
    Object.keys(ganda).forEach(function (n) { g0.push(galat('ZIP', 'Nama gambar ganda di folder gambar: ' + n)); });
    return zip.files[excel[0]].async('uint8array').then(function (u8) {
      var wb = XL.read(u8, { type: 'array' });
      var peta = {};
      wb.SheetNames.forEach(function (n) { peta[n.trim().toLowerCase()] = wb.Sheets[n]; });
      var aoa = function (nm) { return peta[nm] ? XL.utils.sheet_to_json(peta[nm], { header: 1, raw: true, defval: '' }) : null; };
      var p = aoa('paket'), s = aoa('soal'), r = aoa('rubrik');
      var mentah = PV.baca(p || [], s || [], r || []);
      var hasil = PV.validasi(mentah, { fileGambar: Object.keys(gambar).map(function (k) { return gambar[k].nama; }) });
      hasil.mentah = mentah;
      hasil.galat = g0.concat(hasil.galat);
      hasil.peringatan = hasil.peringatan || [];
      if (r === null) hasil.peringatan.push(galat('Rubrik', 'Sheet Rubrik tidak ada (hanya perlu bila ada soal uraian).'));
      lain.forEach(function (n) { hasil.peringatan.push(galat('ZIP', 'Gambar di luar folder gambar/ diabaikan: ' + n)); });

      // gambar yang dipakai soal: periksa ukuran; sisanya hanya peringatan
      var dipakai = {};
      if (hasil.data) hasil.data.soal.forEach(function (x) { if (x.gambar) dipakai[String(x.gambar).toLowerCase()] = true; });
      Object.keys(gambar).forEach(function (k) {
        if (!dipakai[k]) hasil.peringatan.push(galat('Gambar', gambar[k].nama + ' tidak dipakai oleh soal mana pun dan tidak akan diunggah.'));
      });
      var pakai = Object.keys(dipakai).filter(function (k) { return gambar[k]; });
      return Promise.all(pakai.map(function (k) {
        return gambar[k].entri.async('uint8array').then(function (b) {
          if (b.length > MAKS_GAMBAR) hasil.galat.push(galat('Gambar', gambar[k].nama + ' lebih dari 3 MB. Kecilkan ukurannya.'));
        });
      })).then(function () {
        var keluar = {};
        pakai.forEach(function (k) { keluar[gambar[k].nama] = gambar[k].entri; });
        hasil.gambar = keluar;
        return hasil;
      });
    });
  }

  var api = { bacaZip: bacaZip };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // ===================== ANTARMUKA (browser) =====================
  var S = { siap: false, hasil: null };
  function $(id) { return document.getElementById(id); }
  function esc(s) { return NC.esc(s); }

  function daftarGalat(arr, kelas) {
    return '<ul class="' + kelas + ' text-sm list-disc pl-5 space-y-0.5">' + arr.slice(0, 100).map(function (g) {
      return '<li>' + esc(PaketValidasi.teksGalat(g)) + '</li>';
    }).join('') + (arr.length > 100 ? '<li>... dan ' + (arr.length - 100) + ' lainnya</li>' : '') + '</ul>';
  }

  function tampilPratinjau(h) {
    var a = [], rk = h.ringkasan;
    if (h.galat.length) {
      a.push('<div class="bg-red-50 border border-red-200 rounded-lg p-3 mb-3"><p class="font-semibold text-red-800 mb-1">Ada ' + h.galat.length + ' masalah. Perbaiki berkas lalu pilih ulang ZIP.</p>' + daftarGalat(h.galat, 'text-red-800') + '</div>');
    } else if (rk) {
      var tipe = Object.keys(rk.per_tipe).filter(function (t) { return rk.per_tipe[t].n; }).map(function (t) { return t + ' ' + rk.per_tipe[t].n; }).join(', ');
      a.push('<div class="bg-green-50 border border-green-200 rounded-lg p-3 mb-3 text-green-900"><p class="font-semibold"><i class="fa-solid fa-circle-check mr-1"></i>Berkas lolos pemeriksaan.</p>' +
        '<p class="text-sm mt-1">Paket: <b>' + esc(h.data.paket.nama) + '</b> (' + esc(h.data.paket.mapel) + ', kelas ' + esc(h.data.paket.kelas.join(', ')) + ')</p>' +
        '<p class="text-sm">' + rk.jumlah_soal + ' soal (' + esc(tipe) + '), total skor ' + rk.total_skor + ', gambar yang akan diunggah: ' + Object.keys(h.gambar).length + '.</p></div>');
    }
    if (h.peringatan.length) a.push('<div class="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-3"><p class="font-semibold text-amber-800 mb-1">Catatan</p>' + daftarGalat(h.peringatan, 'text-amber-800') + '</div>');
    $('pk-pratinjau').innerHTML = a.join('');
    $('pk-simpan').classList.toggle('hidden', !!h.galat.length || !h.data);
    $('pk-simpan').disabled = false;
  }

  function pilihBerkas(file) {
    S.hasil = null;
    $('pk-simpan').classList.add('hidden');
    $('pk-pratinjau').innerHTML = '';
    if (!file) return;
    if (typeof JSZip === 'undefined' || typeof XLSX === 'undefined') { NC.toast('Pustaka ZIP/Excel belum termuat. Periksa internet lalu muat ulang halaman.', 'galat'); return; }
    if (!/\.zip$/i.test(file.name)) { NC.toast('Pilih berkas berekstensi .zip', 'galat'); return; }
    NC.loader(true, 'Memeriksa berkas...');
    JSZip.loadAsync(file).then(function (zip) {
      return bacaZip(zip, { PaketValidasi: PaketValidasi, XLSX: XLSX });
    }).then(function (h) { S.hasil = h; tampilPratinjau(h); })
      .catch(function () { NC.toast('ZIP tidak dapat dibaca. Pastikan berkas ZIP dan Excel tidak rusak.', 'galat'); })
      .then(function () { NC.loader(false); });
  }

  function unggahGambar(daftar, i, peta) {
    if (i >= daftar.length) return Promise.resolve(peta);
    var nama = daftar[i];
    NC.loader(true, 'Mengunggah gambar ' + (i + 1) + ' dari ' + daftar.length + '...');
    return S.hasil.gambar[nama].async('base64').then(function (b64) {
      return NC.api('gambar_unggah', { nama: nama, base64: b64 }, 90000);
    }).then(function (j) {
      if (!j.ok) throw new Error(j.pesan || 'Gagal mengunggah ' + nama);
      peta[nama] = j.id_file;
      return unggahGambar(daftar, i + 1, peta);
    });
  }

  function simpan() {
    var h = S.hasil;
    if (!h || h.galat.length || !h.data) return;
    $('pk-simpan').disabled = true;
    var mentah = h.mentah;
    unggahGambar(Object.keys(h.gambar), 0, {}).then(function (peta) {
      NC.loader(true, 'Menyimpan paket...');
      return NC.api('paket_unggah', { mentah: mentah, gambar: peta }, 60000);
    }).then(function (j) {
      if (!j.ok) {
        $('pk-pratinjau').innerHTML = '<div class="bg-red-50 border border-red-200 rounded-lg p-3 text-red-800"><p class="font-semibold">' + esc(j.pesan || 'Gagal menyimpan paket.') + '</p>' + (j.galat ? daftarGalat(j.galat, 'text-red-800') : '') + '</div>';
        $('pk-simpan').disabled = false;
        return;
      }
      $('pk-pratinjau').innerHTML = '<div class="bg-green-50 border border-green-200 rounded-lg p-3 text-green-900"><p class="font-semibold"><i class="fa-solid fa-circle-check mr-1"></i>Paket tersimpan sebagai draf: ' + esc(j.id_paket) + ' (' + j.jumlah_soal + ' soal, total skor ' + j.total_skor + ').</p></div>';
      $('pk-simpan').classList.add('hidden');
      $('pk-berkas').value = '';
      S.hasil = null;
      muat(true);
    }).catch(function (e) {
      NC.toast((e && e.message) || 'Koneksi terputus. Periksa daftar paket sebelum mengulang.', 'galat');
      $('pk-simpan').disabled = false;
    }).then(function () { NC.loader(false); });
  }

  function muat(diam) {
    if (!S.siap) {
      S.siap = true;
      $('pk-berkas').addEventListener('change', function () { pilihBerkas(this.files[0]); });
      $('pk-simpan').addEventListener('click', simpan);
      $('pk-tbody').addEventListener('click', function (e) {
        var b = e.target.closest('[data-aksi]'); if (!b) return;
        var aksi = b.getAttribute('data-aksi'), id = b.getAttribute('data-id');
        var tanya = window.tanyaAdmin || function (j, t) { return Promise.resolve(window.confirm(j + '\n' + t)); };
        var data = { id: id }, api = 'paket_' + aksi, judul, teks, ya;
        if (aksi === 'hapus') { judul = 'Hapus paket?'; teks = 'Paket ' + id + ' beserta soalnya akan dihapus. Gambar di Drive tidak ikut terhapus.'; ya = 'Hapus'; }
        else if (aksi === 'ajukan') { judul = 'Ajukan paket?'; teks = 'Paket ' + id + ' dikirim ke admin untuk disetujui. Selama diajukan, isinya tidak bisa diubah.'; ya = 'Ajukan'; }
        else if (aksi === 'setujui') { judul = 'Setujui paket?'; teks = 'Paket ' + id + ' disetujui dan siap dijadwalkan untuk ujian.'; ya = 'Setujui'; }
        else if (aksi === 'tolak') {
          var alasan = window.prompt('Alasan penolakan paket ' + id + ' (akan dibaca guru):');
          if (alasan === null) return;
          if (!alasan.trim()) { NC.toast('Alasan penolakan wajib diisi.', 'galat'); return; }
          data.catatan = alasan.trim();
        } else return;
        (judul ? tanya(judul, teks, ya) : Promise.resolve(true)).then(function (lanjut) {
          if (!lanjut) return;
          NC.loader(true);
          NC.api(api, data).then(function (j) {
            if (!j.ok) { NC.toast(j.pesan || 'Aksi gagal.', 'galat'); return; }
            NC.toast({ hapus: 'Paket dihapus.', ajukan: 'Paket diajukan ke admin.', setujui: 'Paket disetujui.', tolak: 'Paket ditolak.' }[aksi]);
            muat(true);
          }).catch(function () { NC.toast('Tidak dapat terhubung ke server.', 'galat'); }).then(function () { NC.loader(false); });
        });
      });
    }
    if (!diam) NC.loader(true);
    return NC.api('paket_daftar').then(function (j) {
      if (!j.ok) { NC.toast(j.pesan || 'Gagal memuat paket.', 'galat'); return; }
      var admin = NC.sesi().profil.peran === 'admin';
      var WARNA = { draf: 'bg-gray-100', diajukan: 'bg-amber-100 text-amber-800', disetujui: 'bg-green-100 text-green-800', ditolak: 'bg-red-100 text-red-800' };
      function tombol(aksi, id, ikon, warna, judul) { return '<button class="' + warna + ' mx-1" data-aksi="' + aksi + '" data-id="' + esc(id) + '" title="' + judul + '"><i class="fa-solid ' + ikon + '"></i></button>'; }
      $('pk-tbody').innerHTML = j.paket.length ? j.paket.map(function (p) {
        var aks = '';
        if (p.status === 'draf' || p.status === 'ditolak') aks += tombol('ajukan', p.id, 'fa-paper-plane', 'text-blue-600 hover:text-blue-800', 'Ajukan ke admin');
        if (admin && (p.status === 'diajukan' || p.status === 'draf')) aks += tombol('setujui', p.id, 'fa-circle-check', 'text-green-600 hover:text-green-800', 'Setujui');
        if (admin && p.status === 'diajukan') aks += tombol('tolak', p.id, 'fa-circle-xmark', 'text-amber-600 hover:text-amber-800', 'Tolak');
        if (p.status === 'draf' || p.status === 'ditolak') aks += tombol('hapus', p.id, 'fa-trash', 'text-red-600 hover:text-red-800', 'Hapus');
        return '<tr class="border-t"><td class="px-3 py-2">' + esc(p.id) + '</td><td class="px-3 py-2"><div class="font-medium">' + esc(p.nama) + '</div><div class="text-xs text-gray-500">oleh ' + esc(p.pembuat || '-') + '</div></td><td class="px-3 py-2">' + esc(p.mapel) +
          '</td><td class="px-3 py-2">' + esc(p.kelas) + '</td><td class="px-3 py-2">' + p.jumlah_soal + '</td><td class="px-3 py-2">' + p.total_skor +
          '</td><td class="px-3 py-2"><span class="px-2 py-0.5 rounded-full text-xs ' + (WARNA[p.status] || 'bg-gray-100') + '">' + esc(p.status) + '</span>' +
          (p.status === 'ditolak' && p.catatan_admin ? '<div class="text-xs text-red-700 mt-1">' + esc(p.catatan_admin) + '</div>' : '') +
          '</td><td class="px-3 py-2 text-right whitespace-nowrap">' + aks + '</td></tr>';
      }).join('') : '<tr><td colspan="8" class="px-3 py-6 text-center text-gray-500">Belum ada paket. Unggah ZIP paket soal di atas.</td></tr>';
    }).catch(function () { NC.toast('Tidak dapat terhubung ke server.', 'galat'); })
      .then(function () { if (!diam) NC.loader(false); });
  }

  api.muat = muat;
  root.PaketAdmin = api;
})(typeof window !== 'undefined' ? window : globalThis);
