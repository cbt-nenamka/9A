/* Nenamka CALAKAN - Layar penilaian uraian untuk guru dan admin (Tahap 5).
 * Bergantung pada: NC. Dipasang pada elemen #nu-akar. */
(function (root) {
  'use strict';
  var S = { paket: null, soal: [], aktif: null, jawaban: [] };
  function $(id) { return document.getElementById(id); }
  function esc(s) { return NC.esc(s); }
  function akar() { return $('nu-akar'); }
  function angka(v) { var n = Number(String(v).replace(',', '.')); return String(v).trim() === '' || isNaN(n) ? NaN : n; }
  function bulat(n) { return Math.round(n * 100) / 100; }

  // ---------- daftar paket ----------
  function muat() {
    NC.loader(true);
    return NC.api('nilai_paket_daftar').then(function (j) {
      if (!j.ok) { NC.toast(j.pesan || 'Gagal memuat.', 'galat'); return; }
      tampilDaftar(j.paket);
    }).catch(function () { NC.toast('Tidak dapat terhubung ke server.', 'galat'); }).then(function () { NC.loader(false); });
  }

  function tampilDaftar(daftar) {
    var h = '<h2 class="text-2xl font-bold text-blue-900 mb-1">Penilaian Uraian</h2>' +
      '<p class="text-sm text-gray-600 mb-4">Pilih paket, lalu nilai jawaban uraian siswa soal demi soal. Nilai akhir siswa dihitung otomatis setelah semua soal uraiannya dinilai.</p>';
    if (!daftar.length) {
      h += '<div class="bg-white rounded-xl border p-8 text-center text-gray-500">Belum ada paket dengan soal uraian.</div>';
    } else {
      h += '<div class="bg-white rounded-xl border overflow-x-auto"><table class="w-full text-sm text-left"><thead class="bg-gray-50 text-gray-600 text-xs uppercase"><tr>' +
        '<th class="px-3 py-2">Paket</th><th class="px-3 py-2">Mapel</th><th class="px-3 py-2">Soal uraian</th><th class="px-3 py-2">Siswa selesai</th><th class="px-3 py-2">Progres penilaian</th><th class="px-3 py-2"></th></tr></thead><tbody>';
      daftar.forEach(function (p) {
        var pct = p.jawaban_total ? Math.round(p.jawaban_dinilai / p.jawaban_total * 100) : 0;
        h += '<tr class="border-t"><td class="px-3 py-2"><div class="font-medium">' + esc(p.nama) + '</div><div class="text-xs text-gray-500">' + esc(p.id) + '</div></td>' +
          '<td class="px-3 py-2">' + esc(p.mapel) + '</td><td class="px-3 py-2">' + p.jumlah_uraian + '</td><td class="px-3 py-2">' + p.jumlah_siswa + '</td>' +
          '<td class="px-3 py-2 min-w-[11rem]"><div class="text-xs mb-1">' + p.jawaban_dinilai + ' dari ' + p.jawaban_total + ' jawaban dinilai</div>' +
          '<div class="h-2 bg-gray-200 rounded-full"><div class="h-2 bg-green-500 rounded-full" style="width:' + pct + '%"></div></div>' +
          '<div class="text-xs text-gray-500 mt-1">' + p.siswa_tuntas + ' dari ' + p.jumlah_siswa + ' siswa nilai akhirnya sudah keluar</div></td>' +
          '<td class="px-3 py-2 text-right"><button class="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm" data-nu-buka="' + esc(p.id) + '"' + (p.jumlah_siswa ? '' : ' disabled title="Belum ada siswa yang selesai"') + '>Nilai</button></td></tr>';
      });
      h += '</tbody></table></div>';
    }
    akar().innerHTML = h;
  }

  // ---------- penilaian satu soal ----------
  function bukaPaket(id, idSoal) {
    NC.loader(true);
    NC.api('nilai_soal_muat', { id_paket: id, id_soal: idSoal || '' }).then(function (j) {
      if (!j.ok) { NC.toast(j.pesan || 'Gagal memuat soal.', 'galat'); return; }
      S.paket = j.paket; S.soal = j.soal; S.aktif = j.aktif; S.jawaban = j.jawaban;
      tampilSoal();
    }).catch(function () { NC.toast('Tidak dapat terhubung ke server.', 'galat'); }).then(function () { NC.loader(false); });
  }

  function soalAktif() { return S.soal.filter(function (s) { return s.id === S.aktif; })[0]; }

  function tampilSoal() {
    var so = soalAktif();
    var h = '<button class="text-sm text-blue-700 hover:underline mb-2" data-nu-kembali="1"><i class="fa-solid fa-arrow-left mr-1"></i>Daftar paket</button>' +
      '<h2 class="text-xl font-bold text-blue-900 mb-3">' + esc(S.paket.nama) + '</h2><div class="flex flex-wrap gap-2 mb-4">';
    S.soal.forEach(function (s) {
      var sel = s.id === S.aktif;
      h += '<button data-nu-soal="' + esc(s.id) + '" class="px-3 py-1.5 rounded-lg text-sm border ' + (sel ? 'bg-blue-600 text-white border-blue-600' : 'bg-white hover:bg-gray-50') + '">Soal ' + s.no +
        ' <span class="text-xs ' + (sel ? 'text-blue-100' : 'text-gray-500') + '">(' + s.dinilai + '/' + s.total + ')</span></button>';
    });
    h += '</div><div class="bg-white rounded-xl border p-4 mb-4"><div class="text-xs uppercase text-gray-500 mb-1">Soal ' + so.no + ' (skor maksimal ' + so.skor_maks + ')</div>' +
      (so.wacana ? '<div class="text-sm bg-gray-50 rounded p-2 mb-2 whitespace-pre-wrap">' + esc(so.wacana) + '</div>' : '') +
      '<div class="whitespace-pre-wrap mb-3">' + esc(so.teks) + '</div>' +
      '<div class="overflow-x-auto"><table class="w-full text-sm text-left"><thead class="bg-gray-50 text-gray-600 text-xs uppercase"><tr><th class="px-2 py-1">Kriteria</th><th class="px-2 py-1">Pedoman skor</th><th class="px-2 py-1">Maks</th></tr></thead><tbody>';
    so.kriteria.forEach(function (k) {
      h += '<tr class="border-t align-top"><td class="px-2 py-1 font-medium">' + esc(k.kriteria) + '</td><td class="px-2 py-1 whitespace-pre-wrap">' + esc(k.pedoman) + '</td><td class="px-2 py-1">' + k.skor_maks + '</td></tr>';
    });
    h += '</tbody></table></div></div>';
    if (!S.jawaban.length) h += '<div class="bg-white rounded-xl border p-6 text-center text-gray-500">Belum ada jawaban siswa untuk soal ini.</div>';
    S.jawaban.forEach(function (j, i) { h += kartuJawaban(so, j, i); });
    akar().innerHTML = h;
  }

  function kartuJawaban(so, j, i) {
    var sudah = j.status === 'dinilai';
    var total = sudah ? j.total : null;
    var total_mode = sudah && j.mode === 'total';
    var kosong = !String(j.jawaban).trim();
    var h = '<div class="bg-white rounded-xl border p-4 mb-3" data-nu-kartu="' + i + '">' +
      '<div class="flex items-center justify-between mb-2"><div><span class="font-semibold">' + esc(j.nama) + '</span> <span class="text-xs text-gray-500">' + esc(j.kelas) + '</span></div>' +
      '<span data-nu-chip class="text-xs px-2 py-0.5 rounded-full ' + (sudah ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800') + '">' + (sudah ? 'Sudah dinilai' : 'Belum dinilai') + '</span></div>' +
      '<div class="rounded-lg bg-gray-50 border p-3 mb-3 whitespace-pre-wrap text-sm">' + (kosong ? '<span class="text-gray-400 italic">(tidak dijawab)</span>' : esc(j.jawaban)) + '</div>' +
      '<div data-nu-mode-kriteria' + (total_mode ? ' class="hidden"' : '') + ' class="grid gap-2 sm:grid-cols-2">';
    so.kriteria.forEach(function (k) {
      var v = sudah && j.skor && j.skor[k.no] !== undefined ? j.skor[k.no] : (!sudah && kosong ? 0 : '');
      h += '<label class="text-sm">' + esc(k.kriteria) + ' <span class="text-gray-500">(0 sampai ' + k.skor_maks + ')</span>' +
        '<input type="number" min="0" max="' + k.skor_maks + '" step="0.5" data-nu-kr="' + k.no + '" value="' + v + '" class="mt-1 w-full border border-gray-300 rounded-lg px-3 py-1.5"></label>';
    });
    h += '</div><div data-nu-mode-total class="' + (total_mode ? '' : 'hidden ') + 'text-sm"><label>Skor total <span class="text-gray-500">(0 sampai ' + so.skor_maks + ')</span>' +
      '<input type="number" min="0" max="' + so.skor_maks + '" step="0.5" data-nu-total value="' + (total_mode ? total : '') + '" class="mt-1 w-full sm:w-48 border border-gray-300 rounded-lg px-3 py-1.5"></label></div>' +
      '<div class="flex flex-wrap items-center gap-3 mt-3"><label class="text-sm flex items-center gap-1"><input type="checkbox" data-nu-pakai-total' + (total_mode ? ' checked' : '') + '> Isi total saja</label>' +
      '<span class="text-sm">Total: <b data-nu-jumlah>' + (total !== null ? total : '-') + '</b> / ' + so.skor_maks + '</span></div>' +
      '<input type="text" maxlength="500" data-nu-komentar placeholder="Komentar untuk siswa (opsional, tampil bersama nilai)" value="' + esc(j.komentar || '') + '" class="mt-3 w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm">' +
      '<div class="flex items-center gap-3 mt-3"><button class="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium" data-nu-simpan="' + i + '">Simpan</button><span data-nu-pesan class="text-sm"></span></div></div>';
    return h;
  }

  function hitungKartu(kartu) {
    var pakaiTotal = kartu.querySelector('[data-nu-pakai-total]').checked;
    var jml = 0, lengkap = true;
    if (pakaiTotal) {
      var t = angka(kartu.querySelector('[data-nu-total]').value);
      if (isNaN(t)) lengkap = false; else jml = t;
    } else {
      kartu.querySelectorAll('[data-nu-kr]').forEach(function (el) { var v = angka(el.value); if (isNaN(v)) lengkap = false; else jml += v; });
    }
    kartu.querySelector('[data-nu-jumlah]').textContent = lengkap ? bulat(jml) : '-';
  }

  function simpan(i) {
    var so = soalAktif(), j = S.jawaban[i];
    var kartu = akar().querySelector('[data-nu-kartu="' + i + '"]');
    var pesan = kartu.querySelector('[data-nu-pesan]');
    function galat(m) { pesan.className = 'text-sm text-red-600'; pesan.textContent = m; }
    var data = { id_sesi: j.id_sesi, id_soal: so.id, komentar: kartu.querySelector('[data-nu-komentar]').value };
    if (kartu.querySelector('[data-nu-pakai-total]').checked) {
      data.total = kartu.querySelector('[data-nu-total]').value;
    } else {
      data.skor = {};
      kartu.querySelectorAll('[data-nu-kr]').forEach(function (el) { data.skor[el.getAttribute('data-nu-kr')] = el.value; });
    }
    var btn = kartu.querySelector('[data-nu-simpan]'); btn.disabled = true; pesan.textContent = '';
    NC.api('nilai_simpan', data).then(function (r) {
      btn.disabled = false;
      if (!r.ok) { galat(r.pesan || 'Gagal menyimpan.'); return; }
      pesan.className = 'text-sm text-green-700'; pesan.textContent = 'Tersimpan (' + r.total + ' dari ' + so.skor_maks + ')' + (r.hasil && r.hasil.status_penilaian === 'selesai' ? '. Nilai akhir siswa: ' + r.hasil.nilai_akhir : '');
      var chip = kartu.querySelector('[data-nu-chip]'); chip.className = 'text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-800'; chip.textContent = 'Sudah dinilai';
      if (j.status !== 'dinilai') { j.status = 'dinilai'; so.dinilai++; }
      var tombolSoal = akar().querySelector('[data-nu-soal="' + so.id + '"] span'); if (tombolSoal) tombolSoal.textContent = '(' + so.dinilai + '/' + so.total + ')';
    }).catch(function () { btn.disabled = false; galat('Tidak dapat terhubung ke server.'); });
  }

  function pasang() {
    var a = akar();
    if (a.getAttribute('data-nu-siap')) return;
    a.setAttribute('data-nu-siap', '1');
    a.addEventListener('click', function (e) {
      var t = e.target.closest('[data-nu-buka],[data-nu-kembali],[data-nu-soal],[data-nu-simpan]'); if (!t) return;
      if (t.hasAttribute('data-nu-buka')) bukaPaket(t.getAttribute('data-nu-buka'));
      else if (t.hasAttribute('data-nu-kembali')) muat();
      else if (t.hasAttribute('data-nu-soal')) bukaPaket(S.paket.id, t.getAttribute('data-nu-soal'));
      else simpan(Number(t.getAttribute('data-nu-simpan')));
    });
    a.addEventListener('input', function (e) { var k = e.target.closest('[data-nu-kartu]'); if (k) hitungKartu(k); });
    a.addEventListener('change', function (e) {
      if (!e.target.hasAttribute('data-nu-pakai-total')) return;
      var k = e.target.closest('[data-nu-kartu]'), tot = e.target.checked;
      k.querySelector('[data-nu-mode-total]').classList.toggle('hidden', !tot);
      k.querySelector('[data-nu-mode-kriteria]').classList.toggle('hidden', tot);
      hitungKartu(k);
    });
  }

  root.NilaiUraian = { muat: function () { pasang(); return muat(); } };
})(window);
