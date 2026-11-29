/* Nenamka CALAKAN - fungsi murni untuk impor siswa dan kartu peserta.
 * Tidak menyentuh DOM, sehingga bisa diuji terpisah. Menyediakan SiswaUtil. */
(function (root) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /** "9 a" -> "9A" */
  function normKelas(s) {
    return String(s == null ? '' : s).toUpperCase().replace(/[\s.\-_]/g, '');
  }

  /**
   * Membersihkan NISN dari sel Excel.
   * Angka yang kehilangan nol di depan (kebiasaan Excel) dilengkapi menjadi 10 digit.
   */
  function normNisn(raw) {
    var s;
    var catatan = '';
    if (typeof raw === 'number') {
      s = String(Math.round(raw));
      if (/^\d+$/.test(s) && s.length < 10) {
        s = ('0000000000' + s).slice(-10);
        catatan = 'NISN dilengkapi angka nol di depan';
      }
    } else {
      s = String(raw == null ? '' : raw).replace(/[\s'`]/g, '');
    }
    if (!s) return { nisn: '', galat: 'NISN kosong', catatan: '' };
    if (!/^\d+$/.test(s)) return { nisn: s, galat: 'NISN harus berupa angka', catatan: '' };
    if (s.length !== 10) return { nisn: s, galat: 'NISN harus 10 digit (terbaca ' + s.length + ' digit)', catatan: '' };
    return { nisn: s, galat: '', catatan: catatan };
  }

  /** Menemukan baris judul (NISN, Kelas, Nama) lalu memetakan isi sheet. aoa = larik baris dari sheet. */
  function petakanBaris(aoa) {
    var kepala = -1;
    var kol = {};
    var batas = Math.min(aoa.length, 15);
    for (var i = 0; i < batas; i++) {
      var sel = (aoa[i] || []).map(function (c) { return String(c == null ? '' : c).trim().toLowerCase(); });
      if (sel.indexOf('nisn') >= 0) {
        kepala = i;
        sel.forEach(function (c, j) {
          if (c === 'nisn') kol.nisn = j;
          else if (c === 'kelas') kol.kelas = j;
          else if (['nama', 'nama lengkap', 'nama peserta', 'nama siswa'].indexOf(c) >= 0) kol.nama = j;
        });
        break;
      }
    }
    if (kepala < 0) return { galat: 'Baris judul dengan kolom NISN tidak ditemukan.' };
    var hilang = ['nisn', 'kelas', 'nama'].filter(function (k) { return kol[k] === undefined; });
    if (hilang.length) return { galat: 'Kolom tidak ditemukan: ' + hilang.join(', ').toUpperCase() + '.' };

    var baris = [];
    for (var r = kepala + 1; r < aoa.length; r++) {
      var row = aoa[r] || [];
      var n = row[kol.nisn], k = row[kol.kelas], m = row[kol.nama];
      var kosong = [n, k, m].every(function (x) { return x === '' || x == null; });
      if (kosong) continue;
      baris.push({ no: r + 1, nisn: n, kelas: k, nama: m });
    }
    return { baris: baris };
  }

  /**
   * Memeriksa baris hasil petakanBaris.
   * opsi: { kelasSaya, hanyaKelas, ada: {nisn: true} }
   * status: baru | perbarui | lewati | galat
   */
  function validasi(baris, opsi) {
    opsi = opsi || {};
    var kelasSaya = normKelas(opsi.kelasSaya);
    var hanya = !!opsi.hanyaKelas;
    var ada = opsi.ada || {};
    var pertama = {};
    return baris.map(function (b) {
      var kelas = normKelas(b.kelas);
      var nama = String(b.nama == null ? '' : b.nama).replace(/\s+/g, ' ').trim();
      var n = normNisn(b.nisn);
      var o = { no: b.no, nisn: n.nisn, kelas: kelas, nama: nama, status: '', pesan: '', catatan: n.catatan || '' };

      if (hanya && kelasSaya && kelas && kelas !== kelasSaya) {
        o.status = 'lewati';
        o.pesan = 'Kelas lain (' + kelas + ')';
        return o;
      }
      var galat = '';
      if (!nama) galat = 'Nama kosong';
      else if (n.galat) galat = n.galat;
      else if (!kelas) galat = 'Kelas kosong';
      else if (!/^[0-9A-Z]{1,8}$/.test(kelas)) galat = 'Kelas tidak valid';
      else if (pertama[n.nisn] !== undefined) galat = 'NISN ganda dengan baris ' + pertama[n.nisn];
      if (galat) {
        o.status = 'galat';
        o.pesan = galat;
        return o;
      }
      pertama[n.nisn] = b.no;
      o.status = ada[n.nisn] ? 'perbarui' : 'baru';
      return o;
    });
  }

  /**
   * HTML kartu peserta: 8 kartu per halaman A4 (2 kolom x 4 baris).
   * daftar: [{nama, kelas, no_peserta, sandi}]
   * info: {sekolah, tahun_ajaran, logo_kiri, logo_kanan}. Logo bawaan: logo-majalengka.png (kiri), logo-smpn6.png (kanan).
   */
  function bentukKartu(daftar, info) {
    info = info || {};
    var logoKiri = info.logo_kiri || 'logo-majalengka.png';
    var logoKanan = info.logo_kanan || 'logo-smpn6.png';
    var halaman = [];
    for (var i = 0; i < daftar.length; i += 8) halaman.push(daftar.slice(i, i + 8));
    var ta = info.tahun_ajaran ? '<span>Tahun Ajaran ' + esc(info.tahun_ajaran) + '</span>' : '';
    return halaman.map(function (isi) {
      var kartu = isi.map(function (s) {
        return '<div class="kartu">' +
          '<div class="kartu-kop">' +
          '<img class="kartu-logo" src="' + esc(logoKiri) + '" alt="">' +
          '<div class="kartu-judul"><strong>' + esc(info.sekolah || '') + '</strong>' +
          '<span>KARTU PESERTA UJIAN</span>' + ta + '</div>' +
          '<img class="kartu-logo" src="' + esc(logoKanan) + '" alt="">' +
          '</div>' +
          '<table class="kartu-isi">' +
          '<tr><td>Nama</td><td>:</td><td><strong>' + esc(s.nama) + '</strong></td></tr>' +
          '<tr><td>Kelas</td><td>:</td><td>' + esc(s.kelas) + '</td></tr>' +
          '<tr><td>Username</td><td>:</td><td><span class="kartu-kode">' + esc(s.no_peserta) + '</span></td></tr>' +
          '<tr><td>Password</td><td>:</td><td><span class="kartu-kode">' + esc(s.sandi) + '</span></td></tr>' +
          '</table>' +
          '</div>';
      }).join('');
      return '<div class="halaman-cetak">' + kartu + '</div>';
    }).join('');
  }

  var api = { esc: esc, normKelas: normKelas, normNisn: normNisn, petakanBaris: petakanBaris, validasi: validasi, bentukKartu: bentukKartu };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SiswaUtil = api;
})(typeof window !== 'undefined' ? window : this);
