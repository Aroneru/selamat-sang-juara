/* =====================================================================
   Gacha keberuntungan · ガチャ
   Mesin gachapon: satu putaran per perangkat. Isi kapsul diatur di
   js/config.js (gacha) atau lewat dashboard /admin.
   Jenis kapsul: "hadiah", "zonk", dan tiga karya seni generatif
   ("fuji", "omikuji", "daruma") yang digambar di <canvas> dan bisa diunduh.
   ===================================================================== */
(() => {
  'use strict';

  const ART = ['fuji', 'omikuji', 'daruma'];
  const JENIS = ['hadiah', 'zonk', ...ART];
  const DEFAULT_LABEL = {
    hadiah: 'Hadiah',
    zonk: 'Zonk',
    fuji: 'Lukisan "Fuji Senja"',
    omikuji: 'Omikuji 大吉',
    daruma: 'Daruma penyemangat',
  };
  const COLOR = { hadiah: '#b8892e', zonk: '#8a7f70', fuji: '#c0242e', omikuji: '#e9a3b4', daruma: '#3a5785' };
  const STORE_PREFIX = 'selamat-gacha:';
  const W = 900;
  const H = 1200;
  const FONT_JP = '"Shippori Mincho B1", "Yu Mincho", "Hiragino Mincho ProN", serif';
  const FONT_ID = '"Plus Jakarta Sans", system-ui, sans-serif';
  const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));
  const stampFmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  function normalizeItems(list) {
    return (Array.isArray(list) ? list : [])
      .map((item) => {
        const jenis = JENIS.includes(item && item.jenis) ? item.jenis : 'hadiah';
        const label = String((item && item.label) || '').trim() || DEFAULT_LABEL[jenis];
        return { jenis, label };
      })
      .slice(0, 12);
  }

  function hash(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  const storage = {
    get(key) {
      try { return JSON.parse(window.localStorage.getItem(key) || 'null'); } catch { return null; }
    },
    set(key, value) {
      try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* tanpa penyimpanan */ }
    },
  };

  function randomInt(n) {
    const buf = new Uint32Array(1);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(buf);
    else buf[0] = Math.floor(Math.random() * 4294967296);
    return buf[0] % n;
  }

  // PRNG kecil berbasis seed, agar karya yang sama bisa digambar ulang.
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (list, rng) => list[Math.floor(rng() * list.length)];

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  /* ------------------------------------------------------------------
     Mesin
     ------------------------------------------------------------------ */
  function init({ items, nama = '', fx = {}, reduced = () => false } = {}) {
    const section = document.getElementById('gacha');
    const pool = normalizeItems(items);
    if (!section || !pool.length) return;

    const machine = document.getElementById('gacha-machine');
    const poolList = document.getElementById('gacha-pool');
    const poolTotal = document.getElementById('gacha-total');
    const spinBtn = document.getElementById('gacha-spin');
    const spinLabel = spinBtn.querySelector('.gacha__spin-label');
    const note = document.getElementById('gacha-note');
    const result = document.getElementById('gacha-result');
    const announce = document.getElementById('gacha-announce');
    const key = STORE_PREFIX + hash(JSON.stringify(pool));
    let spinning = false;

    renderPool();
    section.hidden = false;

    const previous = storage.get(key);
    if (previous && Number.isInteger(previous.index) && pool[previous.index]) {
      lock();
      showResult(previous, false);
    }

    spinBtn.addEventListener('click', spin);

    function renderPool() {
      const groups = new Map();
      for (const item of pool) {
        const id = `${item.jenis}|${item.label}`;
        const group = groups.get(id) || { ...item, n: 0 };
        group.n += 1;
        groups.set(id, group);
      }
      poolList.replaceChildren(...[...groups.values()].map((group) => {
        const li = make('li', 'gacha__pool-item');
        li.style.setProperty('--cap', COLOR[group.jenis]);
        const dot = make('span', 'capsule-dot');
        dot.setAttribute('aria-hidden', 'true');
        const kind = group.jenis === 'zonk' ? 'zonk' : ART.includes(group.jenis) ? 'karya seni' : 'hadiah';
        li.append(dot, make('span', 'gacha__pool-name', group.label), make('span', 'gacha__pool-tag', kind),
          make('span', 'gacha__pool-count', `×${group.n}`));
        return li;
      }));
      poolTotal.textContent = `${pool.length} kapsul · peluang tiap kapsul 1 dari ${pool.length}`;
    }

    function lock(label = 'Sudah diputar') {
      spinBtn.disabled = true;
      spinLabel.textContent = label;
      note.textContent = 'Kesempatan di perangkat ini sudah dipakai.';
    }

    async function spin() {
      if (spinning || spinBtn.disabled) return;
      spinning = true;
      const index = randomInt(pool.length);
      const outcome = { index, seed: randomInt(2147483647), at: Date.now() };
      storage.set(key, outcome); // disimpan dulu: memuat ulang di tengah putaran tidak memberi kesempatan kedua
      lock('Memutar…');
      machine.style.setProperty('--drop', COLOR[pool[index].jenis]);
      machine.classList.remove('is-done');
      if (reduced()) {
        await wait(300);
      } else {
        machine.classList.add('is-spinning');
        await wait(950);
        machine.classList.add('is-dropping');
        await wait(900);
      }
      machine.classList.remove('is-spinning', 'is-dropping');
      await showResult(outcome, true);
      lock();
      spinning = false;
    }

    async function showResult(outcome, fresh) {
      const item = pool[outcome.index];
      const art = ART.includes(item.jenis);
      const kind = art ? 'seni' : item.jenis;
      machine.style.setProperty('--drop', COLOR[item.jenis]);
      machine.classList.add('is-done');

      const card = make('article', `gacha-card gacha-card--${kind}`);
      card.style.setProperty('--cap', COLOR[item.jenis]);
      const capsule = make('div', 'gacha-card__capsule');
      capsule.setAttribute('aria-hidden', 'true');
      capsule.append(make('span', 'gacha-card__half gacha-card__half--top'), make('span', 'gacha-card__half gacha-card__half--bottom'));

      const kicker = make('p', 'gacha-card__kicker');
      const jp = make('span', '', { hadiah: 'あたり！', zonk: 'ざんねん…', seni: '芸術' }[kind]);
      jp.lang = 'ja';
      kicker.append(jp, make('span', '', { hadiah: 'Kamu menang', zonk: 'Belum beruntung', seni: 'Karya seni' }[kind]));

      const title = make('h3', 'gacha-card__title', item.label);
      title.tabIndex = -1;
      const message = {
        hadiah: `Selamat! Kamu mendapat ${item.label}. Simpan tangkapan layar ini, lalu tunjukkan ke tim untuk mengambil hadiahnya.`,
        zonk: 'Zonk! Belum beruntung kali ini. Tenang, gelar juara poin tetap milikmu.',
        fuji: 'Lukisan generatif yang hanya ada satu di dunia: Gunung Fuji saat senja, lambang puncak yang berhasil kamu daki.',
        omikuji: 'Kertas ramalan dengan hasil terbaik, 大吉 (keberuntungan besar). Ramalannya ditulis khusus untukmu.',
        daruma: 'Daruma, boneka penyemangat dari Jepang. Satu matanya diwarnai saat membuat harapan, mata kedua saat harapan tercapai.',
      }[item.jenis];
      card.append(capsule, kicker, title, make('p', 'gacha-card__text', message));

      if (art) {
        const serial = String(1000 + (outcome.seed % 9000));
        const canvas = make('canvas', 'gacha-card__art');
        canvas.width = W;
        canvas.height = H;
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', `${item.label}, karya seni generatif nomor ${serial}`);
        const caption = make('p', 'gacha-card__caption', `Karya #${serial} · dibuat khusus untuk ${nama}`);
        const download = make('button', 'btn btn--ink gacha-card__download');
        download.type = 'button';
        download.append(downloadIcon(), make('span', '', 'Unduh karya (PNG)'));
        download.addEventListener('click', () => saveCanvas(canvas, `gacha-${item.jenis}-${serial}.png`));
        card.append(canvas, caption, download);
        await drawArt(item.jenis, canvas, outcome.seed, nama, serial);
      }

      card.append(make('p', 'gacha-card__time', `Diputar ${stampFmt.format(new Date(outcome.at))}`));
      if (fresh) card.classList.add('is-new');
      result.replaceChildren(card);
      result.hidden = false;

      if (!fresh) return;
      announce.textContent = `Hasil gacha: ${item.label}.`;
      title.focus({ preventScroll: true });
      // Gulir ke wadah hasil (tanpa transform), bukan kartu yang sedang beranimasi.
      result.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'nearest' });
      if (item.jenis === 'hadiah') {
        if (fx.celebrate) fx.celebrate();
      } else if (art && fx.burst) {
        await wait(reduced() ? 0 : 450);
        const box = capsule.getBoundingClientRect();
        fx.burst({ x: box.left + box.width / 2, y: box.top + box.height / 2, count: 50, spread: 1.7, speed: [450, 850] });
      }
    }
  }

  function downloadIcon() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'icon icon--stroke');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M12 4v11M7 10l5 5 5-5M5 20h14');
    svg.append(path);
    return svg;
  }

  function saveCanvas(canvas, filename) {
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.append(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    }, 'image/png');
  }

  /* ------------------------------------------------------------------
     Karya seni generatif (900 × 1200)
     ------------------------------------------------------------------ */
  async function ensureFonts() {
    if (!document.fonts || !document.fonts.load) return;
    const jp = '赤青金富士大吉必勝開運福おみくじ第番仕事健康金運祝達磨一二三四五六七八九十';
    await Promise.all([
      document.fonts.load(`800 100px ${FONT_JP}`, jp),
      document.fonts.load(`700 40px ${FONT_JP}`, jp),
      document.fonts.load(`500 30px ${FONT_JP}`, jp),
      document.fonts.load(`700 30px ${FONT_ID}`, 'Aa'),
      document.fonts.load(`500 30px ${FONT_ID}`, 'Aa'),
    ]).catch(() => {});
  }

  async function drawArt(jenis, canvas, seed, nama, serial) {
    await ensureFonts();
    const ctx = canvas.getContext('2d');
    const rng = mulberry32(seed);
    const caption = `Karya #${serial} · untuk ${nama}`;
    if (jenis === 'fuji') drawFuji(ctx, rng, caption);
    else if (jenis === 'omikuji') drawOmikuji(ctx, rng, caption);
    else drawDaruma(ctx, rng, caption);
  }

  function circle(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, w, h, r);
      return;
    }
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function paper(ctx, rng, color = '#f5efe3') {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 1500; i++) {
      ctx.fillStyle = `rgba(122, 96, 60, ${(0.02 + rng() * 0.06).toFixed(3)})`;
      ctx.fillRect(rng() * W, rng() * H, 1 + rng() * 16, 0.6 + rng() * 1.2);
    }
  }

  function goldFrame(ctx) {
    ctx.save();
    ctx.strokeStyle = '#b8892e';
    ctx.lineWidth = 8;
    ctx.strokeRect(30, 30, W - 60, H - 60);
    ctx.lineWidth = 2;
    ctx.strokeRect(50, 50, W - 100, H - 100);
    ctx.restore();
  }

  function hanko(ctx, x, y, size, char = '祝') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.07);
    ctx.fillStyle = '#c0242e';
    roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.14);
    ctx.fill();
    ctx.fillStyle = '#fff6ea';
    ctx.font = `800 ${Math.round(size * 0.6)}px ${FONT_JP}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(char, 0, size * 0.04);
    ctx.restore();
  }

  function fitText(ctx, text, x, y, maxWidth, size, weight, family, align = 'left') {
    let s = size;
    ctx.font = `${weight} ${s}px ${family}`;
    while (ctx.measureText(text).width > maxWidth && s > 14) {
      s -= 1;
      ctx.font = `${weight} ${s}px ${family}`;
    }
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
  }

  function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    let line = '';
    let lines = 0;
    for (const word of text.split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(test).width > maxWidth) {
        ctx.fillText(line, x, y + lines * lineHeight);
        lines += 1;
        line = word;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
    }
    return lines;
  }

  function verticalText(ctx, text, x, y, size, gap = 1.1) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    [...text].forEach((ch, i) => ctx.fillText(ch, x, y + i * size * gap));
  }

  function kanjiNumber(n) {
    const d = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    if (n < 10) return d[n];
    const tens = Math.floor(n / 10);
    return `${tens > 1 ? d[tens] : ''}十${d[n % 10]}`;
  }

  /* 1 · Fuji Senja (赤富士 / 青富士 / 金富士) */
  function drawFuji(ctx, rng, caption) {
    const palettes = [
      { name: '赤富士', sky: ['#fde6c8', '#f3a273', '#c9392f'], mount: '#6f2622', snow: '#fff6ea', mist: 'rgba(253, 230, 200, .6)' },
      { name: '青富士', sky: ['#eef3f9', '#b9cbe3', '#4f6f9f'], mount: '#1e3456', snow: '#ffffff', mist: 'rgba(238, 243, 249, .65)' },
      { name: '金富士', sky: ['#fcf1d6', '#ebcb84', '#b8892e'], mount: '#3b2d45', snow: '#fff8ea', mist: 'rgba(252, 241, 214, .65)' },
    ];
    const p = pick(palettes, rng);
    paper(ctx, rng);
    ctx.save();
    ctx.beginPath();
    ctx.rect(50, 50, W - 100, H - 100);
    ctx.clip();

    const sky = ctx.createLinearGradient(0, 50, 0, 920);
    sky.addColorStop(0, p.sky[0]);
    sky.addColorStop(0.6, p.sky[1]);
    sky.addColorStop(1, p.sky[2]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, 940);

    // matahari
    const sun = { x: 220 + rng() * 380, y: 290 + rng() * 110, r: 105 + rng() * 45 };
    ctx.fillStyle = 'rgba(192, 36, 46, .16)';
    circle(ctx, sun.x, sun.y, sun.r * 1.25);
    ctx.fill();
    ctx.fillStyle = '#c0242e';
    circle(ctx, sun.x, sun.y, sun.r);
    ctx.fill();

    // awan tipis berlapis
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const y = 170 + rng() * 360;
      const x = -80 + rng() * (W - 220);
      const len = 180 + rng() * 260;
      ctx.strokeStyle = `rgba(255, 250, 240, ${(0.45 + rng() * 0.3).toFixed(2)})`;
      ctx.lineWidth = 12 + rng() * 14;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
      ctx.lineWidth *= 0.55;
      ctx.beginPath();
      ctx.moveTo(x + len * 0.25, y + 24);
      ctx.lineTo(x + len * 0.9, y + 24);
      ctx.stroke();
    }

    // burung
    ctx.strokeStyle = '#1f1b17';
    ctx.lineWidth = 3.5;
    const birds = 3 + Math.floor(rng() * 4);
    for (let i = 0; i < birds; i++) {
      const bx = 110 + rng() * 320;
      const by = 130 + rng() * 170;
      const s = 10 + rng() * 10;
      ctx.beginPath();
      ctx.moveTo(bx - s, by - s * 0.35);
      ctx.quadraticCurveTo(bx - s * 0.4, by - s * 0.55, bx, by);
      ctx.quadraticCurveTo(bx + s * 0.4, by - s * 0.55, bx + s, by - s * 0.35);
      ctx.stroke();
    }

    // gunung: lereng cekung khas Fuji
    const peakX = W / 2 + (rng() - 0.5) * 140;
    const peakY = 470 + rng() * 50;
    const baseY = 905;
    const top = 50;
    const left = { p0: [-40, baseY], c: [peakX - 250, baseY - 50], p1: [peakX - top, peakY] };
    const right = { p0: [W + 40, baseY], c: [peakX + 250, baseY - 50], p1: [peakX + top, peakY] };
    const crater = [[peakX + top * 0.4, peakY + 5], [peakX, peakY - 2], [peakX - top * 0.35, peakY + 6]];
    ctx.fillStyle = p.mount;
    ctx.beginPath();
    ctx.moveTo(...left.p0);
    ctx.quadraticCurveTo(...left.c, ...left.p1);
    [...crater].reverse().forEach((pt) => ctx.lineTo(...pt));
    ctx.lineTo(...right.p1);
    ctx.quadraticCurveTo(...right.c, ...right.p0);
    ctx.closePath();
    ctx.fill();

    // salju: mengikuti lereng, tepi bawah turun seperti alur
    const at = (s, t) => {
      const u = 1 - t;
      return [
        u * u * s.p0[0] + 2 * u * t * s.c[0] + t * t * s.p1[0],
        u * u * s.p0[1] + 2 * u * t * s.c[1] + t * t * s.p1[1],
      ];
    };
    const snowT = 0.8 + rng() * 0.05;
    const SAMPLES = 24; // langkah bilangan bulat: titik t = 1 (puncak) selalu tercapai
    const along = (side, from, to) => {
      for (let i = 0; i <= SAMPLES; i++) ctx.lineTo(...at(side, from + ((to - from) * i) / SAMPLES));
    };
    ctx.fillStyle = p.snow;
    ctx.beginPath();
    along(left, 1, snowT);
    const a = at(left, snowT);
    const b = at(right, snowT);
    const steps = 14;
    for (let i = 1; i < steps; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / steps;
      const y = a[1] + (i % 2 ? 25 + rng() * 55 : -(5 + rng() * 25));
      ctx.lineTo(x, y);
    }
    along(right, snowT, 1);
    crater.forEach((pt) => ctx.lineTo(...pt));
    ctx.closePath();
    ctx.fill();

    // kabut di kaki gunung
    const mist = ctx.createLinearGradient(0, 740, 0, 910);
    mist.addColorStop(0, 'rgba(255, 255, 255, 0)');
    mist.addColorStop(1, p.mist);
    ctx.fillStyle = mist;
    ctx.fillRect(0, 740, W, 170);

    // laut seigaiha
    const r = 34;
    ctx.lineWidth = 2.2;
    for (let row = 0; ; row++) {
      const cy = 905 + r * 0.6 + row * (r / 2);
      if (cy - r > H) break;
      const off = row % 2 ? r : 0;
      for (let cx = off - r * 2; cx <= W + r * 2; cx += r * 2) {
        ctx.fillStyle = '#1e3456';
        circle(ctx, cx, cy, r);
        ctx.fill();
        ctx.strokeStyle = 'rgba(185, 203, 227, .85)';
        for (let k = 0; k < 4; k++) {
          circle(ctx, cx, cy, r * (1 - k / 4.4) - 2);
          ctx.stroke();
        }
      }
    }

    // judul vertikal + stempel
    ctx.fillStyle = '#1f1b17';
    ctx.font = `700 56px ${FONT_JP}`;
    verticalText(ctx, p.name, W - 122, 104, 56);
    hanko(ctx, W - 122, 104 + 3 * 56 * 1.1 + 44, 62);

    ctx.fillStyle = '#e9eef6';
    ctx.textBaseline = 'alphabetic';
    fitText(ctx, caption, 84, H - 82, W - 168, 26, 600, FONT_ID);
    ctx.restore();
    goldFrame(ctx);
  }

  /* 2 · Omikuji 大吉 */
  const FORTUNES = [
    ['仕事', 'Pekerjaan', ['Poinmu terus menanjak. Puncak berikutnya dekat.', 'Ide kecil hari ini, gebrakan besar esok.', 'Kerja sama tim melipatgandakan hasilmu.']],
    ['健康', 'Kesehatan', ['Tidur cukup adalah strategi juara.', 'Jalan sore membawa ide segar.', 'Banyak minum air, semangat ikut mengalir.']],
    ['金運', 'Rezeki', ['Rezeki datang dari arah tak terduga.', 'Traktiran kecil kembali berlipat.', 'Hemat di awal, tersenyum di akhir bulan.']],
  ];
  const LUCKY_ITEMS = ['Kopi susu gula aren', 'Pulpen merah', 'Sepatu yang nyaman', 'Sticky note kuning', 'Payung lipat', 'Botol minum favorit'];
  const LUCKY_COLORS = ['Merah', 'Emas', 'Nila', 'Putih gading', 'Hijau daun'];

  function drawOmikuji(ctx, rng, caption) {
    paper(ctx, rng, '#fbf8f1');
    ctx.strokeStyle = '#c0242e';
    ctx.lineWidth = 10;
    ctx.strokeRect(44, 44, W - 88, H - 88);
    ctx.lineWidth = 3;
    ctx.strokeRect(66, 66, W - 132, H - 132);

    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#5a524a';
    ctx.font = `500 34px ${FONT_JP}`;
    ctx.fillText(`おみくじ　第${kanjiNumber(1 + Math.floor(rng() * 30))}番`, W / 2, 148);
    ctx.fillStyle = '#c0242e';
    ctx.fillRect(170, 180, W - 340, 2);
    hanko(ctx, W - 140, 140, 58);

    ctx.font = `800 170px ${FONT_JP}`;
    verticalText(ctx, '大吉', W / 2, 205, 170, 1.08);

    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#1f1b17';
    fitText(ctx, 'Daikichi · Keberuntungan besar', W / 2, 622, W - 240, 36, 700, FONT_ID, 'center');
    ctx.fillStyle = '#e3d9c6';
    ctx.fillRect(170, 656, W - 340, 2);

    let y = 692;
    for (const [kanji, label, lines] of FORTUNES) {
      ctx.fillStyle = '#c0242e';
      roundRect(ctx, 120, y, 84, 44, 8);
      ctx.fill();
      ctx.fillStyle = '#fff6ea';
      ctx.textAlign = 'center';
      ctx.font = `700 28px ${FONT_JP}`;
      ctx.fillText(kanji, 162, y + 32);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1f1b17';
      ctx.font = `700 26px ${FONT_ID}`;
      ctx.fillText(label, 222, y + 31);
      ctx.fillStyle = '#5a524a';
      ctx.font = `500 25px ${FONT_ID}`;
      const used = wrapText(ctx, pick(lines, rng), 120, y + 78, W - 240, 30);
      y += 104 + (used - 1) * 30;
    }

    ctx.fillStyle = '#1f1b17';
    ctx.font = `600 24px ${FONT_ID}`;
    ctx.textAlign = 'left';
    ctx.fillText(`Benda keberuntungan: ${pick(LUCKY_ITEMS, rng)}`, 120, y + 30);
    ctx.fillText(`Warna keberuntungan: ${pick(LUCKY_COLORS, rng)}`, 120, y + 64);

    ctx.fillStyle = '#8a7f70';
    fitText(ctx, caption, W / 2, H - 92, W - 240, 22, 600, FONT_ID, 'center');
  }

  /* 3 · Daruma (達磨) */
  function drawDaruma(ctx, rng, caption) {
    paper(ctx, rng);
    ctx.save();
    ctx.beginPath();
    ctx.rect(50, 50, W - 100, H - 100);
    ctx.clip();

    // latar kawung samar + cahaya emas
    ctx.strokeStyle = 'rgba(184, 137, 46, .22)';
    ctx.lineWidth = 2;
    for (let gy = 40; gy < H; gy += 76) {
      for (let gx = 40; gx < W; gx += 76) {
        for (let k = 0; k < 4; k++) {
          const ang = Math.PI / 4 + (k * Math.PI) / 2;
          ctx.beginPath();
          ctx.ellipse(gx + Math.cos(ang) * 17, gy + Math.sin(ang) * 17, 18, 10, ang, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    const glow = ctx.createRadialGradient(W / 2, 600, 40, W / 2, 600, 520);
    glow.addColorStop(0, 'rgba(226, 198, 126, .8)');
    glow.addColorStop(1, 'rgba(226, 198, 126, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    const cx = W / 2;
    const topY = 330;
    const bottomY = 1010;

    ctx.fillStyle = 'rgba(31, 27, 23, .18)';
    ctx.beginPath();
    ctx.ellipse(cx, bottomY + 8, 250, 32, 0, 0, Math.PI * 2);
    ctx.fill();

    // badan: bulat dan berat di bawah (tidak bisa jatuh, selalu bangkit lagi)
    const body = new Path2D();
    body.moveTo(cx, topY);
    body.bezierCurveTo(cx + 310, topY, cx + 350, bottomY, cx, bottomY);
    body.bezierCurveTo(cx - 350, bottomY, cx - 310, topY, cx, topY);
    const red = ctx.createRadialGradient(cx - 90, topY + 200, 40, cx, topY + 320, 430);
    red.addColorStop(0, '#e2453e');
    red.addColorStop(0.6, '#c0242e');
    red.addColorStop(1, '#8e1720');
    ctx.fillStyle = red;
    ctx.fill(body);

    // hiasan emas di sisi badan
    ctx.strokeStyle = '#e2c67e';
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      for (const [rad, w] of [[46, 7], [26, 5]]) {
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.arc(cx + s * 165, 820, rad, s > 0 ? Math.PI * 0.6 : Math.PI * 0.4, s > 0 ? Math.PI * 2.1 : -Math.PI * 1.1, s < 0);
        ctx.stroke();
      }
    }

    // wajah
    const faceY = topY + 230;
    ctx.fillStyle = '#fff6ea';
    ctx.beginPath();
    ctx.ellipse(cx, faceY, 165, 140, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b8892e';
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.strokeStyle = '#1f1b17';
    ctx.lineWidth = 14;
    for (const s of [-1, 1]) { // alis berbentuk bangau
      ctx.beginPath();
      ctx.moveTo(cx + s * 22, faceY - 72);
      ctx.quadraticCurveTo(cx + s * 80, faceY - 124, cx + s * 142, faceY - 74);
      ctx.stroke();
    }
    // mata: mata kiri Daruma (kanan dari sisi kita) diwarnai lebih dulu saat membuat harapan
    for (const s of [-1, 1]) {
      const ex = cx + s * 72;
      const ey = faceY - 8;
      ctx.fillStyle = '#ffffff';
      circle(ctx, ex, ey, 44);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.stroke();
      if (s > 0) {
        ctx.fillStyle = '#1f1b17';
        circle(ctx, ex, ey, 30);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#c0242e';
    ctx.beginPath();
    ctx.ellipse(cx, faceY + 30, 12, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f1b17';
    for (const s of [-1, 1]) { // kumis: sapuan kuas yang meruncing
      ctx.beginPath();
      ctx.moveTo(cx + s * 6, faceY + 50);
      ctx.quadraticCurveTo(cx + s * 64, faceY + 26, cx + s * 118, faceY + 74);
      ctx.quadraticCurveTo(cx + s * 62, faceY + 48, cx + s * 6, faceY + 64);
      ctx.closePath();
      ctx.fill();
    }
    ctx.lineWidth = 5; // mulut
    ctx.beginPath();
    ctx.moveTo(cx - 16, faceY + 84);
    ctx.quadraticCurveTo(cx, faceY + 94, cx + 16, faceY + 84);
    ctx.stroke();
    ctx.lineWidth = 6; // janggut
    for (let k = -3; k <= 3; k++) {
      ctx.beginPath();
      ctx.moveTo(cx + k * 17, faceY + 104 - Math.abs(k) * 4);
      ctx.lineTo(cx + k * 21, faceY + 126 - Math.abs(k) * 6);
      ctx.stroke();
    }

    // tulisan emas di perut
    const word = pick(['必勝', '開運', '福'], rng);
    ctx.font = `800 ${word.length === 1 ? 150 : 112}px ${FONT_JP}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f3dc9a';
    ctx.strokeStyle = '#7f5c1c';
    ctx.lineWidth = 3;
    ctx.fillText(word, cx, faceY + 292);
    ctx.strokeText(word, cx, faceY + 292);

    // judul vertikal + stempel
    ctx.fillStyle = '#1f1b17';
    ctx.font = `700 56px ${FONT_JP}`;
    verticalText(ctx, '達磨', 122, 104, 56);
    hanko(ctx, 122, 104 + 2 * 56 * 1.1 + 44, 62);

    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#5a524a';
    fitText(ctx, 'Mata kedua diwarnai saat harapan tercapai.', W / 2, H - 120, W - 200, 24, 500, FONT_ID, 'center');
    ctx.fillStyle = '#8a7f70';
    fitText(ctx, caption, W / 2, H - 84, W - 200, 22, 600, FONT_ID, 'center');
    ctx.restore();
    goldFrame(ctx);
  }

  window.SelamatGacha = { init, DEFAULT_LABEL, COLOR };
})();
