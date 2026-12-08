/* =====================================================================
   Admin dashboard · halaman ucapan
   Membaca dan menyimpan isi halaman lewat /api/config (Vercel Blob).
   Kata sandi hanya disimpan di sessionStorage selama tab ini terbuka.
   ===================================================================== */
(() => {
  'use strict';

  const STORAGE_KEY = 'selamat-admin';
  const MAX_WISHES = 12;
  const PHOTO_MAX_PX = 800;
  const KEYS = ['nama', 'poin', 'gelar', 'labelAtas', 'periode', 'dari', 'kota', 'tanggal', 'pesan'];
  const WISH_KEYS = ['teks', 'jp', 'romaji', 'dari'];
  const MAX_CAPSULES = 12;
  const GACHA_STORE_PREFIX = 'selamat-gacha:'; // sama dengan js/gacha.js
  const ART = ['fuji', 'omikuji', 'daruma'];
  const CAP_LABEL = (window.SelamatGacha && window.SelamatGacha.DEFAULT_LABEL) || {
    hadiah: 'Hadiah', zonk: 'Zonk', fuji: 'Lukisan "Fuji Senja"', omikuji: 'Omikuji 大吉', daruma: 'Daruma penyemangat',
  };
  const CAP_COLOR = (window.SelamatGacha && window.SelamatGacha.COLOR) || {};
  const CAP_JENIS = Object.keys(CAP_LABEL);

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const fmt = new Intl.NumberFormat('id-ID');
  const timeFmt = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });
  const stampFmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const dateFmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  const el = {
    boot: $('#boot'),
    loginView: $('#login-view'),
    loginForm: $('#login-form'),
    password: $('#password'),
    passwordToggle: $('#password-toggle'),
    loginError: $('#login-error'),
    loginSubmit: $('#login-submit'),
    app: $('#app-view'),
    heading: $('#app-heading'),
    sourceNote: $('#source-note'),
    form: $('#config-form'),
    poinHint: $('#poin-hint'),
    pesanCount: $('#pesan-count'),
    today: $('#today'),
    photoImg: $('#photo-preview'),
    photoEmpty: $('#photo-empty'),
    photoPick: $('#photo-pick'),
    photoRemove: $('#photo-remove'),
    photoInput: $('#photo-input'),
    photoMsg: $('#photo-msg'),
    wishList: $('#wish-list'),
    wishTemplate: $('#wish-template'),
    wishAdd: $('#wish-add'),
    wishCount: $('#wish-count'),
    wishEmpty: $('#wish-empty'),
    capList: $('#cap-list'),
    capTemplate: $('#cap-template'),
    capAdd: $('#cap-add'),
    capCount: $('#cap-count'),
    capEmpty: $('#cap-empty'),
    capOdds: $('#cap-odds'),
    capResetLocal: $('#cap-reset-local'),
    capMsg: $('#cap-msg'),
    reset: $('#reset'),
    status: $('#save-status'),
    statusLink: $('#status-link'),
    revert: $('#revert'),
    save: $('#save'),
    viewPage: $('#view-page'),
    logout: $('#logout'),
  };

  let password = readSession();
  let etag = null; // versi isi tersimpan; mencegah dua tab saling menimpa
  let saved = null; // isi terakhir yang tersimpan, dalam bentuk form
  let foto = '';
  let dirty = false;
  let busy = false;
  let uid = 0;

  /* ---------- Sesi & API ---------- */
  function readSession() {
    try { return sessionStorage.getItem(STORAGE_KEY) || ''; } catch { return ''; }
  }
  function writeSession(value) {
    try {
      if (value) sessionStorage.setItem(STORAGE_KEY, value);
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch { /* mode privat: cukup di memori */ }
  }

  function apiError(status, message) {
    const err = new Error(message);
    err.status = status;
    return err;
  }

  async function api(path, { method = 'GET', body, headers = {}, auth = false } = {}) {
    const init = { method, body, cache: 'no-store', headers: { accept: 'application/json', ...headers } };
    if (auth) init.headers.authorization = `Bearer ${encodeURIComponent(password)}`;
    let res;
    try {
      res = await fetch(path, init);
    } catch {
      throw apiError(0, 'Tidak bisa terhubung ke server. Periksa koneksi internet, lalu coba lagi.');
    }
    let data = null;
    try { data = await res.json(); } catch { data = null; }
    if (!res.ok) throw apiError(res.status, (data && data.error) || `Terjadi kesalahan (${res.status}).`);
    return data || {};
  }

  // 401 di tengah jalan (kata sandi diganti): kembali ke layar masuk tanpa membuang isian.
  function handleAuthError(err) {
    if (err.status !== 401) return false;
    password = '';
    writeSession('');
    showLogin('Kata sandi tidak berlaku lagi. Masuk kembali; isian yang belum disimpan tetap ada.');
    return true;
  }

  /* ---------- Tampilan ---------- */
  function showLogin(message = '') {
    el.boot.hidden = true;
    el.app.hidden = true;
    el.loginView.hidden = false;
    el.loginError.textContent = message;
    el.password.value = '';
    el.password.focus();
  }
  function showApp() {
    el.boot.hidden = true;
    el.loginView.hidden = true;
    el.app.hidden = false;
  }

  function setBusy(button, on, label) {
    if (on) {
      button.dataset.label = button.textContent.trim();
      button.textContent = label;
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
    } else {
      if (button.dataset.label) button.textContent = button.dataset.label;
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  }

  function setStatus(message, tone = '') {
    if (el.status.textContent !== message) el.status.textContent = message;
    el.status.dataset.tone = tone;
  }
  function setPhotoMsg(message, tone = '') {
    el.photoMsg.textContent = message;
    el.photoMsg.dataset.tone = tone;
  }
  function showSource(updatedAt) {
    el.sourceNote.textContent = updatedAt
      ? `Terakhir disimpan ${stampFmt.format(new Date(updatedAt))}.`
      : 'Belum ada isi yang disimpan dari dashboard, jadi isian di bawah diambil dari file js/config.js. Ubah lalu tekan Simpan.';
  }

  /* ---------- Data ↔ form ---------- */
  function fileConfig() {
    return {
      nama: '', poin: 0, gelar: '', periode: '', labelAtas: '', dari: '', kota: '', tanggal: '', pesan: '', foto: '', harapan: [], gacha: [],
      ...(window.SELAMAT || {}),
    };
  }

  function parsePoin(value) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return Number.isInteger(value) ? Math.max(0, value) : Math.round(value * 1000);
    }
    const digits = String(value).replace(/\D/g, '');
    return digits ? Number(digits) : 0;
  }

  function normalize(cfg) {
    const s = (v) => (v == null ? '' : String(v));
    const out = {};
    for (const key of KEYS) out[key] = s(cfg[key]);
    out.poin = cfg.poin == null || cfg.poin === '' ? '' : String(parsePoin(cfg.poin));
    out.foto = s(cfg.foto);
    out.harapan = (Array.isArray(cfg.harapan) ? cfg.harapan : [])
      .slice(0, MAX_WISHES)
      .map((h) => Object.fromEntries(WISH_KEYS.map((k) => [k, s(h && h[k])])));
    out.gacha = (Array.isArray(cfg.gacha) ? cfg.gacha : [])
      .slice(0, MAX_CAPSULES)
      .map((g) => ({ jenis: CAP_JENIS.includes(g && g.jenis) ? g.jenis : 'hadiah', label: s(g && g.label) }));
    return out;
  }

  const snapshot = (st) => JSON.stringify([
    KEYS.map((k) => st[k]),
    st.foto,
    st.harapan.map((h) => WISH_KEYS.map((k) => h[k])),
    st.gacha.map((g) => [g.jenis, g.label]),
  ]);

  function readForm() {
    const st = {};
    for (const key of KEYS) st[key] = el.form.elements[key].value;
    st.foto = foto;
    st.harapan = $$('.wish', el.wishList).map((li) => (
      Object.fromEntries(WISH_KEYS.map((k) => [k, $(`[data-key="${k}"]`, li).value]))
    ));
    st.gacha = $$('.cap', el.capList).map((li) => ({
      jenis: $('[data-key="jenis"]', li).value,
      label: $('[data-key="label"]', li).value,
    }));
    return st;
  }

  function fill(st) {
    for (const key of KEYS) el.form.elements[key].value = st[key];
    foto = st.foto;
    renderPhoto();
    el.wishList.replaceChildren(...st.harapan.map(createWish));
    renumber();
    el.capList.replaceChildren(...st.gacha.map(createCap));
    renumberCaps();
    updateHints();
    clearInvalid();
  }

  function computeDirty() {
    dirty = Boolean(saved) && snapshot(readForm()) !== snapshot(saved);
  }
  function refreshButtons() {
    el.save.disabled = busy || !dirty;
    el.revert.disabled = busy || !dirty;
  }
  function onChange() {
    computeDirty();
    refreshButtons();
    if (dirty) {
      setStatus('Ada perubahan yang belum disimpan.', 'warn');
      el.statusLink.hidden = true;
    } else if (el.status.dataset.tone === 'warn') {
      setStatus('Tidak ada perubahan.');
    }
  }

  function updateHints() {
    const poin = el.form.elements.poin.value;
    el.poinHint.textContent = poin
      ? `Tampil sebagai ${fmt.format(Number(poin))} poin.`
      : 'Angka saja, tanpa titik atau koma.';
    el.pesanCount.textContent = `${el.form.elements.pesan.value.length}/1200`;
  }

  /* ---------- Harapan (papan ema) ---------- */
  function createWish(h = {}) {
    const li = el.wishTemplate.content.firstElementChild.cloneNode(true);
    const id = `w${++uid}`;
    for (const key of WISH_KEYS) {
      const input = $(`[data-key="${key}"]`, li);
      input.id = `${id}-${key}`;
      input.value = h[key] || '';
      $(`label[data-for="${key}"]`, li).htmlFor = input.id;
    }
    return li;
  }

  function renumber() {
    const items = $$('.wish', el.wishList);
    items.forEach((li, i) => {
      const n = i + 1;
      $('.wish__num', li).textContent = String(n);
      const up = $('[data-act="up"]', li);
      const down = $('[data-act="down"]', li);
      up.disabled = i === 0;
      down.disabled = i === items.length - 1;
      up.setAttribute('aria-label', `Naikkan harapan ${n}`);
      down.setAttribute('aria-label', `Turunkan harapan ${n}`);
      $('[data-act="remove"]', li).setAttribute('aria-label', `Hapus harapan ${n}`);
    });
    el.wishAdd.disabled = items.length >= MAX_WISHES;
    el.wishCount.textContent = `${items.length} dari ${MAX_WISHES}`;
    el.wishEmpty.hidden = items.length > 0;
  }

  el.wishAdd.addEventListener('click', () => {
    if ($$('.wish', el.wishList).length >= MAX_WISHES) return;
    const li = createWish();
    el.wishList.append(li);
    renumber();
    onChange();
    $('[data-key="teks"]', li).focus();
  });

  el.wishList.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-act]');
    if (!btn || btn.disabled) return;
    const li = btn.closest('.wish');
    const act = btn.dataset.act;
    if (act === 'remove') {
      const next = li.nextElementSibling || li.previousElementSibling;
      li.remove();
      renumber();
      onChange();
      (next ? $('[data-act="remove"]', next) : el.wishAdd).focus();
      return;
    }
    if (act === 'up' && li.previousElementSibling) li.previousElementSibling.before(li);
    if (act === 'down' && li.nextElementSibling) li.nextElementSibling.after(li);
    renumber();
    onChange();
    // Elemen yang dipindah kehilangan fokus; kembalikan ke tombol yang masih aktif.
    (btn.disabled ? $(`[data-act="${act === 'up' ? 'down' : 'up'}"]`, li) : btn).focus();
  });

  /* ---------- Gacha (kapsul) ---------- */
  function paintCap(li, jenis) {
    li.dataset.jenis = jenis;
    li.style.setProperty('--cap', CAP_COLOR[jenis] || '#c0242e');
  }

  function createCap(g = { jenis: 'hadiah', label: '' }) {
    const li = el.capTemplate.content.firstElementChild.cloneNode(true);
    const id = `c${++uid}`;
    for (const key of ['jenis', 'label']) {
      const input = $(`[data-key="${key}"]`, li);
      input.id = `${id}-${key}`;
      input.value = g[key] || '';
      $(`label[data-for="${key}"]`, li).htmlFor = input.id;
    }
    paintCap(li, g.jenis);
    return li;
  }

  function renumberCaps() {
    const items = $$('.cap', el.capList);
    items.forEach((li, i) => {
      $('.cap__num', li).textContent = String(i + 1);
      $('[data-act="remove"]', li).setAttribute('aria-label', `Hapus kapsul ${i + 1}`);
    });
    el.capAdd.disabled = items.length >= MAX_CAPSULES;
    el.capCount.textContent = `${items.length} dari ${MAX_CAPSULES}`;
    el.capEmpty.hidden = items.length > 0;

    const total = items.length;
    const count = { hadiah: 0, zonk: 0, seni: 0 };
    items.forEach((li) => {
      const jenis = li.dataset.jenis;
      count[ART.includes(jenis) ? 'seni' : jenis] += 1;
    });
    const parts = [['hadiah', 'hadiah'], ['zonk', 'zonk'], ['seni', 'karya seni']]
      .filter(([key]) => count[key])
      .map(([key, name]) => `${name} ${count[key]} dari ${total}`);
    el.capOdds.textContent = total ? `Peluang per putaran: ${parts.join(' · ')}.` : '';
  }

  el.capAdd.addEventListener('click', () => {
    if ($$('.cap', el.capList).length >= MAX_CAPSULES) return;
    const li = createCap();
    el.capList.append(li);
    renumberCaps();
    onChange();
    $('[data-key="label"]', li).focus();
  });

  // Ganti jenis: isi nama bawaan jika nama masih kosong atau masih nama bawaan jenis sebelumnya.
  el.capList.addEventListener('input', (event) => {
    const select = event.target.closest('select[data-key="jenis"]');
    if (!select) return;
    const li = select.closest('.cap');
    const label = $('[data-key="label"]', li);
    const before = li.dataset.jenis;
    const current = label.value.trim();
    if (!current || current === CAP_LABEL[before]) {
      label.value = select.value === 'hadiah' ? '' : CAP_LABEL[select.value];
    }
    if (select.value !== 'hadiah') label.removeAttribute('aria-invalid');
    paintCap(li, select.value);
    renumberCaps();
  });

  el.capList.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-act="remove"]');
    if (!btn) return;
    const li = btn.closest('.cap');
    const next = li.nextElementSibling || li.previousElementSibling;
    li.remove();
    renumberCaps();
    onChange();
    (next ? $('[data-act="remove"]', next) : el.capAdd).focus();
  });

  el.capResetLocal.addEventListener('click', () => {
    let removed = 0;
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key && key.startsWith(GACHA_STORE_PREFIX)) {
          localStorage.removeItem(key);
          removed += 1;
        }
      }
    } catch { /* penyimpanan diblokir */ }
    el.capMsg.dataset.tone = removed ? 'ok' : '';
    el.capMsg.textContent = removed
      ? 'Gacha di perangkat ini sudah direset. Buka halaman untuk memutar lagi.'
      : 'Belum ada putaran tersimpan di perangkat ini.';
  });

  /* ---------- Foto ---------- */
  function renderPhoto() {
    const has = Boolean(foto);
    el.photoImg.hidden = !has;
    el.photoEmpty.hidden = has;
    el.photoRemove.hidden = !has;
    el.photoPick.textContent = has ? 'Ganti foto' : 'Pilih foto';
    if (has) el.photoImg.src = /^https?:/i.test(foto) ? foto : `/${foto.replace(/^\/+/, '')}`;
    else el.photoImg.removeAttribute('src');
  }

  async function decodeImage(file) {
    if ('createImageBitmap' in window) {
      try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* coba cara lain */ }
    }
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } catch {
      throw new Error('Foto tidak bisa dibaca. Pakai file JPG atau PNG.');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // Perkecil di browser (sisi terpanjang 800 px, JPEG) agar unggahan cepat dan ringan.
  async function shrinkImage(file) {
    const image = await decodeImage(file);
    const width = image.width || image.naturalWidth;
    const height = image.height || image.naturalHeight;
    const scale = Math.min(1, PHOTO_MAX_PX / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (typeof image.close === 'function') image.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
    if (!blob) throw new Error('Gagal memproses foto. Coba foto lain.');
    return blob;
  }

  el.photoPick.addEventListener('click', () => el.photoInput.click());

  el.photoRemove.addEventListener('click', () => {
    foto = '';
    renderPhoto();
    setPhotoMsg('Foto akan dihapus dari halaman setelah kamu menekan Simpan.');
    onChange();
    el.photoPick.focus();
  });

  el.photoInput.addEventListener('change', async () => {
    const file = el.photoInput.files && el.photoInput.files[0];
    el.photoInput.value = '';
    if (!file) return;
    setBusy(el.photoPick, true, 'Mengunggah…');
    setPhotoMsg('Menyiapkan foto…');
    try {
      const image = await shrinkImage(file);
      setPhotoMsg('Mengunggah foto…');
      const data = await api('/api/upload', {
        method: 'POST',
        auth: true,
        headers: { 'content-type': image.type },
        body: image,
      });
      foto = data.url;
      setPhotoMsg('Foto siap. Tekan Simpan agar tampil di halaman.', 'ok');
      onChange();
    } catch (err) {
      if (!handleAuthError(err)) setPhotoMsg(err.message, 'error');
    } finally {
      setBusy(el.photoPick, false);
      renderPhoto();
    }
  });

  /* ---------- Isian ---------- */
  function clearInvalid() {
    $$('[aria-invalid="true"]', el.form).forEach((node) => node.removeAttribute('aria-invalid'));
  }

  function validate() {
    clearInvalid();
    const problems = [];
    if (!el.form.elements.nama.value.trim()) problems.push([el.form.elements.nama, 'Nama penerima wajib diisi.']);
    if (!el.form.elements.poin.value.trim()) problems.push([el.form.elements.poin, 'Poin wajib diisi.']);
    $$('.wish', el.wishList).forEach((li, i) => {
      const teks = $('[data-key="teks"]', li);
      if (!teks.value.trim()) problems.push([teks, `Teks harapan ${i + 1} masih kosong. Isi teksnya atau hapus kartunya.`]);
    });
    $$('.cap', el.capList).forEach((li, i) => {
      const label = $('[data-key="label"]', li);
      if (li.dataset.jenis === 'hadiah' && !label.value.trim()) {
        problems.push([label, `Isi nama hadiah untuk kapsul ${i + 1}, misalnya Rp5.000.`]);
      }
    });
    problems.forEach(([input]) => input.setAttribute('aria-invalid', 'true'));
    return problems[0] || null;
  }

  el.form.addEventListener('submit', (event) => event.preventDefault());

  el.form.addEventListener('input', (event) => {
    const target = event.target;
    if (target.getAttribute('aria-invalid')) target.removeAttribute('aria-invalid');
    if (target.name === 'poin') {
      const digits = target.value.replace(/\D/g, '');
      if (digits !== target.value) target.value = digits;
    }
    updateHints();
    onChange();
  });

  el.today.addEventListener('click', () => {
    el.form.elements.tanggal.value = dateFmt.format(new Date());
    onChange();
  });

  /* ---------- Simpan, batalkan, kembalikan ---------- */
  async function save() {
    if (busy || !dirty) return;
    const problem = validate();
    if (problem) {
      setStatus(problem[1], 'error');
      problem[0].focus();
      return;
    }
    const current = readForm();
    busy = true;
    refreshButtons();
    setBusy(el.save, true, 'Menyimpan…');
    try {
      const data = await api('/api/config', {
        method: 'PUT',
        auth: true,
        headers: { 'content-type': 'application/json', ...(etag ? { 'if-match': etag } : {}) },
        body: JSON.stringify({ config: { ...current, poin: Number(current.poin) } }),
      });
      etag = data.etag || null;
      saved = normalize(data.config);
      if (snapshot(saved) !== snapshot(readForm())) fill(saved); // tampilkan versi yang benar-benar tersimpan
      showSource(data.updatedAt);
      const link = `/?v=${Date.now()}`;
      el.viewPage.href = link;
      el.statusLink.href = link;
      el.statusLink.hidden = false;
      setPhotoMsg('');
      setStatus(`Tersimpan pukul ${timeFmt.format(new Date())}.`, 'ok');
    } catch (err) {
      if (!handleAuthError(err)) setStatus(err.message, 'error');
    } finally {
      busy = false;
      setBusy(el.save, false);
      computeDirty();
      refreshButtons();
    }
  }

  el.save.addEventListener('click', save);

  el.revert.addEventListener('click', () => {
    if (!saved) return;
    fill(saved);
    setPhotoMsg('');
    onChange();
    setStatus('Perubahan dibatalkan.');
  });

  el.reset.addEventListener('click', async () => {
    const ok = window.confirm(
      'Kembalikan ke isi bawaan?\n\nIsi yang disimpan dari dashboard, termasuk foto, akan dihapus. Halaman kembali memakai isi file js/config.js.',
    );
    if (!ok) return;
    setBusy(el.reset, true, 'Memproses…');
    try {
      await api('/api/config', { method: 'DELETE', auth: true });
      etag = null;
      saved = normalize(fileConfig());
      fill(saved);
      showSource(null);
      onChange();
      const link = `/?v=${Date.now()}`;
      el.viewPage.href = link;
      el.statusLink.href = link;
      el.statusLink.hidden = false;
      setStatus('Isi bawaan dari js/config.js dipulihkan.', 'ok');
    } catch (err) {
      if (!handleAuthError(err)) setStatus(err.message, 'error');
    } finally {
      setBusy(el.reset, false);
    }
  });

  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's' && !el.app.hidden) {
      event.preventDefault();
      save();
    }
  });

  window.addEventListener('beforeunload', (event) => {
    if (!dirty) return;
    event.preventDefault();
    event.returnValue = '';
  });

  /* ---------- Masuk & keluar ---------- */
  el.passwordToggle.addEventListener('click', () => {
    const show = el.password.type === 'password';
    el.password.type = show ? 'text' : 'password';
    el.passwordToggle.textContent = show ? 'Sembunyikan' : 'Lihat';
    el.password.focus();
  });

  el.loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const value = el.password.value;
    if (!value) {
      el.loginError.textContent = 'Isi kata sandi dulu.';
      el.password.focus();
      return;
    }
    el.loginError.textContent = '';
    setBusy(el.loginSubmit, true, 'Memeriksa…');
    password = value;
    try {
      await api('/api/config?check=1', { auth: true });
      writeSession(value);
      if (saved) {
        // kembali dari sesi yang habis: isian sebelumnya masih utuh
        showApp();
        onChange();
        if (dirty) setStatus('Berhasil masuk kembali. Tekan Simpan untuk menyimpan perubahan.', 'warn');
        el.heading.focus();
      } else {
        await enterApp();
      }
    } catch (err) {
      password = '';
      el.loginError.textContent = err.status === 401 ? 'Kata sandi salah. Coba lagi.' : err.message;
      el.password.focus();
    } finally {
      setBusy(el.loginSubmit, false);
    }
  });

  el.logout.addEventListener('click', () => {
    if (dirty && !window.confirm('Ada perubahan yang belum disimpan. Tetap keluar?')) return;
    password = '';
    writeSession('');
    saved = null;
    etag = null;
    dirty = false;
    setStatus('');
    showLogin();
  });

  async function enterApp() {
    showApp();
    el.form.inert = true;
    setStatus('Memuat isi halaman…');
    try {
      const data = await api(`/api/config?v=${Date.now()}`);
      etag = data.etag || null;
      saved = normalize(data.config ? { ...fileConfig(), ...data.config } : fileConfig());
      fill(saved);
      showSource(data.config ? data.updatedAt : null);
      el.form.inert = false;
      setStatus('Semua isi sudah tersimpan.');
      onChange();
      el.heading.focus();
    } catch (err) {
      setStatus(`${err.message} Muat ulang halaman ini untuk mencoba lagi.`, 'error');
    }
  }

  async function boot() {
    if (!password) {
      showLogin();
      return;
    }
    try {
      await api('/api/config?check=1', { auth: true });
      await enterApp();
    } catch (err) {
      password = '';
      writeSession('');
      showLogin(err.status === 401 ? '' : err.message);
    }
  }

  boot();
})();
