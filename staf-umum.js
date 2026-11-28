/* Nenamka CALAKAN - fungsi bersama halaman staf (admin, guru, pengawas).
 * Dimuat setelah config.js. Menyediakan objek global NC. */
window.NC = (function () {
  'use strict';

  var CFG = window.CONFIG || {};
  var KUNCI = 'nc_staf';
  var sesi = null;
  try { sesi = JSON.parse(sessionStorage.getItem(KUNCI) || 'null'); } catch (e) { sesi = null; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function simpan(token, profil) {
    sesi = { token: token, profil: profil };
    try { sessionStorage.setItem(KUNCI, JSON.stringify(sesi)); } catch (e) {}
  }

  function hapus() {
    sesi = null;
    try { sessionStorage.removeItem(KUNCI); } catch (e) {}
  }

  function keluar() {
    hapus();
    location.replace('staf.html');
  }

  /** Memastikan sudah masuk dengan peran yang diizinkan; bila tidak, kembali ke halaman masuk. */
  function wajibMasuk(peranDiizinkan) {
    if (!sesi || !sesi.profil || peranDiizinkan.indexOf(sesi.profil.peran) < 0) {
      location.replace('staf.html');
      return null;
    }
    return sesi;
  }

  function api(aksi, data, batasMs) {
    var ctl = new AbortController();
    var t = setTimeout(function () { ctl.abort(); }, batasMs || 30000);
    return fetch(CFG.URL_GAS, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // menghindari preflight CORS
      body: JSON.stringify({ aksi: aksi, data: data || null, token: sesi ? sesi.token : null }),
      signal: ctl.signal
    }).then(function (res) { return res.json(); })
      .then(function (j) {
        clearTimeout(t);
        if (j && j.ok === false && /^Sesi berakhir/.test(j.pesan || '')) keluar();
        return j;
      }, function (e) { clearTimeout(t); throw e; });
  }

  function login(username, sandi) {
    return api('login', { jenis: 'staf', id: username, sandi: sandi }).then(function (j) {
      if (j.ok) simpan(j.token, j.profil);
      return j;
    });
  }

  // ---- notifikasi singkat
  var toastEl = null, toastId = null;
  function toast(pesan, jenis) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      document.body.appendChild(toastEl);
    }
    toastEl.className = 'fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] text-white text-sm px-4 py-2 rounded-lg shadow-lg max-w-[90%] text-center ' +
      (jenis === 'galat' ? 'bg-red-600' : 'bg-gray-900');
    toastEl.textContent = pesan;
    toastEl.style.display = 'block';
    clearTimeout(toastId);
    toastId = setTimeout(function () { toastEl.style.display = 'none'; }, 4500);
  }

  // ---- pemuat layar penuh
  var loaderEl = null;
  function loader(aktif, teks) {
    if (!loaderEl) {
      loaderEl = document.createElement('div');
      loaderEl.className = 'fixed inset-0 bg-white/80 z-[85] flex flex-col gap-3 items-center justify-center';
      loaderEl.innerHTML = '<div style="border:4px solid #f3f3f3;border-top:4px solid #3498db;border-radius:50%;width:30px;height:30px;animation:nc-spin 1s linear infinite"></div>' +
        '<p class="text-sm text-gray-600" data-teks></p>' +
        '<style>@keyframes nc-spin{to{transform:rotate(360deg)}}</style>';
      loaderEl.style.display = 'none';
      document.body.appendChild(loaderEl);
    }
    loaderEl.querySelector('[data-teks]').textContent = teks || '';
    loaderEl.style.display = aktif ? 'flex' : 'none';
  }

  return {
    CFG: CFG, esc: esc, simpan: simpan, hapus: hapus, keluar: keluar, wajibMasuk: wajibMasuk,
    sesi: function () { return sesi; }, api: api, login: login, toast: toast, loader: loader
  };
})();
