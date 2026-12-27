// Background 3D ASCII blooming flowers for the Flower Stage (text removed, canvas-accelerated, palette-synced)
(() => {
  const canvas = document.getElementById('bg-flowers-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });

  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const ease = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  const norm = (v) => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];

  const RAMP = ".:-=+*o#%8@";
  const STEPS = 14;

  // 5 palettes synced 1-to-1 with bouquet.js:
  // 0: Pink, 1: White, 2: Mixed Garden, 3: Blue Ice, 4: Burgundy
  const COLOR_SCHEMES = [
    { lo: [68, 16, 36], mid: [224, 98, 140], hi: [255, 206, 224] }, // 0: Pink
    { lo: [52, 54, 48], mid: [188, 190, 180], hi: [255, 253, 245] }, // 1: White
    { lo: [74, 24, 14], mid: [232, 118, 56], hi: [255, 214, 128] }, // 2: Garden
    { lo: [16, 38, 78], mid: [78, 152, 238], hi: [204, 236, 255] }, // 3: Blue Ice
    { lo: [56, 8, 22],  mid: [168, 42, 78],  hi: [242, 148, 174] }  // 4: Burgundy
  ];

  function buildPal(scheme) {
    const pal = [];
    for (let i = 0; i < STEPS; i++) {
      const v = i / (STEPS - 1);
      const a = v < 0.7 ? scheme.lo : scheme.mid;
      const b = v < 0.7 ? scheme.mid : scheme.hi;
      const k = v < 0.7 ? v / 0.7 : (v - 0.7) / 0.3;
      pal.push(
        'rgb(' +
          Math.round(lerp(a[0], b[0], k)) + ',' +
          Math.round(lerp(a[1], b[1], k)) + ',' +
          Math.round(lerp(a[2], b[2], k)) + ')'
      );
    }
    return pal;
  }

  let paletteIdx = 0;
  let PAL = buildPal(COLOR_SCHEMES[0]);

  let COLS = 0, ROWS = 0, N = 0;
  let CH, SH, Z, ID;
  let cellW = 7, cellH = 11, aspect = 0.6, dpr = 1;
  let W = 0, H = 0;
  let flowers = [];

  function fit() {
    const parent = canvas.parentElement;
    W = parent ? parent.clientWidth : window.innerWidth;
    H = parent ? parent.clientHeight : window.innerHeight;
    if (W <= 0 || H <= 0) return;

    dpr = W < 768 ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    const tall = W < H;
    // Keep grid reasonably dense yet fast on mobile
    const fs = tall ? Math.max(8.5, Math.min(W / 68, H / 92)) : Math.max(9.5, Math.min(H / 76, W / 138));
    cellH = fs;
    cellW = fs * 0.62;
    aspect = cellW / cellH;

    COLS = Math.max(36, Math.floor(W / cellW));
    ROWS = Math.max(36, Math.floor(H / cellH));
    N = COLS * ROWS;
    CH = new Array(N);
    SH = new Uint8Array(N);
    Z = new Float32Array(N);
    ID = new Uint8Array(N);

    const pw = COLS * aspect;
    if (tall) {
      // Mobile: place two flowers gracefully framing upper-left & lower-right behind main bouquet
      const S = Math.min(ROWS * 0.25, pw * 0.40);
      flowers = [
        { x: COLS * 0.20, y: ROWS * 0.26, S, axis: [-0.28, 0.22, 0.9], turn: 0.25, delay: 0.4 },
        { x: COLS * 0.82, y: ROWS * 0.66, S, axis: [0.30, 0.24, 0.9],  turn: 0.80, delay: 1.4 }
      ];
    } else {
      // Desktop: framing left & right of the center lily bouquet
      const S = Math.min(ROWS * 0.40, pw * 0.20);
      flowers = [
        { x: COLS * 0.16, y: ROWS * 0.44, S, axis: [-0.30, 0.24, 0.9], turn: 0.20, delay: 0.4 },
        { x: COLS * 0.84, y: ROWS * 0.56, S, axis: [0.32, 0.26, 0.9],  turn: 0.75, delay: 1.4 }
      ];
    }
  }

  function put(x, y, z, v, id, ch) {
    const c = Math.round(x), r = Math.round(y);
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return;
    const k = r * COLS + c;
    if (z <= Z[k]) return;
    v = clamp(v, 0, 1);
    Z[k] = z;
    ID[k] = id;
    SH[k] = Math.round(v * (STEPS - 1));
    CH[k] = ch || RAMP[Math.min(RAMP.length - 1, (v * RAMP.length) | 0)];
  }

  const L = norm([-0.5, 0.65, 0.75]);
  const HV = norm([L[0], L[1], L[2] + 1]);

  function ribbon(o) {
    const { F, A, b1, b2, h } = o;
    const ca = Math.cos(o.az), sa = Math.sin(o.az), E = 0.015;
    const r = [ca * b1[0] + sa * b2[0], ca * b1[1] + sa * b2[1], ca * b1[2] + sa * b2[2]];
    const t = [-sa * b1[0] + ca * b2[0], -sa * b1[1] + ca * b2[1], -sa * b1[2] + ca * b2[2]];
    const NS = Math.ceil(o.len * F.S * 1.9);
    const ds = o.len / NS;
    let px = o.base ? o.base[0] : 0;
    let py = o.base ? o.base[1] : 0;
    let pz = o.base ? o.base[2] : 0;

    for (let i = 0; i <= NS; i++) {
      const s = i / NS, ph = o.phi(s), sp = Math.sin(ph), cp = Math.cos(ph), w = o.width(s);
      const dx = sp * r[0] + cp * A[0], dy = sp * r[1] + cp * A[1], dz = sp * r[2] + cp * A[2];
      const nx = dy * t[2] - dz * t[1], ny = dz * t[0] - dx * t[2], nz = dx * t[1] - dy * t[0];
      const NU = Math.max(4, Math.ceil((w * F.S / aspect) * 2.4));
      for (let j = 0; j <= NU; j++) {
        const u = -1 + (2 * j) / NU;
        const h0 = h(s, u), off = h0 * w;
        const x = px + t[0] * u * w - nx * off;
        const y = py + t[1] * u * w - ny * off;
        const z = pz + t[2] * u * w - nz * off;
        const hu = (h(s, u + E) - h0) / E;
        const hs = ((h(s + E, u) - h0) / E) * w / o.len;
        let ix = -nx - hu * t[0] - hs * dx;
        let iy = -ny - hu * t[1] - hs * dy;
        let iz = -nz - hu * t[2] - hs * dz;
        const lenI = Math.hypot(ix, iy, iz) || 1;
        const q = (iz < 0 ? -1 : 1) / lenI;
        ix *= q; iy *= q; iz *= q;
        const diff = Math.max(0, ix * L[0] + iy * L[1] + iz * L[2]);
        const spec = Math.pow(Math.max(0, ix * HV[0] + iy * HV[1] + iz * HV[2]), 24);
        put(F.x + (x * F.S) / aspect, F.y - y * F.S, z, o.tone(s, u, diff, spec, z), o.id);
      }
      px += dx * ds; py += dy * ds; pz += dz * ds;
    }
  }

  function strand(F, A, b1, b2, az, len, phi, id, v) {
    const ca = Math.cos(az), sa = Math.sin(az);
    const r = [ca * b1[0] + sa * b2[0], ca * b1[1] + sa * b2[1], ca * b1[2] + sa * b2[2]];
    const n = Math.ceil(len * F.S * 1.9) + 2;
    const p = [0, 0, 0];
    for (let i = 0; i <= n; i++) {
      const s = i / n, ph = phi(s);
      const d = [
        Math.sin(ph) * r[0] + Math.cos(ph) * A[0],
        Math.sin(ph) * r[1] + Math.cos(ph) * A[1],
        Math.sin(ph) * r[2] + Math.cos(ph) * A[2]
      ];
      const ax = Math.abs(d[0]), ay = Math.abs(d[1]);
      const ch = ax < ay * 0.42 ? '|' : ay < ax * 0.3 ? '=' : d[0] * d[1] > 0 ? '/' : '\\';
      put(F.x + (p[0] * F.S) / aspect, F.y - p[1] * F.S, p[2] + 0.04, v, id, ch);
      for (let k = 0; k < 3; k++) p[k] += (d[k] * len) / n;
    }
    return p;
  }

  function flower(F, t, n) {
    const T = t - F.delay;
    const bud = ease(0.1, 2.2, T);
    const open = ease(1.4, 7.0, T);
    const stam = ease(4.2, 7.4, T);
    if (bud <= 0) return;

    const A = norm([
      F.axis[0] + 0.13 * Math.sin(t * 0.65 + n * 2),
      F.axis[1] + 0.09 * Math.cos(t * 0.50 + n),
      F.axis[2]
    ]);
    const b1 = norm(cross([0, 1, 0], A));
    const b2 = cross(b1, A);
    const id = (n + 1) * 20;

    const X = [1, 0, 0], down = [0, -1, 0], back = [0, 0, -0.55];
    for (let k = 0; k < 2; k++) {
      const g = ease(0.4 + k * 0.4, 3.8 + k * 0.4, T);
      if (g > 0) {
        ribbon({
          F, A: down, b1: X, b2: [0, 0, 1],
          az: (k ? 0 : Math.PI) + (k ? 0.35 : -0.35),
          base: back, len: 0.98 * g, id: id + 15 + k,
          phi: (s) => 0.75 + 0.75 * s + 0.04 * Math.sin(t + k + n),
          width: (s) => 0.17 * g * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.7)), 0.9) + 0.004,
          h: (s, u) => 0.45 * u * u - 0.06 * Math.exp((-u * u) / 0.012),
          tone: (s, u, d) =>
            Math.abs(u) < 0.1
              ? 0.42
              : 0.08 + 0.26 * d + 0.14 * (Math.abs(u) > 0.86 ? 1 : 0) + 0.06 * Math.sin((s * 9 - Math.abs(u) * 2) * 6.28)
        });
      }
    }

    for (let p = 0; p < 6; p++) {
      const inner = p % 2;
      const e = ease(0, 1, clamp(open * 1.12 - inner * 0.12, 0, 1));
      const len = (inner ? 1.12 : 1.06) * (0.2 + 0.8 * bud);
      const Wp = (inner ? 0.33 : 0.25) * (0.32 + 0.68 * e) * (0.4 + 0.6 * bud);
      const cup = 0.3 * (1 - e) + 0.12;
      const ruf = 0.2 * e;
      const q = p * 1.9 + n;
      const flutter = 0.035 * Math.sin(t * 1.0 + q);
      ribbon({
        F, A, b1, b2, az: (p * Math.PI) / 3 + F.turn, len, id: id + p + 1,
        phi: (s) => lerp(0.34 - 0.66 * s, (inner ? 0.8 : 0.95) + (1.35 + flutter) * Math.pow(s, 1.5), e),
        width: (s) => Wp * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, s), 0.8)), 0.72) + 0.006,
        h: (s, u) =>
          cup * u * u -
          0.07 * Math.exp((-u * u) / 0.01) +
          ruf * u * u * u * u * Math.sin(s * 27 + q + (u > 0 ? 1.5 : 0)),
        tone: (s, u, d, sp, z) => {
          const au = Math.abs(u);
          let v = 0.16 + 0.52 * d * d + 0.28 * sp;
          v += 0.13 * Math.max(0, Math.sin(au * 24 + s * 5)) * (1 - au);
          if (au < 0.055 && s < 0.85) v += 0.22;
          if (au > 0.87 || s > 0.955) v += 0.38;
          v *= 0.42 + 0.58 * ease(0, 0.32, s);
          return v * clamp(0.86 + 0.4 * z, 0.5, 1.12);
        }
      });
    }

    if (stam > 0) {
      for (let k = 0; k < 6; k++) {
        const tip = strand(F, A, b1, b2, (k * Math.PI) / 3 + F.turn + 0.5, (0.62 + 0.05 * (k % 3)) * stam, (s) => 0.2 + 0.65 * s * s, id + 10, 0.82);
        const x = F.x + (tip[0] * F.S) / aspect;
        const y = F.y - tip[1] * F.S;
        [[-1, 0, '@'], [0, 0, '@'], [1, 0, '@'], [0, -1, '%']].forEach(([a, b, ch]) =>
          put(x + a, y + b, tip[2] + 0.1, 1, id + 11, ch)
        );
      }
    }
  }

  function separate() {
    for (let k = COLS; k < N - COLS; k++) {
      const id = ID[k];
      if (!id || (id % 20 >= 10 && id % 20 < 12)) continue;
      const z = Z[k] + 0.035;
      if (
        (ID[k - 1] && ID[k - 1] !== id && Z[k - 1] > z) ||
        (ID[k + 1] && ID[k + 1] !== id && Z[k + 1] > z) ||
        (ID[k - COLS] && ID[k - COLS] !== id && Z[k - COLS] > z) ||
        (ID[k + COLS] && ID[k + COLS] !== id && Z[k + COLS] > z)
      ) {
        CH[k] = ' ';
      }
    }
  }

  function render(t) {
    if (!COLS || !ROWS) return;
    CH.fill(' ');
    Z.fill(-1e9);
    ID.fill(0);
    for (let n = 0; n < flowers.length; n++) flower(flowers[n], t, n);
    separate();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.font = `600 ${cellH.toFixed(2)}px "SF Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace`;
    ctx.textBaseline = 'top';

    // Aesthetic gentle fade-in
    const fadeIn = ease(0.2, 2.8, t);
    ctx.globalAlpha = fadeIn;

    let lastColor = '';
    for (let r = 0; r < ROWS; r++) {
      const rowOff = r * COLS;
      const y = r * cellH;
      for (let c = 0; c < COLS; c++) {
        const k = rowOff + c;
        const ch = CH[k];
        if (ch === ' ') continue;
        const col = PAL[SH[k]];
        if (col !== lastColor) {
          ctx.fillStyle = col;
          lastColor = col;
        }
        ctx.fillText(ch, c * cellW, y);
      }
    }
    ctx.globalAlpha = 1;
  }

  let running = false;
  let rafId = 0;
  let t = 0;
  let last = 0;

  function frame(now) {
    if (!running) { rafId = 0; return; }
    rafId = requestAnimationFrame(frame);
    const minStep = W < 768 ? 64 : 48; // ~15fps mobile, ~21fps desktop
    if (now - last < minStep) return;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    t += dt;
    render(t);
  }

  function start() {
    fit();
    running = true;
    last = performance.now();
    canvas.classList.add('is-active');
    if (!rafId) rafId = requestAnimationFrame(frame);
  }

  function replay() {
    t = 0;
    start();
  }

  function pause() {
    running = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }

  function setPalette(idx) {
    paletteIdx = ((idx % COLOR_SCHEMES.length) + COLOR_SCHEMES.length) % COLOR_SCHEMES.length;
    PAL = buildPal(COLOR_SCHEMES[paletteIdx]);
    if (running) render(t);
  }

  window.addEventListener('resize', () => {
    if (running) { fit(); render(t); }
  });

  function resume() {
    if (running) return;
    if (!COLS || !ROWS) fit();
    running = true;
    last = performance.now();
    canvas.classList.add('is-active');
    if (!rafId) rafId = requestAnimationFrame(frame);
  }

  window.BgFlowers = { start, pause, resume, replay, setPalette };
})();
