/* Nenamka CALAKAN - Pantau ujian (pengawas dan admin): status siswa, reset login, tambah waktu, berita acara.
 * Bergantung pada: NC, BeritaAcara (berita-acara.js), window.tanyaAdmin (dialog konfirmasi). Dipasang pada elemen #pu-akar.
 * Pengawas TIDAK dapat: mengirim jawaban siswa, memutuskan nilai atau susulan, mengubah jadwal. */
(function (root) {
  'use strict';
  var SEGAR_MS = 30000;
  var S = { id: null, data: null, offset: 0, saring: '', segarId: null, detikId: null, diperbarui: 0, sibuk: false };
  var STATUS = {
    belum_masuk: ['Belum masuk', 'bg-gray-100 text-gray-700'],
    mengerjakan: ['Mengerjakan', 'bg-blue-100 text-blue-800'],
    waktu_habis: ['Waktu habis, belum terkirim', 'bg-orange-100 text-orange-800'],
    selesai: ['Selesai', 'bg-green-100 text-green-800'],
    ditahan: ['Ditahan (ditinjau guru)', 'bg-red-100 text-red-800'],
    menunggu_susulan: ['Menunggu ujian susulan', 'bg-purple-100 text-purple-800']
  };
  var FASE = { akan_datang: ['Akan dimulai', 'bg-amber-100 text-amber-800'], berlangsung: ['Berlangsung', 'bg-green-100 text-green-800'], berakhir: ['Berakhir', 'bg-gray-100 text-gray-600'] };
  function $(id) { return document.getElementById(id); }
  function esc(s) { return NC.esc(s); }
  function akar() { return $('pu-akar'); }
  function dua(n) { return (n < 10 ? '0' : '') + n; }
  function jam(ms) { var d = new Date(ms); return dua(d.getHours()) + '.' + dua(d.getMinutes()); }
  function jamDetik(ms) { var d = new Date(ms); return jam(ms) + '.' + dua(d.getSeconds()); }
  function sekarang() { return Date.now() + S.offset; }
  function sisaTeks(ms) {
    if (ms <= 0) return '00:00';
    var t = Math.floor(ms / 1000), j = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), d = t % 60;
    return (j ? j + ':' + dua(m) : dua(m)) + ':' + dua(d);
  }
  function laluTeks(ms) {
    var d = Math.max(0, Math.round((sekarang() - ms) / 1000));
    if (d < 60) return d + ' dtk lalu';
    if (d < 3600) return Math.floor(d / 60) + ' mnt lalu';
    return jam(ms);
  }
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function tgl(ms) { var d = new Date(ms); return d.getDate() + ' ' + BLN[d.getMonth()]; }
  function hariSama(a, b) { return new Date(a).toDateString() === new Date(b).toDateString(); }
  function jendelaTeks(w) {
    var f = FASE[w.fase] || [w.fase, ''];
    // tanggal ditulis bila jadwal melewati hari atau bukan hari ini (mis. "9 Des 14.09 s.d. 10 Des 14.09")
    var tampilTgl = !hariSama(w.mulai, w.selesai) || !hariSama(w.mulai, sekarang());
    var a = (tampilTgl ? tgl(w.mulai) + ' ' : '') + jam(w.mulai), b = (tampilTgl && !hariSama(w.mulai, w.selesai) ? tgl(w.selesai) + ' ' : '') + jam(w.selesai);
    return (w.jenis === 'susulan' ? 'Susulan ' : '') + a + ' s.d. ' + b + ' <span class="px-2 py-0.5 rounded-full text-xs ' + f[1] + '">' + f[0] + '</span>' +
      ' <span class="text-xs text-gray-500">&middot; Pengawas: ' + (w.pengawas ? esc(w.pengawas) : '<span class="text-yellow-700">belum ditetapkan</span>') + '</span>';
  }
  function berhentiSegar() { clearInterval(S.segarId); clearInterval(S.detikId); S.segarId = S.detikId = null; }
  function terlihat() { var a = akar(); return a && a.offsetParent !== null && document.visibilityState === 'visible'; }

  // ---------- daftar paket hari ini ----------
  function muat() {
    berhentiSegar(); S.id = null;
    NC.loader(true);
    return NC.api('awas_paket_daftar').then(function (j) {
      if (!j.ok) { NC.toast(j.pesan || 'Gagal memuat.', 'galat'); return; }
      S.offset = j.server_ms - Date.now();
      var h = '<div class="flex flex-wrap items-center justify-between gap-2 mb-1"><h2 class="text-2xl font-bold text-blue-900">Pantau Ujian</h2>' +
        '<button class="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-sm hover:bg-gray-50" data-pu-daftar="1"><i class="fa-solid fa-rotate mr-1"></i>Perbarui</button></div>' +
        '<p class="text-sm text-gray-600 mb-4">' + (NC.sesi().profil.peran === 'admin' ? 'Semua ujian' : 'Ujian yang ditugaskan kepada Anda') +
        ' yang dijadwalkan hari ini (jadwal utama atau susulan), serta ujian yang masih memiliki siswa mengerjakan.</p>';
      if (!j.paket.length) h += '<div class="bg-white rounded-xl border p-8 text-center text-gray-500">' + (NC.sesi().profil.peran === 'admin' ? 'Tidak ada ujian terjadwal hari ini.'
        : 'Tidak ada ujian yang ditugaskan kepada Anda hari ini. Bila seharusnya ada, minta admin menetapkan Anda sebagai pengawas (menu Paket Soal, ikon kalender).') + '</div>';
      j.paket.forEach(function (p) {
        h += '<div class="bg-white rounded-xl border p-4 mb-3 flex flex-wrap items-center justify-between gap-3"><div><div class="font-semibold text-blue-900">' + esc(p.nama) + '</div>' +
          '<div class="text-xs text-gray-500 mb-1">' + esc(p.id) + ' &middot; ' + esc(p.mapel) + ' &middot; kelas ' + esc(p.kelas) + ' &middot; ' + p.durasi_menit + ' menit &middot; ' + p.peserta + ' peserta</div>' +
          '<div class="text-sm space-y-0.5">' + p.jendela.map(function (w) { return '<div>' + jendelaTeks(w) + '</div>'; }).join('') + '</div>' +
          (p.sedang_mengerjakan ? '<div class="text-xs text-blue-700 mt-1">' + p.sedang_mengerjakan + ' siswa sedang mengerjakan</div>' : '') + '</div>' +
          '<button class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium" data-pu-buka="' + esc(p.id) + '"><i class="fa-solid fa-eye mr-1"></i>Pantau</button></div>';
      });
      akar().innerHTML = h;
    }).catch(function () { NC.toast('Tidak dapat terhubung ke server.', 'galat'); }).then(function () { NC.loader(false); });
  }

  // ---------- pantau satu paket ----------
  function buka(id) {
    berhentiSegar();
    S.id = id; S.data = null; S.saring = '';
    NC.loader(true);
    return ambil().then(function (ok) {
      NC.loader(false);
      if (!ok) return;
      kerangka(); isi();
      S.segarId = setInterval(function () { if (terlihat() && !S.sibuk) ambil().then(function (b) { if (b) isi(); }); }, SEGAR_MS);
      S.detikId = setInterval(function () { if (terlihat()) detik(); }, 1000);
    });
  }

  function ambil() {
    var id = S.id;
    return NC.api('awas_muat', { id_paket: id }).then(function (j) {
      if (S.id !== id) return false;
      if (!j.ok) { NC.toast(j.pesan || 'Gagal memuat.', 'galat'); return false; }
      S.offset = j.server_ms - Date.now(); S.data = j; S.diperbarui = Date.now();
      return true;
    }).catch(function () { NC.toast('Tidak dapat terhubung ke server. Data di layar mungkin belum terbaru.', 'galat'); return false; });
  }

  function kerangka() {
    var d = S.data, p = d.paket;
    var h = '<button class="text-sm text-blue-700 hover:underline mb-2" data-pu-kembali="1"><i class="fa-solid fa-arrow-left mr-1"></i>Daftar ujian hari ini</button>' +
      '<div class="flex flex-wrap items-start justify-between gap-3 mb-3"><div><h2 class="text-xl font-bold text-blue-900">' + esc(p.nama) + '</h2>' +
      '<div class="text-sm text-gray-600">' + esc(p.mapel) + ' &middot; kelas ' + esc(p.kelas) + ' &middot; durasi ' + p.durasi_menit + ' menit &middot; batas pelanggaran ' + p.batas_pelanggaran + '</div>' +
      '<div class="text-sm mt-1 space-y-0.5">' + p.jendela.map(function (w) { return '<div>' + jendelaTeks(w) + '</div>'; }).join('') + '</div></div>' +
      '<div class="bg-blue-900 text-white rounded-xl px-4 py-2 text-center"><div class="text-xs text-blue-200">TOKEN UJIAN</div><div id="pu-token" class="font-mono text-2xl font-bold tracking-widest">' + esc(p.token || '-') + '</div></div></div>' +
      '<div id="pu-ringkas" class="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-2 mb-3"></div>' +
      '<div class="flex flex-wrap items-center justify-between gap-2 mb-2"><input id="pu-cari" type="search" placeholder="Cari nama, NISN, atau Username" class="border border-gray-300 rounded-lg px-3 py-1.5 text-sm w-64 max-w-full">' +
      '<div class="text-xs text-gray-500"><span id="pu-waktu"></span> &middot; otomatis tiap 30 detik <button class="ml-2 px-2 py-1 bg-white border border-gray-300 rounded hover:bg-gray-50" data-pu-segar="1"><i class="fa-solid fa-rotate"></i> Perbarui</button></div></div>' +
      '<div class="bg-white rounded-xl border overflow-x-auto mb-2"><table class="w-full text-sm text-left"><thead class="bg-gray-50 text-gray-600 text-xs uppercase"><tr>' +
      '<th class="px-3 py-2">No</th><th class="px-3 py-2">Siswa</th><th class="px-3 py-2">Status</th><th class="px-3 py-2">Sisa waktu</th><th class="px-3 py-2">Terakhir aktif</th><th class="px-3 py-2">Pelanggaran</th><th class="px-3 py-2">Tambahan</th><th class="px-3 py-2 text-right">Tindakan</th>' +
      '</tr></thead><tbody id="pu-tbody"></tbody></table></div>' +
      '<p class="text-xs text-gray-500 mb-5"><i class="fa-solid fa-circle-info mr-1"></i>Jumlah pelanggaran dihitung server dan hanya untuk diketahui: keputusan hasil ada pada guru. Pengawas tidak dapat mengirim jawaban siswa, memutuskan nilai atau ujian susulan, maupun mengubah jadwal. ' +
      '"Terakhir aktif" diperbarui setiap perangkat siswa menyimpan (sekitar 1 menit sekali).</p>' +
      '<div class="grid lg:grid-cols-2 gap-4">' +
      '<div class="bg-white rounded-xl border p-4"><div class="flex flex-wrap items-center justify-between gap-2 mb-2"><h3 class="font-bold text-blue-900"><i class="fa-solid fa-file-signature mr-1"></i>Berita acara</h3>' +
      '<button class="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-sm hover:bg-gray-50" data-pu-ba="1"><i class="fa-solid fa-print mr-1"></i>Lihat dan cetak</button></div>' +
      '<div id="pu-catatan" class="space-y-2 mb-3 text-sm"></div>' +
      '<label for="pu-isi" class="block text-sm font-medium mb-1">Tambah catatan kejadian</label>' +
      '<textarea id="pu-isi" rows="3" maxlength="1000" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" placeholder="Contoh: Pukul 08.10 jaringan ruang 3 terputus sekitar 5 menit; dua siswa diberi tambahan waktu."></textarea>' +
      '<div class="flex items-center justify-between gap-2 mt-2"><span class="text-xs text-gray-500">Catatan yang sudah disimpan tidak dapat diubah atau dihapus.</span>' +
      '<button id="pu-simpan-catatan" class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium">Simpan catatan</button></div></div>' +
      '<div class="bg-white rounded-xl border p-4"><h3 class="font-bold text-blue-900 mb-2"><i class="fa-solid fa-clock-rotate-left mr-1"></i>Riwayat tambahan waktu</h3><div id="pu-riwayat" class="text-sm"></div></div>' +
      '</div>';
    akar().innerHTML = h;
  }

  function kartu(label, n, kelas) {
    return '<div class="bg-white rounded-xl border p-2 text-center"><div class="text-xs text-gray-500">' + label + '</div><div class="text-lg font-bold ' + (kelas || 'text-blue-900') + '">' + n + '</div></div>';
  }

  function isi() {
    var d = S.data, r = d.ringkasan;
    $('pu-token').textContent = d.paket.token || '-';
    $('pu-ringkas').innerHTML = kartu('Peserta', r.peserta) + kartu('Belum masuk', r.belum_masuk, 'text-gray-700') + kartu('Mengerjakan', r.mengerjakan, 'text-blue-700') +
      kartu('Selesai', r.selesai, 'text-green-700') + kartu('Ditahan', r.ditahan, 'text-red-700') + kartu('Waktu habis', r.waktu_habis, 'text-orange-700') + kartu('Tidak aktif &gt; 3 mnt', r.tidak_aktif, 'text-red-700');
    isiTabel();
    $('pu-catatan').innerHTML = d.catatan.length ? d.catatan.map(function (c) {
      return '<div class="border-l-4 border-blue-300 pl-3"><div class="text-xs text-gray-500">' + jam(c.waktu) + ' &middot; ' + esc(c.oleh) + '</div><div class="whitespace-pre-line">' + esc(c.isi) + '</div></div>';
    }).join('') : '<div class="text-gray-500">Belum ada catatan.</div>';
    $('pu-riwayat').innerHTML = d.tambahan.length ? '<table class="w-full text-xs"><thead class="text-gray-500"><tr><th class="text-left py-1">Jam</th><th class="text-left">Siswa</th><th class="text-left">Menit</th><th class="text-left">Alasan</th><th class="text-left">Oleh</th></tr></thead><tbody>' +
      d.tambahan.map(function (t) { return '<tr class="border-t"><td class="py-1">' + jam(t.waktu) + '</td><td>' + esc(t.nama_siswa) + '</td><td>+' + t.menit + '</td><td>' + esc(t.alasan) + '<div class="text-gray-500">' + esc(t.keterangan) + '</div></td><td>' + esc(t.oleh) + '</td></tr>'; }).join('') +
      '</tbody></table>' : '<div class="text-gray-500">Belum ada tambahan waktu.</div>';
    detik();
  }

  function isiTabel() {
    var d = S.data, q = S.saring.toLowerCase(), batas = d.paket.batas_pelanggaran;
    var daftar = d.siswa.filter(function (x) { return !q || x.nama.toLowerCase().indexOf(q) >= 0 || x.nisn.indexOf(q) >= 0 || x.username.toLowerCase().indexOf(q) >= 0; });
    var h = '';
    daftar.forEach(function (x, i) {
      var st = STATUS[x.status] || [x.status, 'bg-gray-100'];
      var bisaTambah = x.status === 'mengerjakan' || x.status === 'waktu_habis';
      var kunci = x.login_terkunci || x.token_terkunci;
      h += '<tr class="border-t ' + (x.tidak_aktif || x.status === 'waktu_habis' ? 'bg-orange-50' : '') + '" data-pu-baris="' + esc(x.id_siswa) + '">' +
        '<td class="px-3 py-2">' + (i + 1) + '</td>' +
        '<td class="px-3 py-2"><div class="font-medium">' + esc(x.nama) + (x.percobaan > 1 ? ' <span class="text-xs text-gray-500">(susulan)</span>' : '') + '</div><div class="text-xs text-gray-500 font-mono">' + esc(x.username) + '</div>' +
        (kunci ? '<div class="text-xs text-red-700 font-semibold"><i class="fa-solid fa-lock mr-1"></i>' + (x.login_terkunci ? 'Login terkunci' : 'Token terkunci') + '</div>' : '') + '</td>' +
        '<td class="px-3 py-2"><span class="px-2 py-0.5 rounded-full text-xs whitespace-nowrap ' + st[1] + '">' + st[0] + '</span></td>' +
        '<td class="px-3 py-2 font-mono" data-pu-sisa="' + (x.batas_ms === null ? '' : x.batas_ms) + '">-</td>' +
        '<td class="px-3 py-2 ' + (x.tidak_aktif ? 'text-red-700 font-semibold' : '') + '" data-pu-aktif="' + (bisaTambah && x.terakhir_aktif ? x.terakhir_aktif : '') + '">' +
        (x.status === 'selesai' || x.status === 'ditahan' ? (x.waktu_selesai ? 'Kirim ' + jam(x.waktu_selesai) : '-') : '-') + '</td>' +
        '<td class="px-3 py-2">' + (x.pelanggaran ? '<span class="' + (x.pelanggaran >= batas ? 'text-red-700 font-semibold' : 'text-amber-700') + '">' + x.pelanggaran + ' / ' + batas + '</span>' : '0') + '</td>' +
        '<td class="px-3 py-2">' + (x.tambahan_menit ? '+' + x.tambahan_menit + ' mnt' : '-') + '</td>' +
        '<td class="px-3 py-2 text-right whitespace-nowrap">' +
        (bisaTambah ? '<button class="px-2 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded text-xs mr-1" data-pu-tambah="' + esc(x.id_siswa) + '" title="Tambah waktu"><i class="fa-solid fa-clock"></i> + Waktu</button>' : '') +
        '<button class="px-2 py-1 rounded text-xs ' + (kunci ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-gray-100 hover:bg-gray-200 text-gray-700') + '" data-pu-reset="' + esc(x.id_siswa) + '" title="Buka kunci login"><i class="fa-solid fa-unlock"></i> Reset login</button></td></tr>';
    });
    $('pu-tbody').innerHTML = h || '<tr><td colspan="8" class="px-3 py-6 text-center text-gray-500">Tidak ada siswa yang cocok.</td></tr>';
    detik();
  }

  /** Hitung mundur dan "terakhir aktif" diperbarui tiap detik tanpa memanggil server. */
  function detik() {
    if (!S.data || !$('pu-tbody')) return;
    var now = sekarang();
    Array.prototype.forEach.call(document.querySelectorAll('[data-pu-sisa]'), function (td) {
      var b = td.getAttribute('data-pu-sisa'); if (!b) return;
      var sisa = Number(b) - now;
      td.textContent = sisaTeks(sisa);
      td.className = 'px-3 py-2 font-mono ' + (sisa <= 0 ? 'text-orange-700 font-semibold' : sisa < 5 * 60000 ? 'text-red-700 font-semibold' : '');
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-pu-aktif]'), function (td) {
      var a = td.getAttribute('data-pu-aktif'); if (a) td.textContent = laluTeks(Number(a));
    });
    if ($('pu-waktu')) $('pu-waktu').textContent = 'Diperbarui ' + jamDetik(S.diperbarui);
  }

  function siswa(id) { return S.data.siswa.filter(function (x) { return x.id_siswa === id; })[0]; }
  function segarDiam() { return ambil().then(function (ok) { if (ok) isi(); }); }

  // ---------- reset login ----------
  function reset(id) {
    var x = siswa(id); if (!x) return;
    var tanya = root.tanyaAdmin || function (j, t) { return Promise.resolve(window.confirm(j + '\n' + t)); };
    tanya('Reset login ' + x.nama + '?', 'Membuka kunci login (5 kali password salah) dan kunci token (10 kali token salah). Waktu dan jawaban yang tersimpan tidak berubah. Tindakan ini dicatat atas nama Anda.', 'Reset login').then(function (ya) {
      if (!ya) return;
      NC.loader(true);
      NC.api('awas_reset_login', { id_paket: S.id, id_siswa: id }).then(function (j) {
        if (!j.ok) { NC.toast(j.pesan || 'Gagal mereset login.', 'galat'); return; }
        NC.toast(j.pesan);
        return segarDiam();
      }).catch(function () { NC.toast('Tidak dapat terhubung ke server.', 'galat'); }).then(function () { NC.loader(false); });
    });
  }

  // ---------- tambah waktu ----------
  function modalTambah() {
    if ($('pu-modal')) return;
    var m = document.createElement('div');
    m.id = 'pu-modal'; m.className = 'fixed inset-0 bg-black/60 z-[80] hidden flex items-center justify-center p-4';
    m.innerHTML = '<div class="bg-white p-6 rounded-2xl max-w-md w-full shadow-2xl max-h-[90vh] overflow-y-auto"><h3 id="pu-m-judul" class="text-lg font-bold text-gray-800 mb-1"></h3>' +
      '<div id="pu-m-info" class="text-sm text-gray-600 mb-3"></div>' +
      '<label class="block text-sm font-medium mb-1" for="pu-m-menit">Tambahan (menit)</label><input id="pu-m-menit" type="number" min="1" step="1" class="w-32 border border-gray-300 rounded-lg px-3 py-2 mb-3">' +
      '<label class="block text-sm font-medium mb-1" for="pu-m-alasan">Alasan</label><select id="pu-m-alasan" class="w-full border border-gray-300 rounded-lg px-3 py-2 mb-3"></select>' +
      '<label class="block text-sm font-medium mb-1" for="pu-m-ket">Keterangan singkat</label><input id="pu-m-ket" type="text" maxlength="200" class="w-full border border-gray-300 rounded-lg px-3 py-2 mb-2" placeholder="Contoh: laptop mati, pindah ke perangkat cadangan">' +
      '<p id="pu-m-awas" class="hidden text-sm bg-orange-50 border border-orange-200 text-orange-800 rounded-lg p-2 mb-3"></p>' +
      '<p class="text-xs text-gray-500 mb-3">Bila waktu siswa sudah habis karena perangkat mati, berikan tambahan waktu <b>sebelum</b> siswa login ulang. Penambahan dicatat atas nama Anda dan terlihat oleh guru di Rekap Nilai.</p>' +
      '<p id="pu-m-galat" class="hidden text-sm text-red-600 mb-3"></p><div class="flex gap-3">' +
      '<button id="pu-m-batal" type="button" class="flex-1 bg-gray-200 hover:bg-gray-300 font-medium py-2.5 rounded-lg">Batal</button>' +
      '<button id="pu-m-simpan" type="button" class="flex-1 bg-amber-500 hover:bg-amber-600 text-white font-bold py-2.5 rounded-lg">Tambahkan</button></div></div>';
    document.body.appendChild(m);
    $('pu-m-batal').addEventListener('click', function () { m.classList.add('hidden'); S.sibuk = false; });
    ['pu-m-menit', 'pu-m-alasan', 'pu-m-ket'].forEach(function (id) {   // pesan galat lama hilang begitu isian diubah
      $(id).addEventListener('input', function () { $('pu-m-galat').classList.add('hidden'); });
      $(id).addEventListener('change', function () { $('pu-m-galat').classList.add('hidden'); });
    });
  }

  function tambah(id) {
    var x = siswa(id); if (!x) return;
    modalTambah();
    var admin = S.data.peran === 'admin', maks = S.data.batas_tambah_pengawas, sisa = Math.max(0, maks - x.tambahan_menit);
    $('pu-m-judul').textContent = 'Tambah waktu: ' + x.nama;
    $('pu-m-info').innerHTML = 'Sudah mendapat tambahan <b>' + x.tambahan_menit + ' menit</b>. ' + (admin
      ? 'Sebagai admin, Anda boleh memberi lebih dari ' + maks + ' menit (paling banyak 60 menit sekali beri).'
      : 'Pengawas boleh memberi paling banyak ' + maks + ' menit per siswa per ujian; sisa yang boleh diberikan: <b>' + sisa + ' menit</b>. Lebih dari itu hubungi admin.');
    if (!admin && sisa < 1) { NC.toast(x.nama + ' sudah mendapat ' + maks + ' menit. Tambahan berikutnya hanya oleh admin.', 'galat'); return; }
    $('pu-m-menit').max = admin ? 60 : sisa; $('pu-m-menit').value = Math.min(5, admin ? 60 : sisa);
    $('pu-m-alasan').innerHTML = '<option value="">Pilih alasan</option>' + Object.keys(S.data.alasan).map(function (k) { return '<option value="' + esc(k) + '">' + esc(S.data.alasan[k]) + '</option>'; }).join('');
    $('pu-m-ket').value = ''; $('pu-m-galat').textContent = ''; $('pu-m-galat').classList.add('hidden');
    var sisaMs = x.batas_ms === null ? null : x.batas_ms - sekarang();
    $('pu-m-awas').textContent = sisaMs !== null && sisaMs < 2 * 60000
      ? (sisaMs <= 0 ? 'Waktu siswa ini sudah habis. ' : 'Waktu siswa ini tinggal kurang dari 2 menit. ') +
        'Bila perangkatnya masih menyala, jawaban terkirim otomatis begitu waktunya habis, dan tambahan waktu sesudah itu ditolak. Simpan segera.'
      : '';
    $('pu-m-awas').classList.toggle('hidden', !$('pu-m-awas').textContent);
    $('pu-m-simpan').onclick = function () {
      function galat(p) { $('pu-m-galat').textContent = p; $('pu-m-galat').classList.remove('hidden'); }
      if (!$('pu-m-alasan').value) { galat('Pilih alasan.'); return; }
      if ($('pu-m-ket').value.trim().length < 3) { galat('Tulis keterangan singkat.'); return; }
      NC.loader(true);
      NC.api('awas_tambah_waktu', { id_paket: S.id, id_siswa: id, menit: Number($('pu-m-menit').value), alasan: $('pu-m-alasan').value, keterangan: $('pu-m-ket').value }).then(function (j) {
        if (!j.ok) { galat(j.pesan || 'Gagal menambah waktu.'); return; }
        $('pu-modal').classList.add('hidden'); S.sibuk = false;
        NC.toast(j.pesan);
        return segarDiam();
      }).catch(function () { galat('Tidak dapat terhubung ke server.'); }).then(function () { NC.loader(false); });
    };
    S.sibuk = true;
    $('pu-modal').classList.remove('hidden');
    $('pu-m-menit').focus();
  }

  // ---------- berita acara ----------
  function simpanCatatan() {
    var isiTeks = $('pu-isi').value.trim();
    if (isiTeks.length < 3) { NC.toast('Tulis isi catatan kejadian.', 'galat'); return; }
    var tanya = root.tanyaAdmin || function (j, t) { return Promise.resolve(window.confirm(j + '\n' + t)); };
    tanya('Simpan catatan?', 'Catatan berita acara tidak dapat diubah atau dihapus setelah disimpan. Kesalahan diperbaiki dengan menambah catatan baru.', 'Simpan').then(function (ya) {
      if (!ya) return;
      NC.loader(true);
      NC.api('awas_catat', { id_paket: S.id, isi: isiTeks }).then(function (j) {
        if (!j.ok) { NC.toast(j.pesan || 'Gagal menyimpan catatan.', 'galat'); return; }
        $('pu-isi').value = '';
        S.data.catatan = j.catatan; isi();
        NC.toast('Catatan tersimpan.');
      }).catch(function () { NC.toast('Tidak dapat terhubung ke server. Catatan belum tersimpan.', 'galat'); }).then(function () { NC.loader(false); });
    });
  }

  function pasang() {
    var a = akar();
    if (a.getAttribute('data-pu-siap')) return;
    a.setAttribute('data-pu-siap', '1');
    a.addEventListener('click', function (e) {
      var t = e.target.closest('[data-pu-buka],[data-pu-kembali],[data-pu-daftar],[data-pu-segar],[data-pu-tambah],[data-pu-reset],[data-pu-ba],#pu-simpan-catatan'); if (!t) return;
      if (t.hasAttribute('data-pu-buka')) buka(t.getAttribute('data-pu-buka'));
      else if (t.hasAttribute('data-pu-kembali') || t.hasAttribute('data-pu-daftar')) muat();
      else if (t.hasAttribute('data-pu-segar')) { NC.loader(true); segarDiam().then(function () { NC.loader(false); }); }
      else if (t.hasAttribute('data-pu-tambah')) tambah(t.getAttribute('data-pu-tambah'));
      else if (t.hasAttribute('data-pu-reset')) reset(t.getAttribute('data-pu-reset'));
      else if (t.hasAttribute('data-pu-ba')) { if (root.BeritaAcara) root.BeritaAcara.buka(S.id); }
      else simpanCatatan();
    });
    a.addEventListener('input', function (e) { if (e.target.id === 'pu-cari') { S.saring = e.target.value; isiTabel(); } });
  }

  root.PantauUjian = { muat: function () { pasang(); return muat(); }, berhenti: berhentiSegar };
})(window);
