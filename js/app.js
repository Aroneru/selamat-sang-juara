/* =====================================================================
   Selamat, Sang Juara! · logika halaman
   Isi teks diatur lewat dashboard /admin, atau di js/config.js sebagai
   cadangan. File ini tidak perlu diubah.
   ===================================================================== */
(async () => {
  'use strict';
  window.__selamatReady = true;

  // Ketukan segel selama isi dari dashboard dimuat dicatat, lalu dijalankan setelah siap.
  let earlyOpen = false;
  const gateEl = document.getElementById('gate');
  const noteEarlyOpen = () => {
    earlyOpen = true;
    const hint = gateEl.querySelector('.gate__hint');
    if (hint) hint.textContent = 'Sebentar, menyiapkan halaman…';
  };
  if (gateEl) gateEl.addEventListener('click', noteEarlyOpen);
  const remote = await loadRemoteConfig();
  if (gateEl) gateEl.removeEventListener('click', noteEarlyOpen);

  // Isi dari dashboard /admin (Vercel). Jika tidak ada atau gagal, pakai js/config.js.
  async function loadRemoteConfig() {
    if (!/^https?:$/.test(window.location.protocol)) return null;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 8000);
    try {
      const v = new URLSearchParams(window.location.search).get('v');
      const res = await fetch(`/api/config${v ? `?v=${encodeURIComponent(v)}` : ''}`, {
        signal: ctrl.signal,
        headers: { accept: 'application/json' },
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data && data.config && typeof data.config === 'object' ? data.config : null;
    } catch {
      return null;
    } finally {
      window.clearTimeout(timer);
    }
  }

  const root = document.documentElement;
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReduced = () => motionQuery.matches;
  const rand = (min, max) => min + Math.random() * (max - min);
  const str = (v) => (v == null ? '' : String(v).trim());

  /* ------------------------------------------------------------------
     1. Konfigurasi → teks halaman
     ------------------------------------------------------------------ */
  const DEFAULTS = {
    nama: 'Nama Rekan',
    poin: 0,
    gelar: 'Peraih Poin Terbanyak',
    periode: '',
    labelAtas: 'Apresiasi Tim',
    dari: 'Seluruh Tim',
    kota: '',
    tanggal: '',
    pesan: '',
    foto: '',
    harapan: [],
    gacha: [],
  };
  const cfg = { ...DEFAULTS, ...(window.SELAMAT || {}), ...(remote || {}) };
  const fmt = new Intl.NumberFormat('id-ID');
  const poin = parsePoin(cfg.poin);
  const poinText = fmt.format(poin);

  const values = {
    nama: str(cfg.nama) || DEFAULTS.nama,
    gelar: str(cfg.gelar),
    periode: str(cfg.periode),
    labelAtas: str(cfg.labelAtas),
    dari: str(cfg.dari),
    pesan: str(cfg.pesan),
    poinText,
    tempatTanggal: [str(cfg.kota), str(cfg.tanggal)].filter(Boolean).join(', '),
    reiwa: reiwaLabel(),
  };

  $$('[data-bind]').forEach((el) => {
    const key = el.dataset.bind;
    if (!(key in values)) return;
    el.textContent = values[key];
    el.hidden = !values[key];
  });

  document.title = `Selamat, ${values.nama}! · おめでとう`;
  if (values.nama.length > 18) $('#hero-name').classList.add('is-long');
  $('#sun').style.setProperty('--digits', String(poinText.length));

  const photo = $('#cert-photo');
  if (photo && str(cfg.foto)) {
    photo.alt = `Foto ${values.nama}`;
    photo.addEventListener('error', () => { photo.hidden = true; }, { once: true });
    photo.src = str(cfg.foto);
    photo.hidden = false;
  }

  function parsePoin(value) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      // "poin: 1.250" dibaca JavaScript sebagai 1.25 → anggap titik sebagai pemisah ribuan.
      if (!Number.isInteger(value)) {
        const fixed = Math.round(value * 1000);
        console.warn(`[Selamat] Tulis poin tanpa titik, mis. ${fixed}. Nilai ${value} dibaca sebagai ${fixed}.`);
        return Math.max(0, fixed);
      }
      return Math.max(0, value);
    }
    const digits = str(value).replace(/\D/g, '');
    return digits ? parseInt(digits, 10) : 0;
  }

  function reiwaLabel() {
    const match = `${str(cfg.tanggal)} ${str(cfg.periode)}`.match(/\b(20\d{2})\b/);
    const year = match ? Number(match[1]) : new Date().getFullYear();
    const n = year - 2018;
    if (n < 1 || n > 99) return '';
    return `令和${n === 1 ? '元' : kanjiNumber(n)}年`;
  }

  function kanjiNumber(n) {
    const digits = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return (tens ? (tens > 1 ? digits[tens] : '') + '十' : '') + digits[ones];
  }

  /* ------------------------------------------------------------------
     2. Papan ema (doa & harapan)
     ------------------------------------------------------------------ */
  const emaList = $('#ema-list');
  const emaTemplate = $('#ema-template');
  const TILTS = [-1.6, 1.3, -0.9, 1.8, -1.3, 0.8];
  const wishes = (Array.isArray(cfg.harapan) ? cfg.harapan : [])
    .filter((h) => h && (str(h.teks) || str(h.jp)));

  wishes.forEach((h, i) => {
    const li = emaTemplate.content.firstElementChild.cloneNode(true);
    li.style.setProperty('--tilt', `${TILTS[i % TILTS.length]}deg`);
    $('.ema__jp', li).textContent = str(h.jp);
    $('.ema__romaji', li).textContent = str(h.romaji);
    $('.ema__text', li).textContent = str(h.teks);
    $('.ema__from', li).textContent = str(h.dari) ? `— ${str(h.dari)}` : '';
    emaList.append(li);
  });
  if (!wishes.length) $('#harapan').hidden = true;

  const swing = (li) => {
    if (!li || prefersReduced() || li.classList.contains('is-swinging')) return;
    li.classList.add('is-swinging');
    $('.ema__body', li).addEventListener('animationend', () => li.classList.remove('is-swinging'), { once: true });
  };
  emaList.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'mouse') swing(e.target.closest('.ema'));
  });
  emaList.addEventListener('click', (e) => swing(e.target.closest('.ema')));

  /* ------------------------------------------------------------------
     3. Gambar SVG: ombak seigaiha & gunung titik
     ------------------------------------------------------------------ */
  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, val);
    return node;
  }

  // Seigaiha (青海波): sisik ombak bertumpuk, baris bawah menutupi baris atas.
  function buildSeigaiha(svg, {
    width = 2400, height = 190, r = 36, rings = 4,
    line = '#2e4a78', fill = '#fbf8f1', depth = '', strokeWidth = 1.6,
  } = {}) {
    if (!svg) return;
    const id = `sg-${Math.random().toString(36).slice(2, 8)}`;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMin slice');

    const defs = svgEl('defs');
    const scale = svgEl('g', { id: `${id}-s`, stroke: line, 'stroke-width': strokeWidth });
    scale.append(svgEl('circle', { r: r - strokeWidth / 2, fill }));
    for (let k = 1; k <= rings; k++) {
      scale.append(svgEl('circle', { r: (r * (1 - k / (rings + 1))).toFixed(2), fill: 'none' }));
    }
    defs.append(scale);

    const frag = document.createDocumentFragment();
    for (let row = 0; ; row++) {
      const cy = r + row * (r / 2);
      if (cy - r > height) break;
      const offset = row % 2 ? r : 0;
      for (let cx = offset - 2 * r; cx <= width + 2 * r; cx += 2 * r) {
        frag.append(svgEl('use', { href: `#${id}-s`, x: cx, y: cy }));
      }
    }
    svg.append(defs, frag);

    if (depth) { // sedikit lebih gelap ke bawah, memberi kesan laut yang dalam
      const grad = svgEl('linearGradient', { id: `${id}-d`, x1: 0, y1: 0, x2: 0, y2: 1 });
      grad.append(
        svgEl('stop', { offset: 0, 'stop-color': depth, 'stop-opacity': 0 }),
        svgEl('stop', { offset: 1, 'stop-color': depth, 'stop-opacity': 0.22 }),
      );
      defs.append(grad);
      svg.append(svgEl('rect', { x: 0, y: r * 0.6, width, height, fill: `url(#${id}-d)` }));
    }
  }

  // Gunung dari titik-titik: 塵も積もれば山となる — sedikit demi sedikit menjadi bukit.
  function buildMountain(svg) {
    if (!svg) return;
    const cx = 280;
    const baseY = 318;
    const peakY = 74;
    const gap = 12.5;
    const rowH = gap * 0.866;
    const rows = Math.floor((baseY - peakY) / rowH);
    const baseHalf = 262;
    const topHalf = 30;
    const duration = 1700;

    svg.append(svgEl('circle', {
      class: 'mountain__sun', cx, cy: peakY - 30, r: 70, fill: '#c0242e',
      style: `--sun-d:${duration + 250}ms`,
    }));

    const frag = document.createDocumentFragment();
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      const y = baseY - i * rowH;
      // lereng cekung ala Fuji: curam di atas, landai di kaki gunung
      const half = topHalf + (baseHalf - topHalf) * Math.pow(1 - t, 1.35);
      const shift = i % 2 ? gap / 2 : 0;
      for (let k = -40; k <= 40; k++) {
        const x = cx + k * gap + shift;
        if (Math.abs(x - cx) > half) continue;
        const snow = t > 0.76 + Math.sin(x * 0.07) * 0.07; // salju dengan tepi bergerigi
        const attrs = {
          class: 'mountain__dot',
          cx: x.toFixed(1),
          cy: y.toFixed(1),
          r: 4.1,
          fill: snow ? '#e4ebf5' : indigoAt(t),
          style: `--d:${Math.round(t * duration + Math.random() * 260)}ms`,
        };
        if (snow) Object.assign(attrs, { stroke: '#8ea6c8', 'stroke-width': 1 });
        frag.append(svgEl('circle', attrs));
      }
    }
    svg.append(frag, svgEl('line', {
      x1: 10, x2: 550, y1: baseY + 13, y2: baseY + 13, stroke: '#b8892e', 'stroke-width': 1.2,
    }));
  }

  function indigoAt(t) { // nila tua di kaki gunung → nila muda di atas
    const from = [30, 52, 86];
    const to = [92, 124, 172];
    const k = Math.min(1, t / 0.8);
    return `rgb(${from.map((v, i) => Math.round(v + (to[i] - v) * k)).join(',')})`;
  }

  buildSeigaiha($('#sea'), { height: 190, r: 36, depth: '#1e3456' });
  buildSeigaiha($('#sea-footer'), { height: 76, r: 30, rings: 3, line: '#c0242e', fill: '#f5efe3', strokeWidth: 1.4 });
  buildMountain($('#mountain'));

  /* ------------------------------------------------------------------
     4. Efek kanvas: kelopak sakura & melati, konfeti kertas (kamifubuki)
     ------------------------------------------------------------------ */
  const fx = createFx($('#fx'));

  // Gacha keberuntungan (js/gacha.js). Bagian ini tersembunyi jika daftar kapsul kosong.
  if (window.SelamatGacha) {
    window.SelamatGacha.init({ items: cfg.gacha, nama: values.nama, fx, reduced: prefersReduced });
  }

  function createFx(canvas) {
    const noop = () => {};
    if (!canvas || !canvas.getContext) return { setPetals: noop, burst: noop, celebrate: noop };

    const ctx = canvas.getContext('2d');
    const PAPER = [
      ['#c0242e', '#8e1820'], // merah
      ['#d9ae4a', '#a57f2a'], // emas
      ['#fffdf8', '#ddd2c0'], // putih
      ['#2e4c7d', '#1d3254'], // nila
      ['#f4b9c6', '#d98ea1'], // sakura
    ];
    const sprites = makeSprites();
    const petals = [];
    let bits = [];
    let petalsOn = false;
    let W = 0;
    let H = 0;
    let raf = 0;
    let last = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    let resizeQueued = false;
    window.addEventListener('resize', () => {
      if (resizeQueued) return;
      resizeQueued = true;
      requestAnimationFrame(() => { resizeQueued = false; resize(); });
    });

    function makeSprites() {
      const make = (size, draw) => {
        const c = document.createElement('canvas');
        c.width = c.height = size * 2;
        const g = c.getContext('2d');
        g.scale(2, 2);
        g.translate(size / 2, size / 2);
        draw(g);
        return c;
      };
      const sakura = make(26, (g) => {
        const grad = g.createLinearGradient(0, -10, 0, 10);
        grad.addColorStop(0, '#fbd7df');
        grad.addColorStop(1, '#ec9db1');
        g.fillStyle = grad;
        g.fill(new Path2D('M0 10C-6.5 7-9-1.5-5-8.5c1.8-1.1 3.6-.5 5 1.9 1.4-2.4 3.2-3 5-1.9C9-1.5 6.5 7 0 10Z'));
        g.strokeStyle = 'rgba(205,110,140,.45)';
        g.lineWidth = 0.7;
        g.beginPath();
        g.moveTo(0, 8);
        g.lineTo(0, -3);
        g.stroke();
      });
      const melati = make(28, (g) => {
        for (let i = 0; i < 5; i++) {
          g.save();
          g.rotate((i * Math.PI * 2) / 5);
          g.beginPath();
          g.ellipse(0, -6.3, 3.4, 6.4, 0, 0, Math.PI * 2);
          g.fillStyle = '#fffdf8';
          g.fill();
          g.strokeStyle = 'rgba(150,128,96,.5)';
          g.lineWidth = 0.6;
          g.stroke();
          g.restore();
        }
        g.beginPath();
        g.arc(0, 0, 2.2, 0, Math.PI * 2);
        g.fillStyle = '#e8c565';
        g.fill();
      });
      return { sakura, melati };
    }

    function newPetal(scatter) {
      const melati = Math.random() < 0.3;
      return {
        img: melati ? sprites.melati : sprites.sakura,
        size: melati ? rand(15, 21) : rand(12, 19),
        x: rand(-20, W + 20),
        y: scatter ? rand(-H * 0.2, H) : rand(-60, -20),
        vx: rand(-6, 16),
        vy: rand(30, 64),
        sway: rand(14, 34),
        swayF: rand(0.6, 1.4),
        flipF: rand(1.1, 2.4),
        phase: rand(0, Math.PI * 2),
        rot: rand(0, Math.PI * 2),
        vr: rand(-1.2, 1.2),
        alpha: rand(0.75, 0.95),
        t: 0,
      };
    }

    function drawPetals(dt) {
      for (const p of petals) {
        p.t += dt;
        p.x += (p.vx + Math.sin(p.t * p.swayF + p.phase) * p.sway) * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (p.y > H + 30 || p.x < -60 || p.x > W + 60) Object.assign(p, newPetal(false));
        const flip = 0.35 + 0.65 * Math.abs(Math.cos(p.t * p.flipF + p.phase));
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, flip);
        ctx.drawImage(p.img, -p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      }
    }

    function drawBits(dt) {
      const G = 1000;
      bits = bits.filter((b) => {
        b.t += dt;
        if (!b.still) {
          const drag = b.vy < 0 ? 1.6 : 6; // naik cepat, turun pelan seperti kertas
          b.vy += (G - drag * b.vy) * dt;
          b.vx -= 1.6 * b.vx * dt;
          b.x += (b.vx + (b.vy > 0 ? Math.sin(b.t * 3 + b.tilt) * b.sway : 0)) * dt;
          b.y += b.vy * dt;
          b.rot += b.vr * dt;
          b.tilt += b.vt * dt;
        }
        const alpha = b.still ? 1 - b.t / b.ttl : Math.min(1, (b.ttl - b.t) / 0.8);
        if (alpha <= 0 || b.y > H + 40) return false;
        const c = Math.cos(b.tilt);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        ctx.scale(1, c);
        ctx.fillStyle = c > 0 ? b.front : b.back;
        ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        ctx.restore();
        return true;
      });
    }

    function frame(now) {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      ctx.clearRect(0, 0, W, H);
      if (petalsOn) drawPetals(dt);
      if (bits.length) drawBits(dt);
      raf = petalsOn || bits.length ? requestAnimationFrame(frame) : 0;
    }

    function run() {
      if (raf || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else {
        run();
      }
    });

    function setPetals(on) {
      petalsOn = on;
      if (on) {
        const target = Math.round(Math.min(22, Math.max(9, (W * H) / 70000)));
        while (petals.length < target) petals.push(newPetal(true));
        run();
      } else {
        petals.length = 0;
        if (!bits.length) ctx.clearRect(0, 0, W, H);
      }
    }

    function burst({ x = W / 2, y = H / 2, count = 80, angle = -Math.PI / 2, spread = 1, speed = [700, 1300] } = {}) {
      const still = prefersReduced(); // tanpa gerakan: konfeti diam lalu memudar
      for (let i = 0; i < count; i++) {
        const a = angle + rand(-spread / 2, spread / 2);
        const v = rand(speed[0], speed[1]);
        const [front, back] = PAPER[(Math.random() * PAPER.length) | 0];
        bits.push({
          x: still ? rand(0, W) : x,
          y: still ? rand(0, H * 0.75) : y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          w: rand(6, 10),
          h: rand(9, 15),
          rot: rand(0, Math.PI * 2),
          vr: rand(-7, 7),
          tilt: rand(0, Math.PI * 2),
          vt: rand(5, 11),
          sway: rand(20, 60),
          front,
          back,
          t: 0,
          ttl: still ? 1.8 : rand(4.5, 6.5),
          still,
        });
      }
      if (bits.length > 600) bits = bits.slice(-600);
      run();
    }

    function celebrate() {
      if (prefersReduced()) {
        burst({ count: W < 600 ? 50 : 90 });
        return;
      }
      const n = W < 600 ? 70 : 120;
      const k = Math.min(1.2, Math.max(0.75, H / 900));
      const speed = [1500 * k, 2400 * k];
      burst({ x: -10, y: H + 10, count: n, angle: -Math.PI * 0.37, spread: 0.6, speed });
      burst({ x: W + 10, y: H + 10, count: n, angle: -Math.PI * 0.63, spread: 0.6, speed });
    }

    return { setPetals, burst, celebrate };
  }

  /* ------------------------------------------------------------------
     5. Intro, penghitung poin, gerak
     ------------------------------------------------------------------ */
  const gate = $('#gate');
  const page = $('#page');
  const heroName = $('#hero-name');
  const sunValue = $('#sun-value');
  const motionToggle = $('#motion-toggle');
  const motionLabel = $('.motion-toggle__label', motionToggle);
  let motionPaused = prefersReduced();
  let shown = false;
  let opened = false;

  function applyMotion() {
    root.classList.toggle('motion-paused', motionPaused);
    motionLabel.textContent = motionPaused ? 'Putar animasi' : 'Jeda animasi';
    fx.setPetals(shown && !motionPaused);
  }

  motionToggle.addEventListener('click', () => {
    motionPaused = !motionPaused;
    applyMotion();
  });
  motionQuery.addEventListener('change', () => {
    motionPaused = prefersReduced();
    applyMotion();
  });

  function runCounter() {
    if (prefersReduced() || poin === 0) {
      sunValue.textContent = poinText;
      return;
    }
    const duration = 2400;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      sunValue.textContent = fmt.format(Math.round(poin * eased));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function observeReveals() {
    const targets = $$('[data-observe]');
    if (!('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('in-view'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      let batch = 0;
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.style.setProperty('--col', String(batch++));
        entry.target.classList.add('in-view');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -12% 0px' });
    targets.forEach((el) => io.observe(el));
  }

  function startShow(delay) {
    shown = true;
    motionToggle.hidden = false;
    applyMotion();
    observeReveals();
    window.setTimeout(() => {
      runCounter();
      fx.celebrate();
    }, delay);
  }

  function openGate() {
    if (opened) return;
    opened = true;
    const reduced = prefersReduced();
    gate.classList.add('is-opening');
    root.classList.remove('gate-active');
    page.inert = false;
    root.classList.add('is-open');
    startShow(reduced ? 50 : 450);
    window.setTimeout(() => {
      gate.hidden = true;
      heroName.focus({ preventScroll: true });
    }, reduced ? 550 : 1450);
  }

  if (gate && root.classList.contains('gate-active')) {
    page.inert = true;
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    gate.addEventListener('click', openGate);
    if (earlyOpen) openGate();
  } else {
    // Cadangan: jika intro tidak aktif, langsung tampilkan halaman.
    if (gate) gate.hidden = true;
    root.classList.add('js');
    requestAnimationFrame(() => {
      root.classList.add('is-open');
      startShow(300);
    });
  }

  /* ------------------------------------------------------------------
     6. Tombol: rayakan, bagikan, ketuk matahari
     ------------------------------------------------------------------ */
  $('#celebrate').addEventListener('click', () => fx.celebrate());

  $('#sun').addEventListener('click', (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    fx.burst({
      x: box.left + box.width / 2,
      y: box.top + box.height * 0.3,
      count: 60,
      spread: 1.9,
      speed: [500, 950],
    });
  });

  const shareStatus = $('#share-status');
  let statusTimer = 0;
  let lastMessage = '';
  function announce(message) {
    // VoiceOver melewatkan pesan yang sama persis; tambahkan spasi tak terlihat.
    if (message === lastMessage) message += ' ';
    lastMessage = message;
    clearTimeout(statusTimer);
    shareStatus.textContent = '';
    requestAnimationFrame(() => {
      shareStatus.textContent = message;
      shareStatus.classList.add('is-visible');
    });
    statusTimer = window.setTimeout(() => {
      shareStatus.classList.remove('is-visible');
      statusTimer = window.setTimeout(() => { shareStatus.textContent = ''; }, 300);
    }, 3200);
  }

  $('#share').addEventListener('click', async () => {
    const url = window.location.href.split('#')[0];
    const data = {
      title: document.title,
      text: `Selamat untuk ${values.nama}, ${values.gelar || 'sang juara'}! おめでとう!`,
      url,
    };
    if (navigator.share) {
      try {
        await navigator.share(data);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      announce('Tautan disalin. Tinggal tempel di chat!');
    } catch {
      announce('Gagal menyalin. Salin alamat dari bilah browser, ya.');
    }
  });
})();
