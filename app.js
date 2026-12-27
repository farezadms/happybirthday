(() => {
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }
  window.scrollTo(0, 0);
  'use strict';

  const DATA = window.BIRTHDAY_DATA || {};
  const CACHE_BUST = window.__CACHE_BUST || Date.now();
  const bustUrl = (u) => {
    if (!u || !u.trim()) return '';
    const clean = encodeURI(u.trim());
    if (/^(data:|blob:)/i.test(clean)) return clean;
    return clean + (clean.includes('?') ? '&v=' : '?v=') + CACHE_BUST;
  };

  // ==================== 1. KONFIGURASI 5 TEMA WARNA PASTEL ====================
  const THEMES = {
    rose: {
      bgRgb: [255, 245, 240], hex: '#fff5f0',
      envLight: '#f9c3d2', envMid: '#e66b8d', envDark: '#b84266', envOutline: '#7c2442',
      cardMid: '#fff0f5', sealDark: '#991b3b', sealBright: '#ff4d7d',
      sparkleRgb: [232, 116, 152],
      lineStops: ['#e66b8d', '#d98a5b', '#d99b52']
    },
    peach: {
      bgRgb: [255, 246, 238], hex: '#fff6ee',
      envLight: '#fcd5b5', envMid: '#e87a54', envDark: '#be5533', envOutline: '#7a2f18',
      cardMid: '#fff3ea', sealDark: '#9a3412', sealBright: '#f97316',
      sparkleRgb: [232, 122, 84],
      lineStops: ['#e87a54', '#e3a74f', '#d97b66']
    },
    lavender: {
      bgRgb: [247, 244, 255], hex: '#f7f4ff',
      envLight: '#d8c5fc', envMid: '#9b6ee6', envDark: '#7345be', envOutline: '#45247a',
      cardMid: '#f4effe', sealDark: '#5b21b6', sealBright: '#a855f7',
      sparkleRgb: [155, 110, 230],
      lineStops: ['#9b6ee6', '#c074c8', '#7b8cde']
    },
    sage: {
      bgRgb: [244, 249, 244], hex: '#f4f9f4',
      envLight: '#c4e3cb', envMid: '#5fa078', envDark: '#3d7955', envOutline: '#224c34',
      cardMid: '#eef7f0', sealDark: '#166534', sealBright: '#34a867',
      sparkleRgb: [95, 160, 120],
      lineStops: ['#5fa078', '#89b468', '#c99d58']
    },
    sky: {
      bgRgb: [242, 248, 255], hex: '#f2f8ff',
      envLight: '#c2defc', envMid: '#5899e2', envDark: '#3471b8', envOutline: '#1d4475',
      cardMid: '#edf5ff', sealDark: '#1e40af', sealBright: '#3b82f6',
      sparkleRgb: [88, 153, 226],
      lineStops: ['#5899e2', '#6ab8c8', '#8a8ae6']
    },
    burgundy: {
      bgRgb: [251, 243, 245], hex: '#fbf3f5',
      envLight: '#f9c3d2', envMid: '#e66b8d', envDark: '#b84266', envOutline: '#7c2442',
      cardMid: '#fff0f5', sealDark: '#991b3b', sealBright: '#ff4d7d',
      sparkleRgb: [158, 59, 86],
      lineStops: ['#9e3b56', '#7a263d', '#c9788e']
    }
  };

  const qParams = new URLSearchParams(location.search);
  const themeKey = THEMES[qParams.get('theme') || DATA.tema] ? (qParams.get('theme') || DATA.tema) : 'rose';
  const activeTheme = THEMES[themeKey];
  document.documentElement.dataset.theme = themeKey;
  document.documentElement.setAttribute('data-theme-ready', '1');
  window.BIRTHDAY_THEME = activeTheme;
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', activeTheme.hex);

  const recipientName = qParams.has('n')
    ? qParams.get('n').trim()
    : ((typeof DATA.nama === 'string' && DATA.nama.trim()) ? DATA.nama.trim() : 'Kamu');

  const audioEl = document.getElementById('bg-music');
  const envOverlay = document.getElementById('env-overlay');
  const envCanvas = document.getElementById('env-canvas');
  const envOpenBtn = document.getElementById('env-open-btn');
  const flowerBar = document.getElementById('flower-bar');
  const btnMusic = document.getElementById('btn-music');
  const iconMusicOn = document.getElementById('icon-music-on');
  const iconMusicOff = document.getElementById('icon-music-off');
  const btnPalette = document.getElementById('btn-palette');
  const paletteDot = document.getElementById('palette-dot');
  const btnReplay = document.getElementById('btn-replay');
  const scrollCue = document.getElementById('scroll-cue');
  const flowerSection = document.getElementById('flower-section');
  const pastelBridge = document.getElementById('pastel-bridge');
  const storyShell = document.getElementById('story-shell');
  const memStage = document.getElementById('mem-stage');
  const memList = document.getElementById('mem-list');
  const memSvg = document.getElementById('mem-snake-svg');

  // ==================== 2. ISI SEMUA TEKS DARI data.js (100% EDITABLE) ====================
  const setText = (id, val) => { const el = document.getElementById(id); if (el && val !== undefined && val !== '') el.textContent = val; };
  const amp = DATA.amplop || {};
  setText('env-title', amp.judul || 'Ada sesuatu kecil buat kamu');
  setText('env-sub', amp.subjudul || 'Coba deh ketuk amplopnya :)');
  setText('env-open-btn', amp.tombol || 'Buka yuk');

  const bng = DATA.bunga || {};
  setText('scroll-cue-text', bng.tombolScroll || 'Scroll pelan ke bawah ya');

  const gal = DATA.galeri || {};
  setText('mem-eyebrow', gal.eyebrow || 'CERITA KITA · MOMEN SERU');
  setText('mem-title', gal.judul || 'Jejak Kecil yang Berarti');
  setText('mem-subtitle', gal.subjudul || '');
  setText('swipe-cta-hint', gal.ajakanSwipe || 'Coba geser ke kiri, ada sesuatu :)');
  setText('btn-open-wishes-text', gal.tombolSwipe || 'Intip yuk');

  const doa = DATA.doa || {};
  setText('btn-back-memories', doa.tombolKembali || '← Balik ke kenangan');
  setText('hbl-banner', doa.bannerCelebrate || "🎉 Let's Celebrate! 🎉");
  setText('wishes-eyebrow', doa.eyebrow || 'BUAT KAMU HARI INI');
  setText('wishes-title', doa.judul || 'Doa & Harapan Kecil');
  setText('wishes-body', doa.isi || '');
  setText('wishes-sign', doa.pengirim || '');
  setText('collage-title', doa.judulGaleriFoto || 'Potongan Momen Favorit');
  setText('collage-sub', doa.subjudulGaleriFoto || 'Sentuh fotonya kalau mau lihat lebih dekat ya');

  const pen = DATA.penutup || {};
  setText('close-env-text', pen.teks || 'Makasih udah baca wkwkwk :)');
  setText('btn-close-env-text', pen.tombolTutup || 'Tutup Amplop');
  setText('btn-celebrate', pen.tombolKembangApi || '✦ Kembang api lagi');

  // ==================== 3. CUSTOM SILKY SMOOTH SCROLL ====================
  let scrollAnimId = 0;
  function smoothScrollTo(targetY, duration = 1100) {
    if (scrollAnimId) cancelAnimationFrame(scrollAnimId);
    const startY = window.scrollY || window.pageYOffset || 0;
    const dist = targetY - startY;
    if (Math.abs(dist) < 2) return;
    const t0 = performance.now();
    const easeInOutQuart = (t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);

    function step(now) {
      const p = Math.min(1, (now - t0) / duration);
      window.scrollTo(0, startY + dist * easeInOutQuart(p));
      if (p < 1) scrollAnimId = requestAnimationFrame(step);
      else scrollAnimId = 0;
    }
    scrollAnimId = requestAnimationFrame(step);
  }

  // Batalkan animasi scroll otomatis jika user mulai menyentuh/scroll manual
  window.addEventListener('wheel', () => { if (scrollAnimId) { cancelAnimationFrame(scrollAnimId); scrollAnimId = 0; } }, { passive: true });
  window.addEventListener('touchstart', () => { if (scrollAnimId) { cancelAnimationFrame(scrollAnimId); scrollAnimId = 0; } }, { passive: true });

  // ==================== 4. MUSIK LATAR (AUTO-LOOP + ICON TOGGLE) ====================
  if (audioEl) {
    audioEl.loop = true;
    audioEl.src = (DATA.musik && DATA.musik.trim()) ? DATA.musik.trim() : 'music/happybirthday.mp3';
  }

  let musicPlaying = false;
  let musicFadeTimer = null;

  function clearMusicFade() {
    if (musicFadeTimer) {
      clearInterval(musicFadeTimer);
      musicFadeTimer = null;
    }
  }

  function updateMusicIcon() {
    if (!btnMusic) return;
    btnMusic.classList.toggle('is-muted', !musicPlaying);
    if (iconMusicOn) iconMusicOn.style.display = musicPlaying ? 'block' : 'none';
    if (iconMusicOff) iconMusicOff.style.display = musicPlaying ? 'none' : 'block';
  }

  function startMusic() {
    if (!audioEl || !audioEl.src) return;
    clearMusicFade();
    audioEl.loop = true;
    audioEl.volume = 0.05;
    const p = audioEl.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        musicPlaying = true;
        updateMusicIcon();
        let v = 0.05;
        musicFadeTimer = setInterval(() => {
          v = Math.min(0.85, v + 0.06);
          audioEl.volume = v;
          if (v >= 0.85 || !musicPlaying) clearMusicFade();
        }, 85);
      }).catch(() => {
        musicPlaying = false;
        updateMusicIcon();
      });
    }
  }

  function fadeOutMusic(durationMs = 950) {
    if (!audioEl) return;
    clearMusicFade();
    if (audioEl.paused && !musicPlaying) return;
    const startVol = audioEl.volume || 0.85;
    const steps = 18;
    const stepTime = Math.max(25, Math.round(durationMs / steps));
    let step = 0;
    musicFadeTimer = setInterval(() => {
      step++;
      const nextVol = Math.max(0, startVol * (1 - step / steps));
      audioEl.volume = nextVol;
      if (step >= steps || nextVol <= 0.005) {
        clearMusicFade();
        audioEl.volume = 0;
        audioEl.pause();
        musicPlaying = false;
        updateMusicIcon();
      }
    }, stepTime);
  }

  btnMusic?.addEventListener('click', () => {
    if (!audioEl) return;
    if (musicPlaying) {
      audioEl.pause();
      musicPlaying = false;
      updateMusicIcon();
    } else {
      audioEl.loop = true;
      audioEl.volume = 0.85;
      audioEl.play().then(() => { musicPlaying = true; updateMusicIcon(); }).catch(() => {
        musicPlaying = false;
        updateMusicIcon();
      });
    }
  });

  // ==================== 5. BUKA & TUTUP AMPLOP ASCII 3D ====================
  let opened = false;
  let closing = false;

  const cakeOverlay = document.getElementById('cake-overlay');
  const cakeFrame = document.getElementById('cake-frame');
  let cakeActive = false;

  let cakePreloaded = false;
  function preloadCakeFrame() {
    if (!cakeFrame || cakePreloaded) return;
    cakePreloaded = true;
    cakeFrame.src = `cake.html?n=${encodeURIComponent(recipientName)}&v=${CACHE_BUST}`;
  }

  function showCakeStage() {
    if (!cakeOverlay || !cakeFrame) {
      startFlowerStage();
      return;
    }
    cakeActive = true;
    document.body.classList.add('is-cake-active');
    btnMusic?.classList.add('is-shown');
    if (!cakePreloaded || !cakeFrame.src || cakeFrame.src === 'about:blank') {
      cakePreloaded = true;
      cakeFrame.src = `cake.html?n=${encodeURIComponent(recipientName)}&v=${CACHE_BUST}`;
    }
    cakeOverlay.classList.remove('is-hidden');
  }

  function startFlowerStage() {
    cakeActive = false;
    window.scrollTo(0, 0);
    document.body.classList.remove('is-cake-active');
    cakeOverlay?.classList.add('is-hidden');
    document.body.classList.remove('is-locked');
    flowerBar?.classList.add('is-shown');
    btnMusic?.classList.add('is-shown');
    btnMusic?.classList.add('is-shown');
    window.AsciiBouquet?.start(0);
    window.BgFlowers?.start();
    setTimeout(() => {
      if (cakeFrame && !cakeActive) {
        cakeFrame.src = 'about:blank';
        cakePreloaded = false;
      }
    }, 900);
  }

  function openEnvelope() {
    if (opened || closing) return;
    opened = true;
    window.scrollTo(0, 0);
    startMusic();
    envOverlay?.classList.remove('is-closing');
    envOverlay?.classList.add('is-opening');
    window.AsciiEnvelope?.triggerOpen();

    // Preload cake.html SEKARANG (saat amplop masih terbuka) agar saat transisi kue langsung muncul tanpa loading!
    preloadCakeFrame();

    // Tampilkan panggung kue ASCII tepat saat amplop selesai memudar
    setTimeout(() => {
      showCakeStage();
    }, 1350);
  }

  window.addEventListener('envelope:done', () => {
    envOverlay?.classList.add('is-done');
    envOverlay?.classList.remove('is-opening');
  });

  window.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'cake:continue' && cakeActive) {
      startFlowerStage();
    }
  });


  function closeEnvelopeSequence() {
    if (closing) return;
    closing = true;
    fadeOutMusic(950);

    // 1. Lipat & kecilkan seluruh halaman menuju tengah dengan lembut
    document.body.classList.add('is-wrapping');

    // 2. Munculkan overlay amplop 3D & jalankan animasi surat masuk -> flap menutup -> segel menempel
    setTimeout(() => {
      if (envOverlay) {
        envOverlay.style.background = '';
        envOverlay.style.pointerEvents = '';
        envOverlay.classList.remove('is-done', 'is-opening');
        envOverlay.classList.add('is-closing');
      }
      window.AsciiEnvelope?.triggerClose();
    }, 320);

    // 3. Reset posisi halaman di balik amplop secara diam-diam
    setTimeout(() => {
      document.body.classList.remove('is-wishes-open');
      wishesDrawer?.classList.remove('is-open');
      wishesDrawer?.setAttribute('aria-hidden', 'true');
      stopDancer();
      window.AsciiBouquet?.pause();
      window.BgFlowers?.pause();
      window.LanternBg?.pause();
      stopPortraitLoop();
      scrollCue?.classList.remove('is-visible');
      flowerBar?.classList.remove('is-shown');
      btnMusic?.classList.remove('is-shown');
      document.body.classList.remove('is-pastel-zone', 'is-cake-active');
      window.scrollTo(0, 0);
      document.body.style.backgroundColor = '#000';
      document.documentElement.style.backgroundColor = '#000';
    }, 950);
  }

  window.addEventListener('pageshow', () => { if (!opened) window.scrollTo(0, 0); });

  window.addEventListener('envelope:closed', () => {
    closing = false;
    opened = false;
    document.body.classList.remove('is-wrapping');
    document.body.classList.add('is-locked');
    envOverlay?.classList.remove('is-closing');
  });

  envCanvas?.addEventListener('click', openEnvelope);
  envOpenBtn?.addEventListener('click', (e) => { e.stopPropagation(); openEnvelope(); });
  document.getElementById('btn-close-envelope')?.addEventListener('click', closeEnvelopeSequence);

  // Preview cepat dengan ?t=
  if (qParams.has('t')) {
    opened = true;
    window.AsciiEnvelope?.stop();
    envOverlay?.classList.add('is-done');
    document.body.classList.remove('is-locked');
    flowerBar?.classList.add('is-shown');
    btnMusic?.classList.add('is-shown');
  }

  // ==================== 6. KONTROL IKON HALAMAN BUNGA ====================
  const PALETTE_DOTS = ['#f39ab2', '#ffffff', 'conic-gradient(#e3233a, #f08a2a, #e9c63c, #d24aa9, #e3233a)', '#6eb8ff', '#b83b5e'];
  btnPalette?.addEventListener('click', () => {
    if (!window.AsciiBouquet) return;
    const idx = window.AsciiBouquet.nextPalette();
    window.BgFlowers?.setPalette(idx);
    if (paletteDot) paletteDot.style.background = PALETTE_DOTS[idx] || PALETTE_DOTS[0];
  });

  btnReplay?.addEventListener('click', () => {
    smoothScrollTo(0, 700);
    scrollCue?.classList.remove('is-visible');
    window.AsciiBouquet?.replay();
    window.BgFlowers?.replay();
  });

  window.addEventListener('bouquet:typed', () => {
    scrollCue?.classList.add('is-visible');
  });

  // scrollCue sengaja non-klik: hanya bisa lanjut dengan scroll

  // ==================== 7. LIGHTBOX SHARED (KENANGAN + 10 FOTO DOA) ====================
  const zoomables = [];
  let lbIdx = 0;

  const lbModal = document.getElementById('lb-modal');
  const lbImg = document.getElementById('lb-img');
  const lbTitle = document.getElementById('lb-title');
  const lbDesc = document.getElementById('lb-desc');

  function openLightbox(idx) {
    if (!zoomables.length || !lbModal) return;
    lbIdx = (idx + zoomables.length) % zoomables.length;
    const item = zoomables[lbIdx];
    lbImg.src = item.src;
    lbImg.alt = item.title;
    lbTitle.textContent = item.title;
    lbDesc.textContent = item.caption;
    lbModal.classList.add('is-open');
  }

  document.getElementById('lb-close')?.addEventListener('click', () => lbModal?.classList.remove('is-open'));
  document.getElementById('lb-prev')?.addEventListener('click', () => openLightbox(lbIdx - 1));
  document.getElementById('lb-next')?.addEventListener('click', () => openLightbox(lbIdx + 1));
  lbModal?.addEventListener('click', (e) => { if (e.target === lbModal) lbModal.classList.remove('is-open'); });

  // ==================== 8. RENDER TIMELINE KENANGAN ====================
  const memories = Array.isArray(DATA.kenangan) ? DATA.kenangan : [];

  function renderMemories() {
    if (!memList) return;
    memList.replaceChildren();
    memories.forEach((m, idx) => {
      const isLast = idx === memories.length - 1;
      const itemEl = document.createElement('div');
      itemEl.className = `mem-item${isLast ? ' is-last' : ''}`;

      const nodeCol = document.createElement('div');
      nodeCol.className = 'mem-node-col';
      const node = document.createElement('div');
      node.className = 'mem-node';
      node.textContent = String(idx + 1);
      nodeCol.appendChild(node);

      const card = document.createElement('article');
      card.className = 'mem-card';

      if (m.tanggal) {
        const dt = document.createElement('div');
        dt.className = 'mem-card-date';
        dt.textContent = m.tanggal;
        card.appendChild(dt);
      }

      if (m.foto && m.foto.trim()) {
        const safeSrc = bustUrl(m.foto);
        const media = document.createElement('div');
        media.className = 'mem-media';
        const bg = document.createElement('div');
        bg.className = 'mem-media-bg';
        bg.style.backgroundImage = `url("${safeSrc}")`;
        const img = document.createElement('img');
        img.src = safeSrc;
        img.alt = m.judul || m.tanggal || `Kenangan ${idx + 1}`;
        img.loading = 'lazy';
        img.addEventListener('load', () => buildTimelineSvg());
        img.addEventListener('error', () => {
          media.classList.add('is-broken');
          badge.textContent = 'Foto belum ada di folder foto/';
        });
        const badge = document.createElement('span');
        badge.className = 'mem-zoom-badge';
        badge.textContent = 'Lihat';

        const zIdx = zoomables.length;
        zoomables.push({ src: safeSrc, title: m.judul || m.tanggal || '', caption: m.narasi || '' });
        media.addEventListener('click', () => { if (!media.classList.contains('is-broken')) openLightbox(zIdx); });
        media.append(bg, img, badge);
        card.appendChild(media);
      }

      const body = document.createElement('div');
      body.className = 'mem-body';
      if (m.judul) {
        const h3 = document.createElement('h3');
        h3.className = 'mem-card-title';
        h3.textContent = m.judul;
        body.appendChild(h3);
      }
      if (m.narasi) {
        const p = document.createElement('p');
        p.className = 'mem-card-text';
        p.textContent = m.narasi;
        body.appendChild(p);
      }
      card.appendChild(body);

      itemEl.append(nodeCol, card);
      memList.appendChild(itemEl);
    });
  }

  // ==================== 9. RENDER POLAROID COLLAGE (MAKS 10 FOTO DI DOA) ====================
  const collageSection = document.getElementById('collage-section');
  const collageGrid = document.getElementById('collage-grid');
  const wishesPhotos = (Array.isArray(DATA.fotoDoa) ? DATA.fotoDoa : [])
    .filter((f) => f && typeof f.foto === 'string' && f.foto.trim())
    .slice(0, 10);

  function renderCollage() {
    if (!collageSection || !collageGrid) return;
    if (!wishesPhotos.length) {
      collageSection.hidden = true;
      return;
    }
    collageSection.hidden = false;
    collageGrid.replaceChildren();

    const tilts = [-2.6, 2.2, -1.8, 2.8, -2.4, 1.9, -2.1, 2.5, -1.7, 2.3];
    wishesPhotos.forEach((p, idx) => {
      const card = document.createElement('figure');
      card.className = 'polaroid-card';
      card.style.margin = '0';
      const t1 = tilts[idx % tilts.length];
      card.style.setProperty('--tilt', `${t1}deg`);
      card.style.setProperty('--tilt-alt', `${(-t1 * 0.65).toFixed(2)}deg`);
      card.style.setProperty('--sway-dur', `${(4.8 + (idx % 4) * 0.7).toFixed(1)}s`);
      card.style.setProperty('--sway-del', `${(idx * 0.25).toFixed(2)}s`);
      card.style.transitionDelay = `${idx * 85}ms`;

      const safeSrc = bustUrl(p.foto);
      const frame = document.createElement('div');
      frame.className = 'polaroid-frame';
      const bg = document.createElement('div');
      bg.className = 'polaroid-frame-bg';
      bg.style.backgroundImage = `url("${safeSrc}")`;
      const img = document.createElement('img');
      img.src = safeSrc;
      img.alt = p.caption || `Foto ${idx + 1}`;
      img.loading = 'lazy';
      img.addEventListener('error', () => {
        frame.classList.add('is-broken');
        img.style.display = 'none';
      });
      frame.append(bg, img);
      card.appendChild(frame);

      if (p.caption && p.caption.trim()) {
        const cap = document.createElement('figcaption');
        cap.className = 'polaroid-cap';
        cap.textContent = p.caption.trim();
        card.appendChild(cap);
      }

      const zIdx = zoomables.length;
      zoomables.push({ src: safeSrc, title: p.caption || `Momen #${idx + 1}`, caption: '' });
      card.addEventListener('click', () => openLightbox(zIdx));
      collageGrid.appendChild(card);
    });
  }

  function revealCollageCards() {
    if (!collageGrid) return;
    const cards = [...collageGrid.querySelectorAll('.polaroid-card')];
    cards.forEach((c) => c.classList.add('is-shown'));
  }

  // ==================== 10. ANIMASI DANCING ASCII (PORTED happy-birth-letter) ====================
  const hblDancer = document.getElementById('hbl-dancer');
  const hblConfetti = document.getElementById('hbl-confetti');
  const hblTypewriter = document.getElementById('hbl-typewriter');

  const HBL_FRAMES = [
    `  (\\(^_^)/)\n    \\   /\n     | |\n  🎵 Happy`,
    `  (/^_^)\\\n   /   \\\n    | |\n 🎶 Birthday`,
    `  (\\^-^/)\n    \\   /\n     | |\n 🥳 ${recipientName}!`,
    `   (•‿•)\n    \\o/\n     |\n💃 Celebrate!`,
    `  \\(^o^)/\n   (   )\n    | |\n 🎂 Cheers!`
  ];
  const HBL_COLORS = ['#67e8f9', '#fde047', '#f472b6', '#86efac', '#93c5fd', '#fda4af'];
  let dancerTimer = 0;
  let typeTimer = 0;
  let dancerStep = 0;

  function startDancer() {
    stopDancer();
    const renderStep = () => {
      if (!hblDancer) return;
      const frame = HBL_FRAMES[dancerStep % HBL_FRAMES.length];
      const color = HBL_COLORS[dancerStep % HBL_COLORS.length];
      hblDancer.textContent = frame;
      hblDancer.style.color = color;
      hblDancer.style.transform = dancerStep % 2 === 0 ? 'translateY(-3px) scale(1.03)' : 'translateY(2px) scale(0.99)';
      if (hblConfetti) hblConfetti.textContent = dancerStep % 2 === 0 ? '🎊 🎊 🎊' : '✨ 🎊 🎊 ✨';
      dancerStep++;
    };
    renderStep();
    dancerTimer = setInterval(renderStep, 480);

    // Typewriter greeting
    if (hblTypewriter) {
      const rawTw = (doa.pesanTypewriter && doa.pesanTypewriter.trim()) ? doa.pesanTypewriter.trim() : `Selamat ulang tahun, ${recipientName}! Semoga hari ini penuh tawa, cinta, dan kue 🎂🍰🎁`;
      const fullMsg = rawTw.replace(/\{nama\}/gi, recipientName);
      let i = 0;
      hblTypewriter.textContent = '';
      typeTimer = setInterval(() => {
        i++;
        hblTypewriter.textContent = fullMsg.slice(0, i);
        if (i >= fullMsg.length) { clearInterval(typeTimer); typeTimer = 0; }
      }, 42);
    }
  }

  function stopDancer() {
    if (dancerTimer) { clearInterval(dancerTimer); dancerTimer = 0; }
    if (typeTimer) { clearInterval(typeTimer); typeTimer = 0; }
  }

  // ==================== 11. GARIS SVG + SCROLL-DRIVEN COLOR MORPH + REVERSIBLE REVEAL ====================
  let svgPathLen = 1;
  let svgProgressEl = null;

  function buildTimelineSvg() {
    if (!memSvg || !memStage) return;
    const nodes = [...memStage.querySelectorAll('.mem-node')];
    if (nodes.length < 2) { memSvg.replaceChildren(); return; }

    const stRect = memStage.getBoundingClientRect();
    const w = Math.max(1, stRect.width);
    const h = Math.max(1, stRect.height);
    memSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const pts = nodes.map((n) => {
      const r = n.getBoundingClientRect();
      return { x: r.left - stRect.left + r.width / 2, y: r.top - stRect.top + r.height / 2 };
    });

    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const midY = (a.y + b.y) / 2;
      const wave = (i % 2 === 0 ? 1 : -1) * Math.min(26, w * 0.04);
      d += ` C ${(a.x + wave).toFixed(1)} ${midY.toFixed(1)}, ${(b.x - wave).toFixed(1)} ${midY.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
    }

    const ns = 'http://www.w3.org/2000/svg';
    memSvg.replaceChildren();

    const defs = document.createElementNS(ns, 'defs');
    const grad = document.createElementNS(ns, 'linearGradient');
    grad.setAttribute('id', 'mem-line-grad');
    grad.setAttribute('x1', '0%'); grad.setAttribute('y1', '0%');
    grad.setAttribute('x2', '0%'); grad.setAttribute('y2', '100%');
    const stops = activeTheme.lineStops;
    [['0%', stops[0]], ['50%', stops[1]], ['100%', stops[2]]].forEach(([off, col]) => {
      const st = document.createElementNS(ns, 'stop');
      st.setAttribute('offset', off); st.setAttribute('stop-color', col);
      grad.appendChild(st);
    });
    defs.appendChild(grad);
    memSvg.appendChild(defs);

    const track = document.createElementNS(ns, 'path');
    track.setAttribute('class', 'mem-snake-track');
    track.setAttribute('d', d);
    memSvg.appendChild(track);

    svgProgressEl = document.createElementNS(ns, 'path');
    svgProgressEl.setAttribute('class', 'mem-snake-progress');
    svgProgressEl.setAttribute('d', d);
    memSvg.appendChild(svgProgressEl);

    svgPathLen = Math.max(1, svgProgressEl.getTotalLength());
    svgProgressEl.style.strokeDasharray = `${svgPathLen} ${svgPathLen}`;
    updateScrollEffects();
  }

  function updateScrollEffects() {
    const vh = window.innerHeight || 800;

    // 1. Pause/Resume ASCII Flower canvas
    if (flowerSection && opened && !closing && !document.body.classList.contains('is-wishes-open')) {
      const fRect = flowerSection.getBoundingClientRect();
      if (fRect.bottom < 40) {
        window.AsciiBouquet?.pause();
        window.BgFlowers?.pause();
      } else {
        window.AsciiBouquet?.resume();
        window.BgFlowers?.resume();
      }
    }

    // 2. Seamless dynamic background color morph: Black (#000) -> Chosen Theme Pastel as user scrolls!
    if (pastelBridge) {
      const bRect = pastelBridge.getBoundingClientRect();
      const rawT = (vh - bRect.top) / (vh * 0.95 + bRect.height * 0.4);
      const t = Math.max(0, Math.min(1, rawT));
      const smoothT = t * t * (3 - 2 * t);
      const [tr, tg, tb] = activeTheme.bgRgb;
      const col = `rgb(${Math.round(tr * smoothT)},${Math.round(tg * smoothT)},${Math.round(tb * smoothT)})`;
      document.body.style.backgroundColor = col;
      document.documentElement.style.backgroundColor = col;
    }

    // 2b. Tandai zona pastel agar tombol musik global menyesuaikan warna secara halus
    if (storyShell) {
      const sRect = storyShell.getBoundingClientRect();
      document.body.classList.toggle('is-pastel-zone', sRect.top < vh * 0.45);
    }

    // 3. Reversible Scroll Reveal untuk Hero, Timeline Kenangan & Kotak Swipe
    const reveals = [...document.querySelectorAll('.scroll-reveal, .mem-item')];
    reveals.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top <= vh * 0.84) el.classList.add('is-revealed');
      else if (r.top > vh * 0.90) el.classList.remove('is-revealed');
    });

    // 4. Garis SVG mengikuti scroll
    if (svgProgressEl && memStage) {
      const stRect = memStage.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, (vh * 0.72 - stRect.top) / Math.max(1, stRect.height)));
      svgProgressEl.style.strokeDashoffset = `${svgPathLen * (1 - progress)}`;
    }
  }

  // ==================== 12. SWIPE KIRI <-> HALAMAN DOA & HARAPAN (SEAMLESS DRAWER) ====================
  const wishesDrawer = document.getElementById('wishes-drawer');

  const mainExp = document.getElementById('main-experience');

  function clearDrawerInlineStyles() {
    if (wishesDrawer) {
      wishesDrawer.classList.remove('is-dragging');
      wishesDrawer.style.transform = '';
      wishesDrawer.style.opacity = '';
    }
    document.body.classList.remove('is-dragging-drawer');
    if (mainExp) {
      mainExp.style.transform = '';
      mainExp.style.opacity = '';
      mainExp.style.filter = '';
    }
  }

  function triggerWishesCascade() {
    if (!wishesDrawer) return;
    const parts = [...wishesDrawer.querySelectorAll('.wishes-stagger')];
    parts.forEach((el) => el.classList.remove('is-in'));
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        parts.forEach((el) => el.classList.add('is-in'));
      });
    });
  }


  // ==================== 8B. LATAR LAMPION, POTRET ASCII & MODAL PERBESAR ====================
  const portraitCanvas = document.getElementById('portrait-canvas');
  const portraitModalCanvas = document.getElementById('portrait-modal-canvas');
  const portraitBlend = document.getElementById('portrait-blend');
  const portraitModalBlend = document.getElementById('portrait-modal-blend');
  const portraitModal = document.getElementById('portrait-modal');
  const letterModal = document.getElementById('letter-modal');

  const portraitLabelText = (doa.labelPortrait && doa.labelPortrait.trim()) ? doa.labelPortrait.trim() : 'Apa nih..?';
  setText('portrait-label', portraitLabelText);
  setText('portrait-modal-title', portraitLabelText);

  const defaultAsciiPct = Number.isFinite(Number(doa.portraitAscii)) ? Math.max(0, Math.min(100, Number(doa.portraitAscii))) : 82;
  const defaultRevealPct = 100 - defaultAsciiPct;
  if (portraitBlend) portraitBlend.value = String(defaultRevealPct);
  if (portraitModalBlend) portraitModalBlend.value = String(defaultRevealPct);

  function resolvePortraitPhotoSrc() {
    if (doa.fotoPortrait && doa.fotoPortrait.trim()) return bustUrl(doa.fotoPortrait);
    if (Array.isArray(DATA.fotoDoa) && DATA.fotoDoa.length) {
      const first = DATA.fotoDoa.find((x) => x && x.foto && x.foto.trim());
      if (first) return bustUrl(first.foto);
    }
    if (Array.isArray(DATA.kenangan) && DATA.kenangan.length) {
      const firstM = DATA.kenangan.find((x) => x && x.foto && x.foto.trim());
      if (firstM) return bustUrl(firstM.foto);
    }
    return '';
  }

  let inlinePortraitEngine = null;
  let modalPortraitEngine = null;
  let portraitRaf = 0;
  let portraitLast = 0;
  let portraitT = 0;
  let portraitLoadedSrc = '';

  function ensurePortraitEngines() {
    if (!window.PortraitAsciiEngine) return;
    const src = resolvePortraitPhotoSrc();
    const isMobPort = window.innerWidth < 768;
    if (portraitCanvas && !inlinePortraitEngine) {
      inlinePortraitEngine = new window.PortraitAsciiEngine(portraitCanvas, {
        cols: isMobPort ? 64 : 78, rows: isMobPort ? 54 : 66,
        cellW: isMobPort ? 6.4 : 6.2, cellH: isMobPort ? 8.8 : 8.6,
        asciiBlend: defaultAsciiPct / 100
      });
    }
    if (portraitModalCanvas && !modalPortraitEngine) {
      modalPortraitEngine = new window.PortraitAsciiEngine(portraitModalCanvas, {
        cols: isMobPort ? 78 : 96, rows: isMobPort ? 64 : 78,
        cellW: 6.5, cellH: 9.0,
        asciiBlend: defaultAsciiPct / 100
      });
    }
    if (src && src !== portraitLoadedSrc) {
      portraitLoadedSrc = src;
      inlinePortraitEngine?.loadImageSource(src);
      modalPortraitEngine?.loadImageSource(src);
    } else if (!src) {
      inlinePortraitEngine?.loadImageSource('');
      modalPortraitEngine?.loadImageSource('');
    }
  }

  function startPortraitLoop() {
    ensurePortraitEngines();
    inlinePortraitEngine?.resetReveal();
    if (portraitRaf) return;
    portraitLast = performance.now();
    const tick = (now) => {
      portraitRaf = requestAnimationFrame(tick);
      const pStep = window.innerWidth < 768 ? 42 : 33; // ~24fps mobile, ~30fps desktop
      if (now - portraitLast < pStep) return;
      const dt = Math.min((now - portraitLast) / 1000, 0.1);
      portraitLast = now;
      portraitT += dt;
      if (portraitModal?.classList.contains('is-open')) {
        modalPortraitEngine?.render(portraitT, dt);
      } else {
        inlinePortraitEngine?.render(portraitT, dt);
      }
    };
    portraitRaf = requestAnimationFrame(tick);
  }

  function stopPortraitLoop() {
    if (portraitRaf) {
      cancelAnimationFrame(portraitRaf);
      portraitRaf = 0;
    }
  }

  function syncBlend(revealPct) {
    const clamped = Math.max(0, Math.min(100, Number(revealPct) || 0));
    if (portraitBlend && portraitBlend.value !== String(clamped)) portraitBlend.value = String(clamped);
    if (portraitModalBlend && portraitModalBlend.value !== String(clamped)) portraitModalBlend.value = String(clamped);
    const asciiVal = (100 - clamped) / 100;
    inlinePortraitEngine?.setAsciiBlend(asciiVal);
    modalPortraitEngine?.setAsciiBlend(asciiVal);
  }

  portraitBlend?.addEventListener('input', (e) => syncBlend(e.target.value));
  portraitModalBlend?.addEventListener('input', (e) => syncBlend(e.target.value));
  document.getElementById('btn-replay-portrait')?.addEventListener('click', (e) => {
    e.stopPropagation();
    inlinePortraitEngine?.resetReveal();
  });
  document.getElementById('btn-replay-portrait-modal')?.addEventListener('click', () => {
    modalPortraitEngine?.resetReveal();
  });

  function openPortraitModal() {
    ensurePortraitEngines();
    modalPortraitEngine?.resetReveal();
    portraitModal?.classList.add('is-open');
    startPortraitLoop();
  }
  function closePortraitModal() {
    portraitModal?.classList.remove('is-open');
  }

  function openLetterModal() {
    setText('letter-modal-eyebrow', document.getElementById('wishes-eyebrow')?.textContent || 'BUAT KAMU HARI INI');
    setText('letter-modal-title', document.getElementById('wishes-title')?.textContent || 'Doa & Harapan Kecil');
    setText('letter-modal-body', document.getElementById('wishes-body')?.textContent || '');
    setText('letter-modal-sign', document.getElementById('wishes-sign')?.textContent || '');
    letterModal?.classList.add('is-open');
  }
  function closeLetterModal() {
    letterModal?.classList.remove('is-open');
  }

  document.getElementById('portrait-stage')?.addEventListener('click', openPortraitModal);
  document.getElementById('btn-zoom-portrait')?.addEventListener('click', (e) => { e.stopPropagation(); openPortraitModal(); });
  document.getElementById('portrait-modal-close')?.addEventListener('click', closePortraitModal);
  document.querySelector('[data-close="portrait"]')?.addEventListener('click', closePortraitModal);

  document.getElementById('wishes-card')?.addEventListener('click', openLetterModal);
  document.getElementById('btn-zoom-letter')?.addEventListener('click', (e) => { e.stopPropagation(); openLetterModal(); });
  document.getElementById('letter-modal-close')?.addEventListener('click', closeLetterModal);
  document.querySelector('[data-close="letter"]')?.addEventListener('click', closeLetterModal);


  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      window.AsciiBouquet?.pause();
      window.BgFlowers?.pause();
      window.LanternBg?.pause();
      stopPortraitLoop();
    } else if (opened && !closing && !cakeActive) {
      if (document.body.classList.contains('is-wishes-open')) {
        window.LanternBg?.start();
        startPortraitLoop();
      } else if (flowerSection && flowerSection.getBoundingClientRect().bottom >= 40) {
        window.AsciiBouquet?.resume();
        window.BgFlowers?.resume();
      }
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closePortraitModal();
      closeLetterModal();
    }
  });

  function openWishes() {
    if (!wishesDrawer) return;
    clearDrawerInlineStyles();
    wishesDrawer.scrollTop = 0;
    document.body.classList.add('is-wishes-open');
    wishesDrawer.classList.add('is-open');
    wishesDrawer.setAttribute('aria-hidden', 'false');
    window.AsciiBouquet?.pause();
    window.BgFlowers?.pause();
    window.LanternBg?.start();
    startPortraitLoop();
    triggerWishesCascade();
    startDancer();
    setTimeout(revealCollageCards, 420);
  }

  function closeWishes() {
    if (!wishesDrawer) return;
    clearDrawerInlineStyles();
    closePortraitModal();
    closeLetterModal();
    document.body.classList.remove('is-wishes-open');
    wishesDrawer.classList.remove('is-open');
    wishesDrawer.setAttribute('aria-hidden', 'true');
    window.LanternBg?.pause();
    stopPortraitLoop();
    stopDancer();
    if (flowerSection && opened && !closing) {
      const fRect = flowerSection.getBoundingClientRect();
      if (fRect.bottom >= 40) {
        window.AsciiBouquet?.resume();
        window.BgFlowers?.resume();
      }
    }
    setTimeout(() => {
      if (!document.body.classList.contains('is-wishes-open')) {
        wishesDrawer.querySelectorAll('.wishes-stagger').forEach((el) => el.classList.remove('is-in'));
        wishesDrawer.querySelectorAll('.polaroid-card').forEach((el) => el.classList.remove('is-shown'));
      }
    }, 650);
  }

  document.getElementById('btn-open-wishes')?.addEventListener('click', openWishes);
  document.getElementById('btn-back-memories')?.addEventListener('click', closeWishes);

  document.getElementById('btn-celebrate')?.addEventListener('click', () => {
    if (!envOverlay) return;
    envOverlay.style.background = 'transparent';
    envOverlay.classList.add('is-fx-only');
    envOverlay.classList.remove('is-done');
    envOverlay.style.pointerEvents = 'none';
    window.AsciiEnvelope?.launchCelebrationFx();
  });

  window.addEventListener('envelope:fxDone', () => {
    if (!envOverlay) return;
    envOverlay.classList.add('is-done');
    envOverlay.classList.remove('is-fx-only');
    envOverlay.style.background = '';
    envOverlay.style.pointerEvents = '';
  });

  let touchStartX = 0, touchStartY = 0, touchStartT = 0;
  let dragMode = null; // 'open' | 'close' | null
  let ignoreSwipe = false;

  const isSliderOrModalTarget = (target) => {
    if (!target || !target.closest) return false;
    return !!target.closest('input[type="range"], .portrait-controls, .portrait-slider-wrap, #portrait-blend, #portrait-modal-blend, #portrait-modal');
  };

  document.addEventListener('touchstart', (e) => {
    if (!e.touches.length || !opened || cakeActive || closing) return;
    if (isSliderOrModalTarget(e.target)) {
      ignoreSwipe = true;
      dragMode = null;
      return;
    }
    ignoreSwipe = false;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    touchStartT = performance.now();
    dragMode = null;
  }, { passive: true });

  document.addEventListener('touchmove', (e) => {
    if (ignoreSwipe || !e.touches.length || !opened || cakeActive || closing || !wishesDrawer) return;
    const dx = e.touches[0].clientX - touchStartX;
    const dy = e.touches[0].clientY - touchStartY;
    const isWishes = document.body.classList.contains('is-wishes-open');

    if (!dragMode) {
      if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        if (dx < 0 && !isWishes && storyShell && storyShell.getBoundingClientRect().top < window.innerHeight * 0.75) {
          dragMode = 'open';
          wishesDrawer.style.visibility = 'visible';
        } else if (dx > 0 && isWishes) {
          dragMode = 'close';
        } else {
          return;
        }
        wishesDrawer.classList.add('is-dragging');
        document.body.classList.add('is-dragging-drawer');
      } else {
        return;
      }
    }

    const vw = Math.max(1, window.innerWidth);
    if (dragMode === 'open') {
      const p = Math.max(0, Math.min(1, -dx / vw));
      wishesDrawer.style.transform = `translate3d(${((1 - p) * 100).toFixed(2)}%, 0, 0)`;
      wishesDrawer.style.opacity = String((0.4 + 0.6 * p).toFixed(3));
      if (mainExp) {
        mainExp.style.transform = `translate3d(${(-14 * p).toFixed(2)}%, 0, 0) scale(${(1 - 0.05 * p).toFixed(3)})`;
        mainExp.style.opacity = String((1 - 0.72 * p).toFixed(3));
      }
    } else if (dragMode === 'close') {
      const p = Math.max(0, Math.min(1, dx / vw));
      wishesDrawer.style.transform = `translate3d(${(p * 100).toFixed(2)}%, 0, 0)`;
      wishesDrawer.style.opacity = String((1 - 0.6 * p).toFixed(3));
      if (mainExp) {
        mainExp.style.transform = `translate3d(${(-14 * (1 - p)).toFixed(2)}%, 0, 0) scale(${(0.95 + 0.05 * p).toFixed(3)})`;
        mainExp.style.opacity = String((0.28 + 0.72 * p).toFixed(3));
      }
    }
  }, { passive: true });

  document.addEventListener('touchcancel', () => {
    ignoreSwipe = false;
    dragMode = null;
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    if (ignoreSwipe) {
      ignoreSwipe = false;
      dragMode = null;
      return;
    }
    if (!e.changedTouches.length || !opened || cakeActive || closing) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    const dt = Math.max(1, performance.now() - touchStartT);
    const vel = Math.abs(dx) / dt;
    const vw = Math.max(1, window.innerWidth);

    if (dragMode === 'open') {
      wishesDrawer.style.visibility = '';
      if (-dx > vw * 0.22 || (-dx > 45 && vel > 0.35)) openWishes();
      else clearDrawerInlineStyles();
      dragMode = null;
      return;
    }
    if (dragMode === 'close') {
      if (dx > vw * 0.22 || (dx > 45 && vel > 0.35)) closeWishes();
      else clearDrawerInlineStyles();
      dragMode = null;
      return;
    }

    // Fallback quick flick
    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      const isWishes = document.body.classList.contains('is-wishes-open');
      if (dx < 0 && !isWishes && storyShell && storyShell.getBoundingClientRect().top < window.innerHeight * 0.75) {
        openWishes();
      } else if (dx > 0 && isWishes) {
        closeWishes();
      }
    }
  }, { passive: true });

  renderMemories();
  renderCollage();
  window.addEventListener('scroll', updateScrollEffects, { passive: true });
  window.addEventListener('resize', buildTimelineSvg);
  window.addEventListener('load', () => { buildTimelineSvg(); updateScrollEffects(); });
  if ('ResizeObserver' in window && memList) {
    new ResizeObserver(() => buildTimelineSvg()).observe(memList);
  }
  setTimeout(buildTimelineSvg, 350);
})();
