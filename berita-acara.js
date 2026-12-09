/* Nenamka CALAKAN - Berita acara pelaksanaan ujian (dibaca dan dicetak oleh admin, guru pengampu, dan pengawas).
 * Bergantung pada: NC. Pemakaian: BeritaAcara.buka(idPaket). Isinya hanya dibaca; catatan ditulis di layar pengawas. */
(function (root) {
  'use strict';
  var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function $(id) { return document.getElementById(id); }
  function esc(s) { return NC.esc(s); }
  function dua(n) { return (n < 10 ? '0' : '') + n; }
  function tanggal(ms) { var d = new Date(ms); return HARI[d.getDay()] + ', ' + d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear(); }
  function jam(ms) { var d = new Date(ms); return dua(d.getHours()) + '.' + dua(d.getMinutes()); }
  function hariSama(a, b) { return new Date(a).toDateString() === new Date(b).toDateString(); }
  /** "14.09 s.d. 15.30" bila satu hari; bila melewati hari, tanggal ikut ditulis. */
  function rentang(w) {
    if (hariSama(w.mulai, w.selesai)) return jam(w.mulai) + ' s.d. ' + jam(w.selesai);
    return tanggal(w.mulai) + ' ' + jam(w.mulai) + ' s.d. ' + tanggal(w.selesai) + ' ' + jam(w.selesai);
  }
  var KEPUTUSAN = { perlu_ditinjau: 'Menunggu keputusan guru', diterima: 'Nilai diterima', susulan: 'Ujian susulan' };
  function waktu(ms) { var d = new Date(ms); return d.getDate() + ' ' + BULAN[d.getMonth()].slice(0, 3) + ' ' + jam(ms); }

  function pasangModal() {
    if ($('ba-modal')) return;
    var gaya = document.createElement('style');
    gaya.textContent = '#ba-dok table{border-collapse:collapse;width:100%}#ba-dok td,#ba-dok th{border:1px solid #9ca3af;padding:4px 6px;vertical-align:top;text-align:left}' +
      '#ba-dok .tanpa-garis td{border:none;padding:2px 4px}#ba-dok h4{font-weight:700;margin:14px 0 6px}' +
      '@media print{body>*:not(#ba-modal){display:none!important}#ba-modal{position:static!important;display:block!important;background:none!important;padding:0!important}' +
      '#ba-kotak{box-shadow:none!important;max-height:none!important;overflow:visible!important;max-width:none!important;border-radius:0!important;padding:0!important}#ba-tombol{display:none!important}' +
      '#ba-dok{font-family:"Times New Roman",serif;font-size:12pt;color:#000}@page{size:A4;margin:2cm}}';
    document.head.appendChild(gaya);
    var m = document.createElement('div');
    m.id = 'ba-modal'; m.className = 'fixed inset-0 bg-black/60 z-[88] hidden flex items-center justify-center p-4';
    m.innerHTML = '<div id="ba-kotak" class="bg-white p-6 rounded-2xl max-w-3xl w-full shadow-2xl max-h-[92vh] overflow-y-auto">' +
      '<div id="ba-tombol" class="flex flex-wrap justify-end gap-2 mb-3">' +
      '<button id="ba-cetak" type="button" class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"><i class="fa-solid fa-print mr-1"></i>Cetak</button>' +
      '<button id="ba-tutup" type="button" class="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg text-sm font-medium">Tutup</button></div>' +
      '<div id="ba-dok" class="text-sm text-gray-900"></div></div>';
    document.body.appendChild(m);
    $('ba-tutup').addEventListener('click', function () { m.classList.add('hidden'); });
    $('ba-cetak').addEventListener('click', function () { window.print(); });
  }

  function tabel(kepala, baris) {
    return '<table><thead><tr>' + kepala.map(function (k) { return '<th>' + k + '</th>'; }).join('') + '</tr></thead><tbody>' +
      baris.map(function (b) { return '<tr>' + b.map(function (x) { return '<td>' + x + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  }

  function susun(j) {
    var p = j.paket, utama = p.jendela.filter(function (w) { return w.jenis === 'utama'; })[0], sus = p.jendela.filter(function (w) { return w.jenis === 'susulan'; })[0];
    var h = '<div style="text-align:center"><div style="font-weight:700;font-size:1.1em">BERITA ACARA PELAKSANAAN UJIAN</div>' +
      '<div style="font-weight:700">' + esc(j.sekolah).toUpperCase() + '</div><div>Tahun Ajaran ' + esc(j.tahun_ajaran) + (j.semester ? ' &middot; Semester ' + esc(j.semester) : '') + '</div></div>' +
      '<hr style="border-top:2px solid #000;margin:8px 0 12px">' +
      '<table class="tanpa-garis"><tbody>' +
      '<tr><td style="width:34%">Nama ujian</td><td>: ' + esc(p.nama) + ' (' + esc(p.id) + ')</td></tr>' +
      '<tr><td>Mata pelajaran</td><td>: ' + esc(p.mapel) + '</td></tr><tr><td>Kelas</td><td>: ' + esc(p.kelas) + '</td></tr>' +
      (utama ? (hariSama(utama.mulai, utama.selesai) ? '<tr><td>Hari, tanggal</td><td>: ' + tanggal(utama.mulai) + '</td></tr>' : '') +
        '<tr><td>Waktu</td><td>: ' + rentang(utama) + ' (durasi pengerjaan ' + p.durasi_menit + ' menit)</td></tr>' : '') +
      (sus ? '<tr><td>Jadwal susulan</td><td>: ' + (hariSama(sus.mulai, sus.selesai) ? tanggal(sus.mulai) + ', ' : '') + rentang(sus) + '</td></tr>' : '') +
      '</tbody></table>';
    var k = j.kehadiran;
    h += '<h4>1. Kehadiran peserta</h4><table class="tanpa-garis"><tbody><tr><td style="width:34%">Jumlah peserta</td><td>: ' + k.peserta + ' siswa</td></tr>' +
      '<tr><td>Hadir (memulai ujian)</td><td>: ' + k.hadir + ' siswa</td></tr><tr><td>Tidak hadir / belum memulai</td><td>: ' + k.tidak_hadir.length + ' siswa</td></tr></tbody></table>';
    if (k.tidak_hadir.length) h += '<div style="margin-top:4px">' + tabel(['No', 'NISN', 'Nama'], k.tidak_hadir.map(function (s, i) { return [i + 1, esc(s.nisn), esc(s.nama)]; })) + '</div>';
    h += '<h4>2. Tambahan waktu</h4>' + (j.tambahan.length ? tabel(['No', 'Nama siswa', 'Menit', 'Alasan', 'Keterangan', 'Diberikan oleh', 'Jam'],
      j.tambahan.map(function (t, i) { return [i + 1, esc(t.nama), '+' + t.menit, esc(t.alasan), esc(t.keterangan), esc(t.oleh), jam(t.waktu)]; })) : '<div>Tidak ada.</div>');
    h += '<h4>3. Reset login</h4>' + (j.reset.length ? tabel(['No', 'Nama siswa', 'Dilakukan oleh', 'Jam'],
      j.reset.map(function (t, i) { return [i + 1, esc(t.nama), esc(t.oleh), waktu(t.waktu)]; })) : '<div>Tidak ada.</div>');
    var pl = j.pelanggaran || [];
    h += '<h4>4. Siswa yang mencapai batas pelanggaran (hasil ditahan, diputuskan guru)</h4>' + (pl.length ? tabel(['No', 'NISN', 'Nama', 'Keputusan guru'],
      pl.map(function (t, i) { return [i + 1, esc(t.nisn), esc(t.nama) + (t.percobaan > 1 ? ' (susulan ke-' + (t.percobaan - 1) + ')' : ''), KEPUTUSAN[t.keputusan] || esc(t.keputusan)]; })) : '<div>Tidak ada.</div>');
    h += '<h4>5. Catatan kejadian</h4>' + (j.catatan.length ? tabel(['No', 'Waktu', 'Catatan', 'Ditulis oleh'],
      j.catatan.map(function (c, i) { return [i + 1, waktu(c.waktu), esc(c.isi).replace(/\n/g, '<br>'), esc(c.oleh)]; })) : '<div>Tidak ada catatan.</div>');
    var ttd = j.ttd && j.ttd.length ? j.ttd : [{ label: 'Pengawas', nama: '' }];
    h += '<div style="margin-top:28px">' + (utama ? tanggal(utama.mulai) : '') + '</div><div style="display:flex;flex-wrap:wrap;gap:24px;margin-top:6px">' +
      ttd.map(function (t) { return '<div style="min-width:200px">' + esc(t.label) + ',<div style="height:64px"></div>( ' + (t.nama ? esc(t.nama) : '.................................') + ' )</div>'; }).join('') + '</div>';
    return h;
  }

  function buka(idPaket) {
    pasangModal();
    NC.loader(true, 'Memuat berita acara...');
    return NC.api('berita_acara_muat', { id_paket: idPaket }).then(function (j) {
      if (!j.ok) { NC.toast(j.pesan || 'Gagal memuat berita acara.', 'galat'); return; }
      $('ba-dok').innerHTML = susun(j);
      $('ba-modal').classList.remove('hidden');
    }).catch(function () { NC.toast('Tidak dapat terhubung ke server.', 'galat'); }).then(function () { NC.loader(false); });
  }

  root.BeritaAcara = { buka: buka };
})(window);
