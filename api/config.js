/* /api/config
   GET     → isi halaman yang tersimpan (publik, dibaca halaman utama)
   GET ?check → cek kata sandi admin
   PUT     → simpan isi baru (admin)
   DELETE  → hapus isi tersimpan; halaman kembali memakai js/config.js (admin)

   Kenapa setiap simpan menjadi file baru: file Blob publik yang ditimpa atau dihapus
   bisa tetap tersaji dari cache CDN hingga ±60 detik. Alamat baru tidak pernah ada di
   cache, dan versi terbaru dicari lewat list() yang selalu mutakhir. Nama file versi
   sekaligus menjadi "etag" untuk mencegah dua tab saling menimpa. */
import { del, list, put } from '@vercel/blob';
import { CONFIG_DIR, PHOTO_PREFIX, HttpError, json, requireAdmin, sanitizeConfig } from './_shared.js';

// CDN Vercel menyimpan jawaban publik sebentar agar hemat kuota.
// Admin selalu meminta versi terbaru lewat parameter ?v=… (kunci cache berbeda).
const PUBLIC_CACHE = { 'vercel-cdn-cache-control': 'max-age=10, stale-while-revalidate=50' };
const EMPTY = { config: null, etag: null, updatedAt: null };
const CONFLICT = 'Isi halaman sudah diubah dari tab atau perangkat lain. Muat ulang dashboard dulu.';

/** Semua versi isi, terbaru di depan. */
async function versions() {
  const { blobs } = await list({ prefix: CONFIG_DIR, limit: 100 });
  return blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
}

// Isi satu versi tidak pernah berubah, jadi instance yang masih hangat boleh mengingatnya.
let memo = { pathname: '', config: null };

async function readConfig() {
  const [latest] = await versions();
  if (!latest) return EMPTY;
  if (memo.pathname !== latest.pathname) {
    const res = await fetch(latest.url, { cache: 'no-store' });
    if (res.status === 404) return EMPTY; // baru saja dihapus
    if (!res.ok) throw new Error(`Blob ${res.status}`);
    memo = { pathname: latest.pathname, config: await res.json() };
  }
  return { config: memo.config, etag: latest.pathname, updatedAt: latest.uploadedAt };
}

// Foto lama yang tidak dipakai lagi dihapus agar penyimpanan tetap kecil.
async function removePhotosExcept(keepUrl) {
  const { blobs } = await list({ prefix: PHOTO_PREFIX, limit: 100 });
  const unused = blobs.map((b) => b.url).filter((url) => url !== keepUrl);
  if (unused.length) await del(unused);
}

export async function GET(request) {
  if (new URL(request.url).searchParams.has('check')) {
    return (await requireAdmin(request)) || json({ ok: true });
  }
  try {
    return json(await readConfig(), 200, PUBLIC_CACHE);
  } catch (err) {
    console.error('[api/config] GET', err);
    return json({ error: 'Gagal membaca isi halaman.' }, 502);
  }
}

export async function PUT(request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  let config;
  try {
    const body = await request.json();
    config = sanitizeConfig(body && body.config);
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    return json({ error: 'Data tidak valid.' }, 400);
  }

  // Versi yang sedang diedit admin; kosong berarti admin mulai dari isi bawaan (belum pernah disimpan).
  const expected = request.headers.get('if-match') || '';
  try {
    const before = await versions();
    if (expected !== (before[0] ? before[0].pathname : '')) return json({ error: CONFLICT }, 412);

    const blob = await put(`${CONFIG_DIR}isi.json`, JSON.stringify(config, null, 2), {
      access: 'public',
      addRandomSuffix: true, // alamat baru setiap simpan
      contentType: 'application/json',
      cacheControlMaxAge: 31536000, // isi satu versi tidak pernah berubah
    });
    memo = { pathname: blob.pathname, config };
    // Versi lama tidak dibaca lagi. Gagal menghapus tidak membatalkan penyimpanan.
    if (before.length) await del(before.map((b) => b.url)).catch((err) => console.warn('[api/config] cleanup', err));
    await removePhotosExcept(config.foto).catch((err) => console.warn('[api/config] cleanup', err));
    return json({ ok: true, config, etag: blob.pathname, updatedAt: new Date().toISOString() });
  } catch (err) {
    console.error('[api/config] PUT', err);
    return json({ error: 'Gagal menyimpan. Coba lagi sebentar.' }, 502);
  }
}

export async function DELETE(request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    const all = await versions();
    if (all.length) await del(all.map((b) => b.url));
    await removePhotosExcept('');
    return json({ ok: true });
  } catch (err) {
    console.error('[api/config] DELETE', err);
    return json({ error: 'Gagal mengembalikan isi bawaan.' }, 502);
  }
}
