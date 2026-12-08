/* Bagian bersama untuk API admin.
   File berawalan "_" tidak dijadikan endpoint oleh Vercel. */
import { createHash, timingSafeEqual } from 'node:crypto';

// BLOB_PREFIX hanya untuk pengujian lokal agar tidak menyentuh data produksi.
const prefix = (process.env.BLOB_PREFIX || 'selamat/').replace(/^\/+/, '');
// Setiap penyimpanan isi menjadi file baru di folder ini (lihat api/config.js).
export const CONFIG_DIR = `${prefix}isi/`;
export const PHOTO_PREFIX = `${prefix}foto/`;

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...headers,
    },
  });
}

const digest = (value) => createHash('sha256').update(String(value)).digest();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Mengembalikan null jika kata sandi benar, atau Response 401/503 jika tidak. */
export async function requireAdmin(request) {
  const expected = process.env.ADMIN_PASSWORD || '';
  if (expected.length < 8) {
    return json({ error: 'ADMIN_PASSWORD belum diatur di Vercel (minimal 8 karakter).' }, 503);
  }
  const header = request.headers.get('authorization') || '';
  let given = '';
  try {
    given = header.startsWith('Bearer ') ? decodeURIComponent(header.slice(7).trim()) : '';
  } catch {
    given = '';
  }
  if (given && timingSafeEqual(digest(given), digest(expected))) return null;
  await sleep(800); // memperlambat tebak-tebakan kata sandi
  return json({ error: 'Kata sandi salah.' }, 401);
}

/* ---------- Validasi isi halaman ---------- */

const FIELDS = { nama: 80, gelar: 80, periode: 60, labelAtas: 60, dari: 80, kota: 60, tanggal: 60 };
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function text(value, max, multiline = false) {
  let s = typeof value === 'string' ? value : value == null ? '' : String(value);
  s = s.replace(/\r\n?/g, '\n').replace(CONTROL_CHARS, '');
  s = multiline ? s.replace(/\t/g, ' ').replace(/\n{3,}/g, '\n\n') : s.replace(/\s+/g, ' ');
  return s.trim().slice(0, max);
}

function photoUrl(value) {
  const s = text(value, 600);
  if (!s) return '';
  if (/^assets\/[\w\-./]+$/.test(s) && !s.includes('..')) return s;
  let url = null;
  try {
    url = new URL(s);
  } catch {
    url = null;
  }
  if (url && url.protocol === 'https:') return url.href;
  throw new HttpError(400, 'Alamat foto tidak valid.');
}

export function sanitizeConfig(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'Data tidak valid.');
  }
  const out = {};
  for (const [key, max] of Object.entries(FIELDS)) out[key] = text(input[key], max);
  out.pesan = text(input.pesan, 1200, true);
  if (!out.nama) throw new HttpError(400, 'Nama penerima wajib diisi.');

  const rawPoin = input.poin;
  if (rawPoin == null || String(rawPoin).trim() === '') throw new HttpError(400, 'Poin wajib diisi.');
  const poin = typeof rawPoin === 'number' ? rawPoin : Number(String(rawPoin).replace(/[.,\s]/g, ''));
  if (!Number.isSafeInteger(poin) || poin < 0 || poin > 999_999_999) {
    throw new HttpError(400, 'Poin harus bilangan bulat antara 0 dan 999.999.999.');
  }
  out.poin = poin;
  out.foto = photoUrl(input.foto);

  const list = Array.isArray(input.harapan) ? input.harapan : [];
  if (list.length > 12) throw new HttpError(400, 'Maksimal 12 harapan.');
  out.harapan = list
    .map((h) => ({
      jp: text(h?.jp, 40),
      romaji: text(h?.romaji, 60),
      teks: text(h?.teks, 280),
      dari: text(h?.dari, 60),
    }))
    .filter((h) => h.teks);

  // Gacha: hanya disimpan jika dikirim, agar isi lama tanpa gacha tetap memakai js/config.js.
  if (Array.isArray(input.gacha)) {
    if (input.gacha.length > MAX_CAPSULES) throw new HttpError(400, `Maksimal ${MAX_CAPSULES} kapsul gacha.`);
    out.gacha = input.gacha.map((item) => {
      const jenis = GACHA_JENIS.includes(item?.jenis) ? item.jenis : 'hadiah';
      return { jenis, label: text(item?.label, 40) || GACHA_LABEL[jenis] };
    });
  }
  return out;
}

const MAX_CAPSULES = 12;
const GACHA_LABEL = {
  hadiah: 'Hadiah',
  zonk: 'Zonk',
  fuji: 'Lukisan "Fuji Senja"',
  omikuji: 'Omikuji 大吉',
  daruma: 'Daruma penyemangat',
};
const GACHA_JENIS = Object.keys(GACHA_LABEL);
