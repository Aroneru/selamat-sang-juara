/* /api/upload  (admin)
   Menerima satu foto (JPG, PNG, atau WebP) sebagai isi request, menyimpannya
   di Vercel Blob, lalu mengembalikan alamatnya. Foto baru tampil di halaman
   setelah admin menekan Simpan. */
import { put } from '@vercel/blob';
import { PHOTO_PREFIX, json, requireAdmin } from './_shared.js';

const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const MAX_BYTES = 4 * 1024 * 1024; // batas request Vercel Functions ±4,5 MB
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function looksLike(buf, type) {
  if (type === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (type === 'image/png') return buf.subarray(0, 8).equals(PNG_SIGNATURE);
  if (type === 'image/webp') return buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
  return false;
}

export async function POST(request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const ext = TYPES[type];
  if (!ext) return json({ error: 'Foto harus berformat JPG, PNG, atau WebP.' }, 415);
  if (Number(request.headers.get('content-length') || 0) > MAX_BYTES) {
    return json({ error: 'Ukuran foto maksimal 4 MB.' }, 413);
  }

  const buf = Buffer.from(await request.arrayBuffer());
  if (!buf.length || buf.length > MAX_BYTES) return json({ error: 'Ukuran foto maksimal 4 MB.' }, 413);
  if (!looksLike(buf, type)) return json({ error: 'File ini bukan gambar yang valid.' }, 415);

  try {
    const blob = await put(`${PHOTO_PREFIX}foto.${ext}`, buf, {
      access: 'public',
      addRandomSuffix: true,
      contentType: type,
    });
    return json({ ok: true, url: blob.url });
  } catch (err) {
    console.error('[api/upload]', err);
    return json({ error: 'Gagal mengunggah foto. Coba lagi sebentar.' }, 502);
  }
}
