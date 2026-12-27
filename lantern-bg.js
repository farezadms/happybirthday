// Atmospheric ASCII Night Sky with Floating Red Lanterns & Lakeside Reflections (no rose)
(() => {
  const canvas = document.getElementById('lantern-bg-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: false });

  const RAMP = " .'`^\",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";
  const CH_AUTO = 0, CH_DOT = 1, CH_STAR = 2, CH_PLUS = 3, CH_EQ = 4, CH_TILDE = 5, CH_DASH = 6,
        CH_AT = 7, CH_LPAR = 8, CH_RPAR = 9, CH_PIPE = 10, CH_O = 11, CH_COLON = 12, CH_HEART = 13;
  const SPECIAL = ['', '.', '*', '+', '=', '~', '-', '@', '(', ')', '|', 'o', ':', '♥'];

  let cols = 96, rows = 54, horizon = 38;
  let cellW = 10, cellH = 16, charAspect = 1.6, dpr = 1;
  let W = 0, H = 0;
  let bufR, bufG, bufB, bufChar;
  let stars = [], lanterns = [], embers = [], hillMap, villageLights = [];

  function initGrid() {
    W = window.innerWidth;
    H = window.innerHeight;
    const isMobile = W < 768;
    dpr = isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    cols = isMobile ? 48 : 96;
    rows = isMobile ? 46 : 52;
    horizon = Math.floor(rows * 0.72);
    cellW = W / cols;
    cellH = H / rows;
    charAspect = cellH / Math.max(1, cellW);

    const n = cols * rows;
    bufR = new Float32Array(n);
    bufG = new Float32Array(n);
    bufB = new Float32Array(n);
    bufChar = new Uint8Array(n);

    let seed = 20260521;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    stars = [];
    for (let i = 0; i < 65; i++) {
      stars.push({
        c: Math.floor(rand() * cols),
        r: Math.floor(rand() * Math.max(2, horizon - 3)),
        phase: rand() * Math.PI * 2,
        speed: 1.0 + rand() * 2.4,
        bright: 0.38 + rand() * 0.62
      });
    }

    lanterns = [];
    const lCount = isMobile ? 10 : 14;
    for (let i = 0; i < lCount; i++) {
      lanterns.push({
        x: 4 + rand() * (cols - 8),
        y: rand() * (horizon + 2),
        speed: 0.32 + rand() * 0.55,
        swayAmp: 0.9 + rand() * 1.9,
        swayFreq: 0.35 + rand() * 0.55,
        phase: rand() * Math.PI * 2,
        size: rand() > 0.45 ? 2 : 1
      });
    }

    embers = [];
    for (let i = 0; i < 20; i++) {
      embers.push({
        x: rand() * cols,
        y: rand() * rows,
        vx: -0.9 + rand() * 1.8,
        vy: -0.6 - rand() * 1.1,
        phase: rand() * Math.PI * 2,
        kind: rand() > 0.72 ? CH_HEART : CH_STAR
      });
    }

    hillMap = new Float32Array(cols * horizon);
    for (let c = 0; c < cols; c++) {
      const u = c / cols;
      const mtnH =
        2.0 +
        3.6 * Math.exp(-Math.pow((u - 0.18) / 0.16, 2)) +
        3.2 * Math.exp(-Math.pow((u - 0.84) / 0.18, 2)) +
        1.1 * Math.sin(u * 13.0);
      const startR = Math.max(0, horizon - Math.floor(mtnH));
      for (let r = startR; r < horizon; r++) {
        hillMap[r * cols + c] = r === startR ? 0.9 : 0.45;
      }
    }

    villageLights = [];
    for (let i = 0; i < 16; i++) {
      const c = Math.floor(rand() * cols);
      villageLights.push({
        c,
        r: Math.max(0, horizon - 1 - (rand() > 0.6 ? 1 : 0)),
        phase: rand() * Math.PI * 2
      });
    }
  }

  function addGlow(cx, cy, rad, gr, gg, gb, strength, falloff) {
    const rMin = Math.max(0, Math.floor(cy - rad));
    const rMax = Math.min(horizon - 1, Math.ceil(cy + rad));
    const rx = rad * charAspect;
    const cMin = Math.max(0, Math.floor(cx - rx));
    const cMax = Math.min(cols - 1, Math.ceil(cx + rx));
    for (let r = rMin; r <= rMax; r++) {
      const dy = (r - cy) / rad;
      const off = r * cols;
      for (let c = cMin; c <= cMax; c++) {
        const dx = (c - cx) / rx;
        const d2 = dx * dx + dy * dy;
        if (d2 >= 1) continue;
        const w = Math.exp(-d2 * falloff) * strength;
        const idx = off + c;
        bufR[idx] += gr * w;
        bufG[idx] += gg * w;
        bufB[idx] += gb * w;
      }
    }
  }

  function render(t) {
    bufR.fill(0);
    bufG.fill(0);
    bufB.fill(0);
    bufChar.fill(CH_AUTO);

    // 1. Stars
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const idx = s.r * cols + s.c;
      if (hillMap[idx] > 0) continue;
      const tw = 0.42 + 0.58 * Math.sin(t * s.speed + s.phase);
      const br = s.bright * tw * 0.85;
      bufR[idx] = br * 1.0;
      bufG[idx] = br * 0.88;
      bufB[idx] = br * 0.72;
      bufChar[idx] = br > 0.65 ? CH_STAR : br > 0.38 ? CH_PLUS : CH_DOT;
    }

    // 2. Glowing Full Moon (top-right)
    const moonC = cols * 0.84;
    const moonR = rows * 0.13;
    const moonRadY = rows * 0.068;
    addGlow(moonC, moonR, moonRadY * 2.2, 0.50, 0.40, 0.24, 0.48, 3.8);
    for (let r = 0; r < horizon; r++) {
      const dy = (r - moonR) / moonRadY;
      if (Math.abs(dy) > 1.05) continue;
      for (let c = 0; c < cols; c++) {
        const dx = (c - moonC) / (moonRadY * charAspect);
        const d2 = dx * dx + dy * dy;
        if (d2 <= 1.0) {
          const idx = r * cols + c;
          const rim = Math.sqrt(Math.max(0, 1 - d2));
          const crater = 0.88 + 0.12 * Math.sin(dx * 5 + dy * 3) * Math.cos(dx * 3 - dy * 5);
          const lum = (0.60 + 0.38 * Math.pow(rim, 0.5)) * crater;
          bufR[idx] = 1.0 * lum;
          bufG[idx] = 0.93 * lum;
          bufB[idx] = 0.74 * lum;
          bufChar[idx] = CH_AUTO;
        }
      }
    }

    // 3. Floating Red Lanterns
    for (let i = 0; i < lanterns.length; i++) {
      const L = lanterns[i];
      const spanH = horizon + 2;
      const ly = (((L.y - t * L.speed) % spanH) + spanH) % spanH - 1;
      const lx = L.x + Math.sin(t * L.swayFreq + L.phase) * L.swayAmp;
      if (ly < 0 || ly >= horizon - 0.5) continue;
      const fl = 0.85 + 0.15 * Math.sin(t * 5.6 + L.phase);
      const r0 = Math.round(ly), c0 = Math.round(lx);

      if (L.size === 2) {
        addGlow(lx, ly, 2.5, 0.98, 0.24, 0.16, 0.42 * fl, 3.8);
        for (let dc = -1; dc <= 1; dc++) {
          const cc = c0 + dc;
          if (cc >= 0 && cc < cols && r0 >= 0 && r0 < horizon) {
            const idx = r0 * cols + cc;
            const core = dc === 0;
            bufR[idx] = (core ? 1.0 : 0.94) * fl;
            bufG[idx] = (core ? 0.66 : 0.22) * fl;
            bufB[idx] = (core ? 0.24 : 0.14) * fl;
            bufChar[idx] = core ? CH_AT : (dc < 0 ? CH_LPAR : CH_RPAR);
          }
        }
        if (r0 + 1 < horizon && c0 >= 0 && c0 < cols) {
          const idx = (r0 + 1) * cols + c0;
          bufR[idx] = 0.98 * fl;
          bufG[idx] = 0.74 * fl;
          bufB[idx] = 0.26 * fl;
          bufChar[idx] = CH_PIPE;
        }
      } else if (r0 >= 0 && r0 < horizon && c0 >= 0 && c0 < cols) {
        addGlow(lx, ly, 1.6, 0.94, 0.26, 0.18, 0.28 * fl, 4.2);
        const idx = r0 * cols + c0;
        bufR[idx] = 0.98 * fl;
        bufG[idx] = 0.36 * fl;
        bufB[idx] = 0.20 * fl;
        bufChar[idx] = CH_O;
      }
    }

    // 4. Mountain Silhouette & Village Lights
    for (let r = 0; r < horizon; r++) {
      const off = r * cols;
      for (let c = 0; c < cols; c++) {
        const hv = hillMap[off + c];
        if (hv > 0) {
          const idx = off + c;
          const ridge = hv > 0.7;
          bufR[idx] = ridge ? 0.24 : 0.12;
          bufG[idx] = ridge ? 0.13 : 0.07;
          bufB[idx] = ridge ? 0.22 : 0.14;
          bufChar[idx] = ridge ? CH_COLON : CH_DOT;
        }
      }
    }
    for (let i = 0; i < villageLights.length; i++) {
      const v = villageLights[i];
      const tw = 0.65 + 0.35 * Math.sin(t * 2.4 + v.phase);
      const idx = v.r * cols + v.c;
      bufR[idx] = 1.0 * tw;
      bufG[idx] = 0.70 * tw;
      bufB[idx] = 0.28 * tw;
      bufChar[idx] = CH_PLUS;
    }

    // 5. Lakeside Water Ripples & Moonlight/Lantern Reflections
    const centerCol = cols * 0.5;
    for (let r = horizon; r < rows; r++) {
      const q = (r - horizon + 0.4) / Math.max(1, rows - horizon);
      const wz = 1.0 / (q + 0.08);
      const off = r * cols;
      for (let c = 0; c < cols; c++) {
        const idx = off + c;
        const wx = (c - centerCol) * 0.14;
        const w1 = Math.sin(wx * 1.4 + wz * 2.1 - t * 2.0);
        const w2 = Math.sin(wx * 2.5 - wz * 2.8 - t * 1.3);
        const wave = 0.5 + 0.5 * (0.62 * w1 + 0.38 * w2);

        let cr = 0.025 + 0.030 * Math.pow(wave, 1.8) * (0.35 + 0.65 * q);
        let cg = 0.014 + 0.020 * Math.pow(wave, 1.8) * (0.35 + 0.65 * q);
        let cb = 0.036 + 0.048 * Math.pow(wave, 1.8) * (0.35 + 0.65 * q);

        // Moonlight reflection
        const dMoon = Math.abs(c - moonC + Math.sin(wz * 1.8 - t * 2.3) * (1.2 + q * 2.2)) / (2.5 + q * 7.2);
        if (dMoon < 1.8) {
          const mr = Math.exp(-dMoon * dMoon * 2.2) * (0.35 + 0.65 * wave * wave) * (0.36 + 0.52 * (1 - q * 0.35));
          cr += 0.85 * mr;
          cg += 0.76 * mr;
          cb += 0.52 * mr;
        }

        // Warm crimson-amber lantern shimmer across lake
        const dMid = Math.abs(c - centerCol + Math.sin(wz * 2.0 - t * 2.4) * 2.0) / (16.0 + q * 16.0);
        if (dMid < 1.8) {
          const kr = Math.exp(-dMid * dMid * 2.0) * (0.35 + 0.65 * wave) * (1 - 0.38 * q);
          cr += 0.62 * kr;
          cg += 0.18 * kr;
          cb += 0.16 * kr;
        }

        bufR[idx] = cr;
        bufG[idx] = cg;
        bufB[idx] = cb;
        const lum = 0.299 * cr + 0.587 * cg + 0.114 * cb;
        bufChar[idx] = lum > 0.48 ? CH_EQ : lum > 0.22 ? CH_TILDE : lum > 0.09 ? CH_DASH : CH_DOT;
      }
    }

    // 6. Gentle floating warm embers / tiny hearts
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      const ex = Math.floor((((e.x + t * e.vx + Math.sin(t * 1.3 + e.phase) * 1.8) % cols) + cols) % cols);
      const ey = Math.floor((((e.y + t * e.vy) % rows) + rows) % rows);
      const idx = ey * cols + ex;
      const tw = 0.55 + 0.45 * Math.sin(t * 3.2 + e.phase);
      bufR[idx] = Math.min(1, bufR[idx] + 0.95 * tw);
      bufG[idx] = Math.min(1, bufG[idx] + 0.52 * tw);
      bufB[idx] = Math.min(1, bufB[idx] + 0.32 * tw);
      bufChar[idx] = e.kind;
    }

    // Paint to canvas
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#0a0409');
    bgGrad.addColorStop(0.55, '#150711');
    bgGrad.addColorStop(0.75, '#1b0913');
    bgGrad.addColorStop(1, '#09040c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const fontSize = Math.max(9, Math.min(cellH * 0.92, cellW * 1.65));
    ctx.font = `600 ${fontSize.toFixed(1)}px "SF Mono", Menlo, Consolas, monospace`;
    ctx.textBaseline = 'top';

    const rMax = RAMP.length - 1;
    let lastFill = '';
    for (let r = 0; r < rows; r++) {
      const off = r * cols;
      const y = r * cellH;
      for (let c = 0; c < cols; c++) {
        const idx = off + c;
        const cr = bufR[idx], cg = bufG[idx], cb = bufB[idx];
        const lum = 0.299 * cr + 0.587 * cg + 0.114 * cb;
        if (lum < 0.032) continue;

        const chCode = bufChar[idx];
        const ch = chCode === CH_AUTO ? RAMP[Math.min(rMax, Math.floor(Math.pow(Math.min(1, lum), 0.78) * rMax))] : SPECIAL[chCode];
        if (!ch || ch === ' ') continue;

        const rr = Math.min(255, (Math.round(cr * 255) & 0xf8));
        const gg = Math.min(255, (Math.round(cg * 255) & 0xf8));
        const bb = Math.min(255, (Math.round(cb * 255) & 0xf8));
        const colStr = `rgb(${rr},${gg},${bb})`;
        if (colStr !== lastFill) { ctx.fillStyle = colStr; lastFill = colStr; }
        ctx.fillText(ch, c * cellW, y);
      }
    }
  }

  let running = false;
  let rafId = 0;
  let t = 0;
  let last = 0;

  function frame(now) {
    if (!running) { rafId = 0; return; }
    rafId = requestAnimationFrame(frame);
    const stepMs = W < 768 ? 60 : 45; // ~16fps mobile, ~22fps desktop
    if (now - last < stepMs) return;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    t += dt;
    render(t);
  }

  function start() {
    initGrid();
    running = true;
    last = performance.now();
    if (!rafId) rafId = requestAnimationFrame(frame);
  }

  function pause() {
    running = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }

  window.addEventListener('resize', () => {
    if (running) initGrid();
  });

  window.LanternBg = { start, pause };
})();
