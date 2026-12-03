/* Nenamka CALAKAN - membaca dan memeriksa berkas Excel paket ujian.
 *
 * Dipakai di dua tempat dengan isi yang SAMA PERSIS:
 *   - browser (paket-validasi.js): pratinjau unggahan
 *   - server  (Validasi.gs)      : pemeriksaan ulang sebelum disimpan
 * Murni (tanpa DOM, tanpa pustaka Excel). Masukannya larik-baris (array of arrays) dari tiap sheet.
 * Menyediakan PaketValidasi.baca, .validasi, .periksa, .teksGalat.
 */
(function (root) {
  'use strict';

  var TIPE = ['PG', 'PGK', 'MCMA', 'URAIAN'];
  var LEVEL = ['L1', 'L2', 'L3'];
  var HURUF = ['A', 'B', 'C', 'D'];
  var MAKS_SOAL = 100;

  // ---------- alat kecil ----------
  function teks(v) { return v == null ? '' : String(v).replace(/\r\n/g, '\n').trim(); }
  function norm(s) { return teks(s).toLowerCase().replace(/\s+/g, ' '); }
  function angka(v) {
    if (v === '' || v == null) return NaN;
    var n = typeof v === 'number' ? v : Number(String(v).trim().replace(',', '.'));
    return isFinite(n) ? n : NaN;
  }
  function bulat(v) { var n = angka(v); return isFinite(n) && Math.floor(n) === n ? n : NaN; }
  function bulat2(x) { return Math.round(x * 100) / 100; }

  var LABEL_PAKET = {
    'nama paket ujian': 'nama',
    'mata pelajaran': 'mapel',
    'kelas / kelompok peserta': 'kelas',
    'tahun ajaran': 'tahun_ajaran',
    'semester': 'semester',
    'nama guru pembuat': 'guru',
    'durasi pengerjaan (menit)': 'durasi',
    'kktp / nilai ketuntasan (0 sampai 100)': 'kktp',
    'acak urutan soal': 'acak',
    'tampilkan nilai ke siswa setelah selesai': 'tampil',
    'batas pelanggaran (pindah tab) sebelum ujian dihentikan': 'batas'
  };
  var NAMA_BIDANG = {
    nama: 'Nama paket ujian', mapel: 'Mata pelajaran', kelas: 'Kelas / kelompok peserta', tahun_ajaran: 'Tahun ajaran',
    semester: 'Semester', guru: 'Nama guru pembuat', durasi: 'Durasi pengerjaan (menit)', kktp: 'KKTP / nilai ketuntasan',
    acak: 'Acak urutan soal', tampil: 'Tampilkan nilai ke siswa', batas: 'Batas pelanggaran'
  };
  var KOL_SOAL = {
    'no': 'no', 'tipe': 'tipe', 'materi': 'materi', 'indikator': 'indikator', 'level': 'level', 'wacana': 'wacana',
    'soal': 'teks', 'gambar': 'gambar', 'opsi a': 'a', 'opsi b': 'b', 'opsi c': 'c', 'opsi d': 'd',
    'pernyataan 1': 'p1', 'pernyataan 2': 'p2', 'pernyataan 3': 'p3', 'pernyataan 4': 'p4',
    'kategori pgk': 'kategori', 'kunci': 'kunci', 'skor (pg/mcma)': 'skor'
  };
  var NAMA_KOL_SOAL = {
    no: 'No', tipe: 'Tipe', materi: 'Materi', indikator: 'Indikator', level: 'Level', wacana: 'Wacana', teks: 'Soal', gambar: 'Gambar',
    a: 'Opsi A', b: 'Opsi B', c: 'Opsi C', d: 'Opsi D', p1: 'Pernyataan 1', p2: 'Pernyataan 2', p3: 'Pernyataan 3', p4: 'Pernyataan 4',
    kategori: 'Kategori PGK', kunci: 'Kunci', skor: 'Skor (PG/MCMA)'
  };
  var WAJIB_SOAL = ['no', 'tipe', 'materi', 'indikator', 'level', 'teks', 'a', 'b', 'c', 'd', 'p1', 'p2', 'p3', 'p4', 'kategori', 'kunci', 'skor'];
  var KOL_RUBRIK = {
    'no soal': 'no', 'kriteria ke-': 'ke', 'kriteria / langkah': 'kriteria', 'pedoman pemberian skor': 'pedoman', 'skor maks': 'skor'
  };
  var NAMA_KOL_RUBRIK = { no: 'No Soal', ke: 'Kriteria ke-', kriteria: 'Kriteria / langkah', pedoman: 'Pedoman pemberian skor', skor: 'Skor maks' };

  function petaKolom(aoa, peta) {
    var kepala = (aoa && aoa[0]) || [];
    var idx = {};
    kepala.forEach(function (h, i) {
      var k = peta[norm(h)];
      if (k && idx[k] === undefined) idx[k] = i;
    });
    return idx;
  }

  // ============================================================
  // MEMBACA: larik-baris -> objek mentah (belum diperiksa isinya)
  // ============================================================
  function baca(aoaPaket, aoaSoal, aoaRubrik) {
    var galat = [];
    var hasil = { paket: { nilai: {}, baris: {} }, kategori: [], soal: [], rubrik: [], galat: galat };

    // ---- sheet Paket
    var kepalaKategori = -1;
    (aoaPaket || []).forEach(function (row, i) {
      var kunci = LABEL_PAKET[norm(row && row[0])];
      if (kunci && hasil.paket.nilai[kunci] === undefined) {
        hasil.paket.nilai[kunci] = row[1];
        hasil.paket.baris[kunci] = i + 1;
      }
      if (kepalaKategori < 0 && norm(row && row[0]) === 'nama kategori' && norm(row && row[1]).indexOf('batas bawah') === 0) kepalaKategori = i;
    });
    if (!aoaPaket || !aoaPaket.length) galat.push({ lembar: 'Paket', baris: 0, kolom: '', pesan: 'Sheet Paket tidak ditemukan atau kosong.' });
    if (kepalaKategori < 0) {
      if (aoaPaket && aoaPaket.length) galat.push({ lembar: 'Paket', baris: 0, kolom: '', pesan: 'Tabel batas kategori capaian (judul "Nama kategori" dan "Batas bawah (%)") tidak ditemukan.' });
    } else {
      for (var i = kepalaKategori + 1; i <= kepalaKategori + 6 && i < aoaPaket.length; i++) {
        var row = aoaPaket[i] || [];
        if (teks(row[0]) === '' && teks(row[1]) === '') continue;
        hasil.kategori.push({ baris: i + 1, nama: row[0], batas: row[1] });
      }
    }

    // ---- sheet Soal
    if (!aoaSoal || !aoaSoal.length) {
      galat.push({ lembar: 'Soal', baris: 0, kolom: '', pesan: 'Sheet Soal tidak ditemukan atau kosong.' });
    } else {
      var k = petaKolom(aoaSoal, KOL_SOAL);
      var hilang = WAJIB_SOAL.filter(function (x) { return k[x] === undefined; });
      if (hilang.length) {
        galat.push({ lembar: 'Soal', baris: 1, kolom: '', pesan: 'Kolom tidak ditemukan pada baris judul: ' + hilang.map(function (x) { return NAMA_KOL_SOAL[x]; }).join(', ') + '. Gunakan templat resmi.' });
      } else {
        var kolomIsi = ['no', 'tipe', 'materi', 'indikator', 'level', 'wacana', 'teks', 'gambar', 'a', 'b', 'c', 'd', 'p1', 'p2', 'p3', 'p4', 'kategori', 'kunci', 'skor'];
        for (var r = 1; r < aoaSoal.length; r++) {
          var br = aoaSoal[r] || [];
          var kosong = kolomIsi.every(function (nm) { return k[nm] === undefined || teks(br[k[nm]]) === ''; });
          if (kosong) continue;
          var o = { baris: r + 1 };
          kolomIsi.forEach(function (nm) {
            var v = k[nm] === undefined ? '' : br[k[nm]];
            o[nm] = (nm === 'no' || nm === 'skor') ? v : teks(v);
          });
          hasil.soal.push(o);
        }
      }
    }

    // ---- sheet Rubrik
    if (aoaRubrik && aoaRubrik.length) {
      var kr = petaKolom(aoaRubrik, KOL_RUBRIK);
      var hilangR = Object.keys(NAMA_KOL_RUBRIK).filter(function (x) { return kr[x] === undefined; });
      if (hilangR.length) {
        galat.push({ lembar: 'Rubrik', baris: 1, kolom: '', pesan: 'Kolom tidak ditemukan pada baris judul: ' + hilangR.map(function (x) { return NAMA_KOL_RUBRIK[x]; }).join(', ') + '.' });
      } else {
        for (var q = 1; q < aoaRubrik.length; q++) {
          var rr = aoaRubrik[q] || [];
          var kosongR = Object.keys(NAMA_KOL_RUBRIK).every(function (nm) { return teks(rr[kr[nm]]) === ''; });
          if (kosongR) continue;
          hasil.rubrik.push({
            baris: q + 1, no: rr[kr.no], ke: rr[kr.ke], kriteria: teks(rr[kr.kriteria]),
            pedoman: teks(rr[kr.pedoman]), skor: rr[kr.skor]
          });
        }
      }
    }
    return hasil;
  }

  // ============================================================
  // MEMERIKSA: objek mentah -> galat, peringatan, data bersih
  // ============================================================
  function validasi(mentah, opsi) {
    opsi = opsi || {};
    var galat = (mentah.galat || []).slice();
    var peringatan = [];
    function G(lembar, baris, kolom, pesan) { galat.push({ lembar: lembar, baris: baris, kolom: kolom, pesan: pesan }); }
    function W(lembar, baris, kolom, pesan) { peringatan.push({ lembar: lembar, baris: baris, kolom: kolom, pesan: pesan }); }

    // ---------- Paket ----------
    var pv = (mentah.paket && mentah.paket.nilai) || {};
    var pb = (mentah.paket && mentah.paket.baris) || {};
    function GP(bidang, pesan) { G('Paket', pb[bidang] || 0, NAMA_BIDANG[bidang], pesan); }
    var paket = {};

    paket.nama = teks(pv.nama);
    if (!paket.nama) GP('nama', 'Nama paket ujian wajib diisi.');
    else if (paket.nama.length > 120) GP('nama', 'Nama paket ujian maksimal 120 karakter.');

    paket.mapel = teks(pv.mapel);
    if (!paket.mapel) GP('mapel', 'Mata pelajaran wajib diisi.');

    var kelasMentah = teks(pv.kelas);
    paket.kelas = [];
    if (!kelasMentah) GP('kelas', 'Kelas wajib diisi, misalnya 9A.');
    else {
      kelasMentah.split(',').forEach(function (x) {
        var kls = x.toUpperCase().replace(/[\s.\-_]/g, '');
        if (!kls) return;
        if (!/^[0-9A-Z]{1,8}$/.test(kls)) GP('kelas', 'Kelas "' + teks(x) + '" tidak valid.');
        else if (paket.kelas.indexOf(kls) < 0) paket.kelas.push(kls);
      });
      if (!paket.kelas.length) GP('kelas', 'Kelas wajib diisi, misalnya 9A.');
    }

    var ta = teks(pv.tahun_ajaran).replace(/\s+/g, '');
    if (!/^\d{4}\/\d{4}$/.test(ta)) GP('tahun_ajaran', 'Tahun ajaran harus berformat 2026/2027.');
    paket.tahun_ajaran = ta;

    var sem = norm(pv.semester);
    if (sem !== 'ganjil' && sem !== 'genap') GP('semester', 'Semester harus Ganjil atau Genap.');
    paket.semester = sem === 'genap' ? 'Genap' : 'Ganjil';

    paket.guru = teks(pv.guru);

    paket.durasi_menit = bulat(pv.durasi);
    if (!(paket.durasi_menit >= 5 && paket.durasi_menit <= 300)) GP('durasi', 'Durasi harus angka bulat 5 sampai 300 menit.');

    paket.kktp = angka(pv.kktp);
    if (!(paket.kktp >= 0 && paket.kktp <= 100)) GP('kktp', 'KKTP harus angka 0 sampai 100.');

    function yaTidak(bidang, bawaan) {
      var v = norm(pv[bidang]);
      if (v === '') return bawaan;
      if (v === 'ya') return true;
      if (v === 'tidak') return false;
      GP(bidang, 'Isi Ya atau Tidak.');
      return bawaan;
    }
    paket.acak_soal = yaTidak('acak', true);
    paket.tampil_nilai = yaTidak('tampil', false);

    if (teks(pv.batas) === '') paket.batas_pelanggaran = 5;
    else {
      paket.batas_pelanggaran = bulat(pv.batas);
      if (!(paket.batas_pelanggaran >= 1 && paket.batas_pelanggaran <= 20)) { GP('batas', 'Batas pelanggaran harus angka bulat 1 sampai 20.'); paket.batas_pelanggaran = 5; }
    }

    // ---------- Kategori capaian ----------
    var kategori = [];
    var namaSudah = {};
    (mentah.kategori || []).forEach(function (kt) {
      var nama = teks(kt.nama);
      var batas = angka(kt.batas);
      if (!nama) { G('Paket', kt.baris, 'Nama kategori', 'Nama kategori wajib diisi bila batas bawah diisi.'); return; }
      if (teks(kt.batas) === '' || !isFinite(batas) || batas < 0 || batas > 100) { G('Paket', kt.baris, 'Batas bawah (%)', 'Batas bawah harus angka 0 sampai 100.'); return; }
      if (namaSudah[nama.toLowerCase()]) { G('Paket', kt.baris, 'Nama kategori', 'Nama kategori "' + nama + '" dipakai dua kali.'); return; }
      namaSudah[nama.toLowerCase()] = true;
      kategori.push({ baris: kt.baris, nama: nama, batas_bawah: batas });
    });
    if ((mentah.kategori || []).length === 0) {
      G('Paket', 0, 'Batas kategori capaian', 'Isi minimal 2 kategori capaian beserta batas bawahnya.');
    } else if (kategori.length === (mentah.kategori || []).length) {
      if (kategori.length < 2) G('Paket', kategori[0].baris, 'Batas bawah (%)', 'Minimal 2 kategori capaian.');
      else {
        if (kategori[0].batas_bawah !== 0) G('Paket', kategori[0].baris, 'Batas bawah (%)', 'Batas bawah kategori pertama harus 0.');
        for (var i = 1; i < kategori.length; i++) {
          if (kategori[i].batas_bawah <= kategori[i - 1].batas_bawah) G('Paket', kategori[i].baris, 'Batas bawah (%)', 'Batas bawah harus lebih besar dari kategori sebelumnya (' + kategori[i - 1].batas_bawah + ').');
        }
        if (kategori[kategori.length - 1].batas_bawah >= 100) G('Paket', kategori[kategori.length - 1].baris, 'Batas bawah (%)', 'Batas bawah kategori terakhir harus kurang dari 100.');
      }
    }
    kategori = kategori.map(function (kt, n) { return { urutan: n + 1, nama: kt.nama, batas_bawah: kt.batas_bawah }; });

    // ---------- Soal ----------
    var soalMentah = mentah.soal || [];
    if (!soalMentah.length && !(mentah.galat || []).some(function (x) { return x.lembar === 'Soal'; })) G('Soal', 0, '', 'Sheet Soal belum berisi soal.');
    if (soalMentah.length > MAKS_SOAL) G('Soal', 0, '', 'Maksimal ' + MAKS_SOAL + ' soal per paket (terbaca ' + soalMentah.length + ').');

    var peta = {};              // nomor -> soal bersih
    var noSudah = {};
    var gambarDipakai = {};
    var soal = [];
    var tersedia = null;
    if (opsi.fileGambar) { tersedia = {}; opsi.fileGambar.forEach(function (f) { tersedia[String(f).toLowerCase()] = String(f); }); }

    soalMentah.forEach(function (s) {
      var b = s.baris;
      var o = { baris: b };
      var no = bulat(s.no);
      if (!(no >= 1)) G('Soal', b, 'No', 'Nomor soal harus bilangan bulat mulai 1.');
      else if (noSudah[no]) G('Soal', b, 'No', 'Nomor soal ' + no + ' sudah dipakai di baris ' + noSudah[no] + '.');
      else noSudah[no] = b;
      o.no = no;

      o.tipe = teks(s.tipe).toUpperCase();
      if (TIPE.indexOf(o.tipe) < 0) G('Soal', b, 'Tipe', 'Tipe harus PG, PGK, MCMA, atau URAIAN.');

      o.materi = teks(s.materi);
      if (!o.materi) G('Soal', b, 'Materi', 'Materi wajib diisi.');
      else if (o.materi.length > 150) G('Soal', b, 'Materi', 'Materi maksimal 150 karakter.');
      o.indikator = teks(s.indikator);
      if (!o.indikator) G('Soal', b, 'Indikator', 'Indikator wajib diisi (satu indikator per soal).');
      else if (o.indikator.length > 300) G('Soal', b, 'Indikator', 'Indikator maksimal 300 karakter.');
      o.level = teks(s.level).toUpperCase();
      if (LEVEL.indexOf(o.level) < 0) G('Soal', b, 'Level', 'Level harus L1, L2, atau L3.');
      o.teks = teks(s.teks);
      if (!o.teks) G('Soal', b, 'Soal', 'Teks soal wajib diisi.');
      o.wacana = teks(s.wacana);

      o.gambar = teks(s.gambar);
      if (o.gambar) {
        if (!/^[A-Za-z0-9._\- ]+\.(png|jpe?g|gif|webp)$/i.test(o.gambar)) G('Soal', b, 'Gambar', 'Nama gambar "' + o.gambar + '" tidak valid. Gunakan berkas png, jpg, gif, atau webp tanpa folder.');
        else if (tersedia && !tersedia[o.gambar.toLowerCase()]) G('Soal', b, 'Gambar', 'Berkas gambar "' + o.gambar + '" tidak ada di folder gambar pada ZIP.');
        else { gambarDipakai[o.gambar.toLowerCase()] = true; if (tersedia) o.gambar = tersedia[o.gambar.toLowerCase()]; }
      }

      var adaOpsi = ['a', 'b', 'c', 'd'].some(function (x) { return s[x]; });
      var adaPern = ['p1', 'p2', 'p3', 'p4'].some(function (x) { return s[x]; });
      function abaikan(kondisi, kolom, tipe) {
        if (kondisi) W('Soal', b, kolom, 'Kolom ' + kolom + ' diabaikan untuk tipe ' + tipe + ' (sebaiknya dikosongkan).');
      }

      if (o.tipe === 'PG' || o.tipe === 'MCMA') {
        o.opsi = [];
        ['a', 'b', 'c', 'd'].forEach(function (x, n) {
          if (!s[x]) G('Soal', b, 'Opsi ' + HURUF[n], 'Opsi ' + HURUF[n] + ' wajib diisi pada soal ' + o.tipe + ' (tepat empat opsi A-D).');
          o.opsi.push({ k: HURUF[n], t: s[x] });
        });
        var teksOpsi = o.opsi.map(function (x) { return x.t.toLowerCase(); }).filter(Boolean);
        if (teksOpsi.some(function (t, n) { return teksOpsi.indexOf(t) !== n; })) W('Soal', b, 'Opsi', 'Ada dua opsi dengan tulisan yang sama.');
        abaikan(adaPern, 'Pernyataan', o.tipe);
        abaikan(s.kategori, 'Kategori PGK', o.tipe);
        if (o.tipe === 'PG') {
          var kp = teks(s.kunci).toUpperCase();
          if (!/^[A-D]$/.test(kp)) G('Soal', b, 'Kunci', 'Kunci PG harus satu huruf: A, B, C, atau D.');
          o.kunci = kp;
        } else {
          var huruf = [];
          var salah = false;
          teks(s.kunci).split(',').forEach(function (x) {
            var h = x.trim().toUpperCase();
            if (!h) return;
            if (HURUF.indexOf(h) < 0) salah = true;
            else if (huruf.indexOf(h) < 0) huruf.push(h);
          });
          if (!huruf.length || salah) G('Soal', b, 'Kunci', 'Kunci MCMA berisi huruf opsi benar dipisah koma (A-D), minimal satu. Contoh: A,C.');
          huruf.sort();
          o.kunci = huruf.join(',');
        }
        var sk = angka(s.skor);
        if (!(sk > 0 && sk <= 100)) G('Soal', b, 'Skor (PG/MCMA)', 'Skor maksimal ' + o.tipe + ' harus angka lebih dari 0 (maksimal 100).');
        o.skor_maks = bulat2(sk);
      } else if (o.tipe === 'PGK') {
        abaikan(adaOpsi, 'Opsi A-D', 'PGK');
        var pern = [s.p1, s.p2, s.p3, s.p4];
        var terakhir = -1;
        pern.forEach(function (x, n) { if (x) terakhir = n; });
        o.pernyataan = [];
        for (var n = 0; n <= terakhir; n++) {
          if (!pern[n]) G('Soal', b, 'Pernyataan ' + (n + 1), 'Pernyataan harus diisi berurutan tanpa celah.');
          o.pernyataan.push(pern[n]);
        }
        if (o.pernyataan.length < 2) G('Soal', b, 'Pernyataan 1', 'PGK memerlukan 2 sampai 4 pernyataan.');
        var label = teks(s.kategori).split('/').map(function (x) { return x.trim(); });
        if (label.length !== 2 || !label[0] || !label[1] || label[0].toLowerCase() === label[1].toLowerCase()) {
          G('Soal', b, 'Kategori PGK', 'Kategori PGK berisi dua kategori berbeda dipisah garis miring, misalnya Benar/Salah.');
          label = ['', ''];
        } else if (label[0].indexOf(',') >= 0 || label[1].indexOf(',') >= 0) {
          G('Soal', b, 'Kategori PGK', 'Nama kategori tidak boleh memuat koma.');
        }
        o.label = label;
        var kunciPgk = teks(s.kunci).split(',').map(function (x) { return x.trim(); });
        if (teks(s.kunci) === '') G('Soal', b, 'Kunci', 'Kunci PGK wajib diisi, misalnya Benar,Salah,Benar.');
        else if (kunciPgk.length !== o.pernyataan.length) G('Soal', b, 'Kunci', 'Jumlah kunci (' + kunciPgk.length + ') harus sama dengan jumlah pernyataan (' + o.pernyataan.length + ').');
        else if (label[0]) {
          var kanon = [];
          kunciPgk.forEach(function (x) {
            if (x.toLowerCase() === label[0].toLowerCase()) kanon.push(label[0]);
            else if (x.toLowerCase() === label[1].toLowerCase()) kanon.push(label[1]);
            else G('Soal', b, 'Kunci', 'Kunci "' + x + '" bukan salah satu kategori (' + label[0] + ' atau ' + label[1] + ').');
          });
          o.kunci = kanon.join(',');
        }
        if (teks(s.skor) !== '') W('Soal', b, 'Skor (PG/MCMA)', 'Skor diabaikan untuk PGK: skor maksimal otomatis sama dengan jumlah pernyataan.');
        o.skor_maks = o.pernyataan.length;
      } else if (o.tipe === 'URAIAN') {
        abaikan(adaOpsi, 'Opsi A-D', 'URAIAN');
        abaikan(adaPern, 'Pernyataan', 'URAIAN');
        abaikan(s.kategori, 'Kategori PGK', 'URAIAN');
        abaikan(s.kunci, 'Kunci', 'URAIAN');
        if (teks(s.skor) !== '') W('Soal', b, 'Skor (PG/MCMA)', 'Skor diabaikan untuk URAIAN: skor maksimal otomatis sama dengan jumlah skor kriteria di sheet Rubrik.');
      }
      if (no >= 1 && !peta[no]) peta[no] = o;
      soal.push(o);
    });

    // ---------- Rubrik ----------
    var rubrikPerSoal = {};
    var rubrik = [];
    (mentah.rubrik || []).forEach(function (rb) {
      var b = rb.baris;
      var no = bulat(rb.no);
      var sl = peta[no];
      var ok = true;
      if (!sl) { G('Rubrik', b, 'No Soal', 'Nomor soal ' + teks(rb.no) + ' tidak ada di sheet Soal.'); ok = false; }
      else if (sl.tipe !== 'URAIAN') { G('Rubrik', b, 'No Soal', 'Soal nomor ' + no + ' bukan bertipe URAIAN, sehingga tidak memakai rubrik.'); ok = false; }
      var ke = bulat(rb.ke);
      if (!(ke >= 1)) { G('Rubrik', b, 'Kriteria ke-', 'Urutan kriteria harus bilangan bulat mulai 1.'); ok = false; }
      if (!rb.kriteria) { G('Rubrik', b, 'Kriteria / langkah', 'Nama kriteria wajib diisi.'); ok = false; }
      if (!rb.pedoman) { G('Rubrik', b, 'Pedoman pemberian skor', 'Pedoman pemberian skor wajib diisi.'); ok = false; }
      var sk = angka(rb.skor);
      if (!(sk > 0 && sk <= 100)) { G('Rubrik', b, 'Skor maks', 'Skor maksimal kriteria harus angka lebih dari 0 (maksimal 100).'); ok = false; }
      if (!ok) return;
      var daftar = rubrikPerSoal[no] = rubrikPerSoal[no] || [];
      if (daftar.some(function (x) { return x.ke === ke; })) { G('Rubrik', b, 'Kriteria ke-', 'Kriteria ke-' + ke + ' untuk soal ' + no + ' sudah ada.'); return; }
      daftar.push({ no_soal: no, ke: ke, kriteria: rb.kriteria, pedoman: rb.pedoman, skor_maks: bulat2(sk), baris: b });
    });
    soal.forEach(function (s) {
      if (s.tipe !== 'URAIAN') return;
      var daftar = rubrikPerSoal[s.no];
      if (!daftar || !daftar.length) { G('Soal', s.baris, 'Soal', 'Soal URAIAN memerlukan minimal satu kriteria di sheet Rubrik.'); return; }
      daftar.sort(function (x, y) { return x.ke - y.ke; });
      s.skor_maks = bulat2(daftar.reduce(function (a, x) { return a + x.skor_maks; }, 0));
      daftar.forEach(function (x) { rubrik.push(x); });
    });

    // ---------- Peringatan analisis ----------
    var perLevel = { L1: 0, L2: 0, L3: 0 };
    var perIndikator = {};
    soal.forEach(function (s) {
      if (perLevel[s.level] !== undefined) perLevel[s.level]++;
      var kunciInd = s.indikator.toLowerCase().replace(/\s+/g, ' ');
      if (kunciInd) {
        perIndikator[kunciInd] = perIndikator[kunciInd] || { teks: s.indikator, n: 0 };
        perIndikator[kunciInd].n++;
      }
    });
    if (soal.length) {
      LEVEL.forEach(function (lv) {
        if (!perLevel[lv]) W('Soal', 0, 'Level', 'Tidak ada soal level ' + lv + '. Capaian level tersebut tidak dapat dianalisis.');
        else if (perLevel[lv] < 3) W('Soal', 0, 'Level', 'Level ' + lv + ' hanya diukur oleh ' + perLevel[lv] + ' soal. Analisis level tersebut terbatas.');
      });
      Object.keys(perIndikator).forEach(function (kk) {
        if (perIndikator[kk].n < 3) W('Soal', 0, 'Indikator', 'Indikator "' + perIndikator[kk].teks + '" hanya diukur oleh ' + perIndikator[kk].n + ' soal. Analisis indikator terbatas.');
      });
    }
    if (tersedia) {
      Object.keys(tersedia).forEach(function (f) {
        if (!gambarDipakai[f]) W('Soal', 0, 'Gambar', 'Berkas "' + tersedia[f] + '" ada di folder gambar tetapi tidak dipakai soal mana pun.');
      });
    }

    // ---------- Ringkasan ----------
    var ringkasan = null;
    var data = null;
    if (!galat.length) {
      soal.sort(function (x, y) { return x.no - y.no; });
      ringkasan = { jumlah_soal: soal.length, total_skor: 0, per_tipe: {}, per_level: {} };
      TIPE.forEach(function (t) { ringkasan.per_tipe[t] = { n: 0, skor: 0 }; });
      LEVEL.forEach(function (l) { ringkasan.per_level[l] = { n: 0, skor: 0 }; });
      soal.forEach(function (s) {
        ringkasan.total_skor = bulat2(ringkasan.total_skor + s.skor_maks);
        ringkasan.per_tipe[s.tipe].n++; ringkasan.per_tipe[s.tipe].skor = bulat2(ringkasan.per_tipe[s.tipe].skor + s.skor_maks);
        ringkasan.per_level[s.level].n++; ringkasan.per_level[s.level].skor = bulat2(ringkasan.per_level[s.level].skor + s.skor_maks);
      });
      data = { paket: paket, kategori: kategori, soal: soal, rubrik: rubrik };
    }
    return { galat: galat, peringatan: peringatan, data: data, ringkasan: ringkasan };
  }

  function periksa(aoaPaket, aoaSoal, aoaRubrik, opsi) {
    return validasi(baca(aoaPaket, aoaSoal, aoaRubrik), opsi);
  }

  function teksGalat(g) {
    return 'Sheet ' + g.lembar + (g.baris ? ', baris ' + g.baris : '') + (g.kolom ? ', kolom ' + g.kolom : '') + ': ' + g.pesan;
  }

  var api = { baca: baca, validasi: validasi, periksa: periksa, teksGalat: teksGalat, TIPE: TIPE, LEVEL: LEVEL };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PaketValidasi = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
