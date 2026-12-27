// ASCII Envelope 3D — Open, ASCII Fireworks & Reverse-Close Engine
(() => {
  'use strict';

  const canvas = document.getElementById('env-canvas');
  if (!canvas) return;
  const sctx = canvas.getContext('2d');
  const off = document.createElement('canvas');
  const octx = off.getContext('2d', { willReadFrequently: true });

  const RAMP = ' .:-=+*cxoaX#%&@';
  const FPS = 30;
  const WORLD_W = 1000;
  const WORLD_H = 1000;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const prog = (t, s, d) => clamp((t - s) / d, 0, 1);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function getThemeColors() {
    const t = window.BIRTHDAY_THEME || {};
    return {
      // Latar halaman tetap mengikuti tema, tetapi amplop surat selalu klasik pink (default)
      bgRgb: t.bgRgb || [255, 245, 240],
      envLight: '#f9c3d2',
      envMid: '#e66b8d',
      envDark: '#b84266',
      envOutline: '#7c2442',
      sparkleRgb: [232, 116, 152],
      cardMid: '#fff0f5',
      sealDark: '#991b3b',
      sealBright: '#ff4d7d'
    };
  }

  let cols = 0, rows = 0, cellW = 0, cellH = 0, fontSize = 8, dpr = 1;
  let mode = 'idle'; // 'idle' | 'opening' | 'closing' | 'fx' | 'stopped'
  let modeT0 = 0;
  let startT0 = performance.now();
  let lastFrame = 0;
  let rafId = 0;

  const sparkles = Array.from({ length: 26 }, (_, i) => ({
    x: 120 + ((i * 197) % 760),
    y: 120 + ((i * 313) % 720),
    phase: i * 0.7,
    speed: 1.4 + (i % 5) * 0.35,
    size: 7 + (i % 4) * 3
  }));

  const FW_COLORS = [
    [255, 118, 165], [255, 214, 102], [255, 158, 104],
    [255, 245, 250], [216, 132, 255], [140, 224, 255], [255, 180, 208]
  ];
  let sparks = [];
  let burstSchedule = [];

  function spawnBurst(cx, cy, count = 64, power = 1) {
    const c1 = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
    const c2 = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.22;
      const spd = (5.5 + Math.random() * 14.5) * power;
      sparks.push({
        x: cx, y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 2.5,
        life: 1,
        decay: 0.016 + Math.random() * 0.016,
        r: 7 + Math.random() * 9,
        col: i % 2 === 0 ? c1 : c2
      });
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth, h = window.innerHeight;
    fontSize = clamp(Math.floor(Math.min(w / 95, h / 82)), 6, 11);
    sctx.font = `bold ${fontSize}px Menlo, Consolas, "DejaVu Sans Mono", monospace`;
    cellW = sctx.measureText('M').width || fontSize * 0.6;
    cellH = fontSize;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    cols = Math.ceil(w / cellW);
    rows = Math.ceil(h / cellH);
    off.width = cols;
    off.height = rows;
  }

  function drawHeart(g, cx, cy, s, fill) {
    g.save();
    g.translate(cx, cy);
    g.beginPath();
    g.moveTo(0, s * 0.35);
    g.bezierCurveTo(-s * 1.15, -s * 0.35, -s * 0.65, -s * 1.2, 0, -s * 0.48);
    g.bezierCurveTo(s * 0.65, -s * 1.2, s * 1.15, -s * 0.35, 0, s * 0.35);
    g.fillStyle = fill;
    g.fill();
    g.restore();
  }

  function drawEnvelopeObject(g, nowSec, opts) {
    const th = getThemeColors();
    const { envAlpha, flapOpen, cardRise, sealVis, bobAmt, sinkY, scaleAmt } = opts;
    if (envAlpha <= 0.01) return;

    const bob = Math.sin(nowSec * 2.1) * 14 * bobAmt;
    const cx = 500;
    const cy = 485 + bob + sinkY;
    const ew = 520 * scaleAmt;
    const eh = 330 * scaleAmt;
    const left = cx - ew / 2;
    const top = cy - eh / 2;
    const right = cx + ew / 2;
    const bottom = cy + eh / 2;

    g.save();
    g.globalAlpha = envAlpha;

    // Soft shadow beneath envelope
    const [sr, sg, sb] = th.sparkleRgb;
    const shGrad = g.createRadialGradient(cx, bottom + 56 * scaleAmt, 10, cx, bottom + 56 * scaleAmt, 245 * scaleAmt);
    shGrad.addColorStop(0, `rgba(${sr},${sg},${sb},0.48)`);
    shGrad.addColorStop(1, `rgba(${sr},${sg},${sb},0)`);
    g.fillStyle = shGrad;
    g.beginPath();
    g.ellipse(cx, bottom + 56 * scaleAmt, 235 * scaleAmt, 32 * scaleAmt, 0, 0, Math.PI * 2);
    g.fill();

    // Back interior
    const backGrad = g.createLinearGradient(left, top, right, bottom);
    backGrad.addColorStop(0, th.envMid);
    backGrad.addColorStop(1, th.envDark);
    g.fillStyle = backGrad;
    g.fillRect(left, top, ew, eh);

    // Opened flap behind card
    if (flapOpen > 0.5) {
      const k = (flapOpen - 0.5) * 2;
      const tipY = lerp(top, top - eh * 0.62, k);
      const fGrad = g.createLinearGradient(cx, tipY, cx, top);
      fGrad.addColorStop(0, th.envLight);
      fGrad.addColorStop(1, th.envMid);
      g.beginPath();
      g.moveTo(left, top);
      g.lineTo(cx, tipY);
      g.lineTo(right, top);
      g.closePath();
      g.fillStyle = fGrad;
      g.fill();
      g.strokeStyle = th.envOutline;
      g.lineWidth = 8 * scaleAmt;
      g.stroke();
    }

    // Rising / tucking glowing letter card
    if (cardRise > 0.01) {
      const cw = ew * 0.82;
      const ch = eh * 0.86;
      const cardX = cx - cw / 2;
      const cardY = lerp(top + 22 * scaleAmt, top - ch * 0.64, cardRise);

      const cGrad = g.createLinearGradient(cardX, cardY, cardX, cardY + ch);
      cGrad.addColorStop(0, '#ffffff');
      cGrad.addColorStop(0.55, th.cardMid);
      cGrad.addColorStop(1, th.envLight);
      g.fillStyle = cGrad;
      g.fillRect(cardX, cardY, cw, ch);
      g.strokeStyle = th.envMid;
      g.lineWidth = 8 * scaleAmt;
      g.strokeRect(cardX, cardY, cw, ch);

      drawHeart(g, cx, cardY + 74 * scaleAmt, 44 * scaleAmt, th.sealBright);
      g.fillStyle = th.envDark;
      g.fillRect(cx - 110 * scaleAmt, cardY + 124 * scaleAmt, 220 * scaleAmt, 13 * scaleAmt);
      g.fillRect(cx - 76 * scaleAmt, cardY + 154 * scaleAmt, 152 * scaleAmt, 11 * scaleAmt);
    }

    // Left & right pockets
    const sideGradL = g.createLinearGradient(left, top, cx, cy);
    sideGradL.addColorStop(0, th.envMid);
    sideGradL.addColorStop(1, th.envDark);
    g.beginPath();
    g.moveTo(left, top);
    g.lineTo(cx - 10 * scaleAmt, cy + 16 * scaleAmt);
    g.lineTo(left, bottom);
    g.closePath();
    g.fillStyle = sideGradL;
    g.fill();

    const sideGradR = g.createLinearGradient(right, top, cx, cy);
    sideGradR.addColorStop(0, th.envMid);
    sideGradR.addColorStop(1, th.envDark);
    g.beginPath();
    g.moveTo(right, top);
    g.lineTo(cx + 10 * scaleAmt, cy + 16 * scaleAmt);
    g.lineTo(right, bottom);
    g.closePath();
    g.fillStyle = sideGradR;
    g.fill();

    // Bottom pocket
    const botGrad = g.createLinearGradient(cx, cy - 10, cx, bottom);
    botGrad.addColorStop(0, th.envLight);
    botGrad.addColorStop(0.5, th.envMid);
    botGrad.addColorStop(1, th.envDark);
    g.beginPath();
    g.moveTo(left, bottom);
    g.lineTo(cx, cy - 14 * scaleAmt);
    g.lineTo(right, bottom);
    g.closePath();
    g.fillStyle = botGrad;
    g.fill();

    // Seams
    g.strokeStyle = th.envOutline;
    g.lineWidth = 10 * scaleAmt;
    g.strokeRect(left, top, ew, eh);
    g.lineWidth = 7 * scaleAmt;
    g.beginPath();
    g.moveTo(left, bottom); g.lineTo(cx, cy - 14 * scaleAmt); g.lineTo(right, bottom);
    g.stroke();

    // Front flap (when flapOpen <= 0.5)
    if (flapOpen <= 0.5) {
      const k = 1 - flapOpen * 2;
      const tipY = lerp(top, cy + 28 * scaleAmt, k);
      const topGrad = g.createLinearGradient(cx, top, cx, tipY);
      topGrad.addColorStop(0, th.envLight);
      topGrad.addColorStop(0.6, th.envMid);
      topGrad.addColorStop(1, th.envDark);
      g.beginPath();
      g.moveTo(left, top);
      g.lineTo(cx, tipY);
      g.lineTo(right, top);
      g.closePath();
      g.fillStyle = topGrad;
      g.fill();
      g.strokeStyle = th.envOutline;
      g.lineWidth = 9 * scaleAmt;
      g.stroke();

      if (sealVis > 0.01) {
        const pulse = 1 + 0.09 * Math.sin(nowSec * 3.8);
        const sScale = sealVis * pulse * scaleAmt;
        const sealY = tipY - 8 * scaleAmt;
        g.save();
        g.globalAlpha = envAlpha * sealVis;
        g.fillStyle = th.sealDark;
        g.beginPath();
        g.arc(cx, sealY, 44 * sScale, 0, Math.PI * 2);
        g.fill();
        drawHeart(g, cx, sealY + 6 * scaleAmt, 36 * sScale, th.sealBright);
        g.restore();
      }
    }

    g.restore();
  }

  function renderFrame(now) {
    if (mode === 'stopped') { rafId = 0; return; }
    rafId = requestAnimationFrame(renderFrame);
    if (now - lastFrame < 1000 / FPS) return;
    lastFrame = now;

    const th = getThemeColors();
    const nowSec = (now - startT0) / 1000;
    const sec = (now - modeT0) / 1000;

    for (let i = burstSchedule.length - 1; i >= 0; i--) {
      if (sec >= burstSchedule[i].at) {
        const b = burstSchedule.splice(i, 1)[0];
        spawnBurst(b.x, b.y, b.count, b.power);
      }
    }

    const aspect = cellH / cellW;
    const sx = Math.min(cols / WORLD_W, (rows * aspect) / WORLD_H) * 0.90;
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.clearRect(0, 0, cols, rows);
    octx.setTransform(sx, 0, 0, sx / aspect, (cols - WORLD_W * sx) / 2, (rows - (WORLD_H * sx) / aspect) / 2);

    let darkMix = 0;
    let sparkleAlpha = 1;

    if (mode === 'idle') {
      darkMix = 0;
      sparkleAlpha = 1;
      drawEnvelopeObject(octx, nowSec, {
        envAlpha: 1, flapOpen: 0, cardRise: 0, sealVis: 1, bobAmt: 1, sinkY: 0, scaleAmt: 1
      });
    } else if (mode === 'opening') {
      darkMix = easeInOut(prog(sec, 0.85, 1.25));
      const envAlpha = 1 - easeInOut(prog(sec, 1.55, 0.85));
      sparkleAlpha = envAlpha;
      drawEnvelopeObject(octx, nowSec, {
        envAlpha,
        flapOpen: easeInOut(prog(sec, 0.25, 0.85)),
        cardRise: easeOut(prog(sec, 0.62, 0.92)),
        sealVis: 1 - prog(sec, 0.0, 0.35),
        bobAmt: 1 - prog(sec, 0, 0.4),
        sinkY: easeInOut(prog(sec, 1.35, 1.0)) * 180,
        scaleAmt: 1
      });
    } else if (mode === 'closing') {
      // Reverse wrapping animation: letter slips back into envelope -> flap folds down -> wax seal pops on -> settles into idle!
      darkMix = 0;
      const envIn = easeOut(prog(sec, 0.0, 0.55));
      const cardTuck = 1 - easeInOut(prog(sec, 0.35, 0.85));  // 1 -> 0 (card tucks into envelope)
      const flapClose = 1 - easeInOut(prog(sec, 0.95, 0.85)); // 1 -> 0 (flap folds shut)
      const sealPop = easeOut(prog(sec, 1.65, 0.45));         // 0 -> 1 (wax seal stamps on)
      sparkleAlpha = easeOut(prog(sec, 1.3, 0.8));
      drawEnvelopeObject(octx, nowSec, {
        envAlpha: envIn,
        flapOpen: flapClose,
        cardRise: cardTuck,
        sealVis: sealPop,
        bobAmt: easeOut(prog(sec, 1.8, 0.5)),
        sinkY: lerp(70, 0, envIn),
        scaleAmt: lerp(0.86, 1, envIn)
      });
    } else if (mode === 'fx') {
      darkMix = 1;
      sparkleAlpha = 0;
    }

    // Ambient sparkles
    if (sparkleAlpha > 0.04) {
      const [sr, sg, sb] = th.sparkleRgb;
      for (const sp of sparkles) {
        const tw = 0.35 + 0.65 * Math.max(0, Math.sin(nowSec * sp.speed + sp.phase));
        octx.fillStyle = `rgba(${sr},${sg},${sb},${(tw * 0.82 * sparkleAlpha).toFixed(3)})`;
        octx.beginPath();
        octx.arc(sp.x, sp.y + Math.sin(nowSec + sp.phase) * 12, sp.size * tw, 0, Math.PI * 2);
        octx.fill();
      }
    }

    // Fireworks particles
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.24;
      p.vx *= 0.975;
      p.life -= p.decay;
      if (p.life <= 0) { sparks.splice(i, 1); continue; }
      const [r, gr, b] = p.col;
      octx.fillStyle = `rgba(${r},${gr},${b},${Math.min(1, p.life * 1.25).toFixed(3)})`;
      octx.beginPath();
      octx.arc(p.x, p.y, Math.max(4, p.r * p.life), 0, Math.PI * 2);
      octx.fill();
    }

    // Draw background onto visible canvas
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (mode === 'fx') {
      sctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    } else {
      const [br, bg, bb] = th.bgRgb;
      const bgR = Math.round(lerp(br, 0, darkMix));
      const bgG = Math.round(lerp(bg, 0, darkMix));
      const bgB = Math.round(lerp(bb, 0, darkMix));
      sctx.fillStyle = `rgb(${bgR},${bgG},${bgB})`;
      sctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
    }

    // Soft glow
    sctx.save();
    sctx.globalAlpha = mode === 'fx' ? 0.55 : lerp(0.28, 0.45, darkMix);
    sctx.filter = `blur(${Math.round(cellH * 0.42)}px)`;
    sctx.drawImage(off, 0, 0, cols * cellW, rows * cellH);
    sctx.restore();

    // Pixel -> ASCII glyphs
    const data = octx.getImageData(0, 0, cols, rows).data;
    sctx.textBaseline = 'top';
    const n = RAMP.length - 1;
    const flick = Math.floor(nowSec * 8);

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;
        const a = data[i + 3];
        if (a < 22) continue;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const m = Math.max(r, g, b);
        const v = (a / 255) * (0.35 + 0.65 * (m / 255));
        const h = ((x * 73856093) ^ (y * 19349663) ^ (flick * 83492791)) >>> 0;
        const j = h % 7 === 0 ? (h & 8 ? 1 : -1) : 0;
        const idx = clamp(Math.round(Math.pow(v, 0.72) * n) + j, 1, n);
        const boost = mode === 'fx' ? 1.2 : lerp(0.86, 1.22, darkMix);
        const rc = clamp(Math.round(r * boost), 0, 255) & 0xf8;
        const gc = clamp(Math.round(g * boost), 0, 255) & 0xf8;
        const bc = clamp(Math.round(b * boost), 0, 255) & 0xf8;
        sctx.fillStyle = `rgb(${rc},${gc},${bc})`;
        sctx.fillText(RAMP[idx], x * cellW, y * cellH);
      }
    }

    if (mode === 'opening' && sec >= 2.75) {
      mode = 'stopped';
      window.dispatchEvent(new CustomEvent('envelope:done'));
    } else if (mode === 'closing' && sec >= 2.35) {
      mode = 'idle';
      window.dispatchEvent(new CustomEvent('envelope:closed'));
    } else if (mode === 'fx' && sparks.length === 0 && burstSchedule.length === 0) {
      mode = 'stopped';
      window.dispatchEvent(new CustomEvent('envelope:fxDone'));
    }
  }

  function ensureRunning() {
    resize();
    if (!rafId) rafId = requestAnimationFrame(renderFrame);
  }

  function triggerOpen() {
    if (mode === 'opening') return;
    mode = 'opening';
    modeT0 = performance.now();
    sparks = [];
    burstSchedule = [
      { at: 0.08, x: 500, y: 480, count: 36, power: 0.75 },
      { at: 0.95, x: 500, y: 300, count: 68, power: 1.15 },
      { at: 1.22, x: 260, y: 270, count: 52, power: 0.95 },
      { at: 1.42, x: 740, y: 280, count: 52, power: 0.95 },
      { at: 1.68, x: 480, y: 215, count: 62, power: 1.10 }
    ];
    ensureRunning();
  }

  function triggerClose() {
    mode = 'closing';
    modeT0 = performance.now();
    sparks = [];
    burstSchedule = [
      { at: 1.72, x: 500, y: 490, count: 28, power: 0.6 } // gentle sparkle when seal clicks shut
    ];
    ensureRunning();
  }

  function launchCelebrationFx() {
    mode = 'fx';
    modeT0 = performance.now();
    sparks = [];
    burstSchedule = [
      { at: 0.02, x: 500, y: 380, count: 62, power: 1.1 },
      { at: 0.28, x: 280, y: 300, count: 48, power: 0.95 },
      { at: 0.52, x: 720, y: 310, count: 48, power: 0.95 }
    ];
    ensureRunning();
  }

  function stop() {
    mode = 'stopped';
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }

  window.addEventListener('resize', resize);
  resize();
  rafId = requestAnimationFrame(renderFrame);

  window.AsciiEnvelope = { triggerOpen, triggerClose, launchCelebrationFx, stop };
})();
