// ASCII lilies: the scene is painted with vector shapes onto a tiny offscreen
// canvas (one pixel per character cell), then every pixel is redrawn as a
// coloured ASCII glyph whose density follows the pixel's brightness.
//
// The bloom follows how cut lilies actually open: a bunch of tall leafy stems,
// each ending in a cluster of long green buds. Buds swell and blush, then split
// into six tepals that curl back to show the stamens. Some buds stay green.
(() => {
  'use strict';

  const RAMP = ' .:-=+*cxoaX#%&@';
  const WORLD_W = 1000;
  const WORLD_H = 1100;
  const FPS = 30;

  const PALETTES = [
    { // pink lilies, like the photos
      petal: '#f39ab2', edge: '#f9c3d2', blush: '#d99aa6', throat: '#c9dc78', vein: 'rgba(170,40,80,0.45)',
      anther: '#4a1d10', spots: true,
    },
    { // white oriental lilies
      petal: '#f6f2ea', edge: '#ffffff', blush: '#d8dcc0', throat: '#c8d87a', vein: 'rgba(120,130,90,0.4)',
      anther: '#8a3a16', spots: false,
    },
    { // mixed garden, like the ASCII video
      petal: ['#e3233a', '#d24aa9', '#f08a2a', '#e9c63c', '#f1e4c6', '#f39ab2'], edge: null,
      blush: '#c98a7a', throat: '#e8d070', vein: 'rgba(80,10,20,0.45)', anther: '#3a160a', spots: true,
    },
    { // blue ice & sapphire lilies
      petal: '#6eb8ff', edge: '#ddf1ff', blush: '#8aaad9', throat: '#c6e5ff', vein: 'rgba(28,72,158,0.45)',
      anther: '#1d3b75', spots: true,
    },
    { // deep velvety burgundy lilies
      petal: '#b83b5e', edge: '#f5c2d1', blush: '#85223f', throat: '#e0b384', vein: 'rgba(65,10,28,0.52)',
      anther: '#3a0d1b', spots: true,
    },
  ];

  // ---------- helpers ----------
  function rng(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const prog = (T, start, dur) => clamp((T - start) / dur, 0, 1);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const smooth = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const rad = (d) => (d * Math.PI) / 180;

  function rgbOf(c) {
    if (c[0] === '#') {
      const n = parseInt(c.slice(1), 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    return c.match(/\d+/g).slice(0, 3).map(Number);
  }
  function mix(a, b, t) {
    const A = rgbOf(a), B = rgbOf(b);
    return `rgb(${Math.round(lerp(A[0], B[0], t))},${Math.round(lerp(A[1], B[1], t))},${Math.round(lerp(A[2], B[2], t))})`;
  }

  function bez(p, t) {
    const u = 1 - t;
    return [
      u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0],
      u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1],
    ];
  }
  function bezAngle(p, t) {
    const a = bez(p, Math.max(0, t - 0.01)), b = bez(p, Math.min(1, t + 0.01));
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }

  // Gentle breeze: higher points drift further, so the whole bunch bends together.
  let T = 0;
  function sway(x, y) {
    const lift = clamp((1090 - y) / 800, 0, 1);
    return [x + Math.sin(T * 0.9 + y * 0.006) * 8 * lift + Math.sin(T * 0.43 + x * 0.004) * 4 * lift, y];
  }

  // ---------- scene ----------
  // Timeline (seconds): stems rise, leaves unfurl, buds swell and blush, then open one by one.
  const STEM_START = 0, STEM_DUR = 2.6;
  const LEAF_START = 1.0;
  const BUD_START = 2.2;
  const BLUSH_START = 3.6;
  const OPEN_START = 5.0, OPEN_GAP = 0.85, OPEN_DUR = 3.2;

  function buildScene() {
    const r = rng(11);
    const S = { stems: [], leaves: [], buds: [] };

    // [top x, top y, side pedicels]
    const tops = [
      [310, 470, 2], [395, 360, 2], [500, 300, 3], [600, 350, 2],
      [700, 420, 2], [740, 500, 1], [350, 560, 1], [650, 560, 1],
    ];
    for (const [tx, ty, sides] of tops) {
      const bx = 485 + r() * 30;
      const stem = [[bx, 1090], [bx + (tx - bx) * 0.1, 860], [lerp(bx, tx, 0.7), ty + 220], [tx, ty]];
      const lean = (tx - 500) * 0.1;
      const stemRef = { pts: stem, start: STEM_START + r() * 0.4 };
      S.stems.push(stemRef);

      // lance-shaped leaves spiral up the middle of each stem
      const n = 5 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const t = 0.22 + (i / n) * 0.5 + r() * 0.04;
        const side = i % 2 ? 1 : -1;
        S.leaves.push({
          stem, t, side, len: 85 + r() * 55, w: 13 + r() * 6,
          spread: rad(28 + r() * 26), start: LEAF_START + t * 1.5 + r() * 0.3, tint: r(),
        });
      }

      // buds: one at the tip, the rest on short pedicels branching just below it
      S.buds.push({ stem, stemRef, at: 1, ped: null, dir: rad(-90 + lean + (r() - 0.5) * 10) });
      for (let k = 0; k < sides; k++) {
        const side = k % 2 ? 1 : -1;
        const at = 0.82 + r() * 0.12;
        const base = bez(stem, at);
        const ang = rad(-90 + lean + side * (30 + r() * 25));
        const len = 40 + r() * 45;
        const end = [base[0] + Math.cos(ang) * len, base[1] + Math.sin(ang) * len];
        const ped = [base, [lerp(base[0], end[0], 0.3), base[1] - len * 0.35], [lerp(base[0], end[0], 0.8), lerp(base[1], end[1], 0.7)], end];
        S.buds.push({ stem, stemRef, at, ped, dir: ang });
      }
    }

    // decide each bud's fate: about half open fully, a few only blush, the rest stay green
    const order = S.buds.map((_, i) => i).sort(() => r() - 0.5);
    order.forEach((idx, rank) => {
      const b = S.buds[idx];
      b.len = 120 + r() * 40;
      b.width = 19 + r() * 5;
      b.squash = 0.6 + r() * 0.25;
      b.twist = (r() - 0.5) * 0.8;
      b.droop = rad((b.dir > rad(-90) ? 1 : -1) * (15 + r() * 20));
      b.colorIdx = rank;
      b.rnd = Array.from({ length: 12 }, r);
      b.grow = BUD_START + r() * 1.2;
      if (rank < 7) {
        b.maxOpen = 1; b.blush = 1; b.openAt = OPEN_START + rank * OPEN_GAP + r() * 0.3;
      } else if (rank < 11) {
        b.maxOpen = 0.08; b.blush = 0.8; b.openAt = OPEN_START + 2 + r() * 4;
      } else {
        b.maxOpen = 0; b.blush = 0.1 + r() * 0.2; b.openAt = Infinity; b.len *= 0.75;
      }
    });
    addFillers(S);
    return S;
  }

  // Ruscus and baby's breath fill out the bunch around the lilies.
  const RUSCUS_START = 0.6;
  const GYP_START = 2.4;

  function addFillers(S) {
    const r = rng(29);
    S.ruscus = [];
    S.gyp = [];

    // ruscus: long arching sprigs with glossy leaves alternating up the stem
    const sprig = (base, ang, len, start, depth) => {
      const end = [base[0] + Math.cos(ang) * len, base[1] + Math.sin(ang) * len];
      const bend = (r() - 0.5) * len * 0.3;
      const pts = [base, [lerp(base[0], end[0], 0.33) + bend, lerp(base[1], end[1], 0.33)],
        [lerp(base[0], end[0], 0.7) + bend * 0.5, lerp(base[1], end[1], 0.7)], end];
      const leaves = [];
      for (let t = 0.2 + r() * 0.08, i = 0; t <= 1; t += 0.075 + r() * 0.035, i++) {
        leaves.push({ t, side: i % 2 ? 1 : -1, len: 34 + r() * 18, w: 10 + r() * 4, tint: r() });
      }
      leaves.push({ t: 1, side: 0, len: 46 + r() * 16, w: 11, tint: r() });
      S.ruscus.push({ pts, leaves, start });
      if (depth > 0) {
        for (let k = 0; k < 2; k++) {
          const t = 0.35 + r() * 0.35;
          const p = bez(pts, t);
          const side = k ? 1 : -1;
          sprig(p, ang + side * rad(25 + r() * 20), len * (0.4 + r() * 0.2), start + t * 1.4, depth - 1);
        }
      }
    };
    // a few sprigs tucked behind the lilies, ending just inside the bouquet's outline
    for (const end of [[210, 560], [270, 340], [420, 215], [600, 205], [750, 320], [810, 560]]) {
      const base = [490 + r() * 20, 820 - r() * 40];
      const ang = Math.atan2(end[1] - base[1], end[0] - base[0]);
      sprig(base, ang, Math.hypot(end[0] - base[0], end[1] - base[1]), RUSCUS_START + r() * 0.8, 0);
    }

    // baby's breath: thin stems that fork again and again into clouds of tiny white flowers
    // small sprays tucked between the lilies, as in a florist's bouquet
    const clouds = [
      [340, 460], [660, 430], [500, 330], [280, 610], [740, 610],
      [450, 610], [590, 640], [400, 340], [620, 340], [520, 520],
    ];
    clouds.forEach(([cx, cy], ci) => {
      const base = [485 + r() * 30, 1000 + r() * 60];
      const start = GYP_START + ci * 0.12 + r() * 0.4;
      const outward = Math.atan2(cy - 620, cx - 500);
      const segs = [], flowers = [];
      const branch = (x, y, ang, len, depth, t) => {
        const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
        segs.push({ x, y, x2, y2, t, w: 1.5 + depth * 0.8 });
        const t2 = t + 0.18;
        if (depth === 0) {
          flowers.push({ x: x2, y: y2, s: 4.5 + r() * 3.5, t: t2 + r() * 0.3, puffs: 2 + Math.floor(r() * 2) });
          return;
        }
        if (depth < 3 && r() < 0.75) flowers.push({ x: x2, y: y2, s: 3.5 + r() * 2.5, t: t2 + r() * 0.3, puffs: 1 });
        const kids = 2 + (r() < 0.45 ? 1 : 0);
        for (let k = 0; k < kids; k++) {
          const spread = rad(lerp(-70, 70, kids === 1 ? 0.5 : k / (kids - 1)) + (r() - 0.5) * 30);
          // children lean back toward upward/outward so the cloud stays rounded
          const target = lerp(ang + spread, outward, 0.25);
          branch(x2, y2, target, len * (0.4 + r() * 0.45), depth - 1, t2);
        }
      };
      const main = [[base[0], base[1]], [lerp(base[0], cx, 0.2), lerp(base[1], cy, 0.5)], [lerp(base[0], cx, 0.8), cy + 60], [cx, cy + 40]];
      branch(cx, cy + 40, outward * 0.5 - Math.PI / 4, 40 + r() * 10, 4, 0.6);
      S.gyp.push({ main, segs, flowers, start, front: ci % 2 === 1 });
    });
  }

  // ---------- drawing ----------
  function strokeCurve(g, pts, from, upto, width, color) {
    if (upto <= from) return;
    const N = 36;
    g.beginPath();
    for (let i = 0; i <= N; i++) {
      const p = bez(pts, lerp(from, upto, i / N));
      const q = sway(p[0], p[1]);
      i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]);
    }
    g.lineWidth = width;
    g.strokeStyle = color;
    g.lineCap = 'round';
    g.stroke();
  }

  function stemProgress(st) {
    return easeInOut(prog(T, st.start, STEM_DUR));
  }

  function drawLeaf(g, lf) {
    const p = easeOut(prog(T, lf.start, 1.4));
    if (!p) return;
    const a = bez(lf.stem, lf.t);
    const [x, y] = sway(a[0], a[1]);
    const ang = bezAngle(lf.stem, lf.t) + lf.side * lf.spread * (0.4 + 0.6 * p);
    const L = lf.len * p, W = lf.w * (0.4 + 0.6 * p);
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    // the tip arches away from the stem
    const bend = lf.side * L * 0.18;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(L * 0.3, -W, L * 0.7, -W * 0.8 + bend * 0.5, L, bend);
    g.bezierCurveTo(L * 0.7, W * 0.8 + bend * 0.5, L * 0.3, W, 0, 0);
    const grad = g.createLinearGradient(0, 0, L, 0);
    grad.addColorStop(0, '#2e6e22');
    grad.addColorStop(0.5, lf.tint > 0.5 ? '#4c9a2e' : '#3f8a2a');
    grad.addColorStop(1, '#78bc44');
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.55)';
    g.lineWidth = 5;
    g.stroke();
    g.strokeStyle = 'rgba(20,60,15,0.8)';
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.6, bend * 0.3, L * 0.95, bend * 0.95); g.stroke();
    g.restore();
  }

  // One tepal along +x. Closed, six of these overlap into the club-shaped bud;
  // open, they fan out and their tips curl back.
  function tepal(g, L, W, color, edge, throat, vein, open, curl, spots, rnd) {
    const rc = smooth(0.45, 1, open);
    const tipX = L * (1 - 0.12 * rc), tipY = curl * W * 1.6 * rc;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(L * 0.3, -W * 0.85, L * 0.72, -W * 1.05 + tipY * 0.3, tipX, tipY);
    g.bezierCurveTo(L * 0.72, W * 1.05 + tipY * 0.3, L * 0.3, W * 0.85, 0, 0);
    const grad = g.createLinearGradient(0, 0, L, 0);
    grad.addColorStop(0, throat);
    grad.addColorStop(lerp(0.45, 0.22, open), color);
    grad.addColorStop(1, edge);
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.65)';
    g.lineWidth = 6;
    g.stroke();
    // seam on the bud, nectar groove on the open tepal
    g.strokeStyle = open > 0.2 ? vein : 'rgba(40,70,20,0.55)';
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(L * 0.05, 0); g.quadraticCurveTo(L * 0.6, tipY * 0.2, tipX * 0.94, tipY * 0.9); g.stroke();
    if (spots && open > 0.6) {
      g.fillStyle = `rgba(110,15,40,${(open - 0.6) * 2})`;
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.arc(L * (0.18 + rnd[i] * 0.22), (rnd[i + 4] - 0.5) * W * 0.8, 3.5, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  function budState(b) {
    const grow = easeOut(prog(T, b.grow, 2.2));
    const blush = smooth(0, 1, prog(T, BLUSH_START + (b.grow - BUD_START), 2.5)) * b.blush;
    const open = easeInOut(prog(T, b.openAt, OPEN_DUR)) * b.maxOpen;
    return { grow, blush, open };
  }

  function drawBud(g, b, pal) {
    const sp = stemProgress(b.stemRef);
    if (b.ped) {
      if (sp < b.at) return;
      const pp = easeOut(prog(T, b.stemRef.start + STEM_DUR * b.at, 1.0));
      strokeCurve(g, b.ped, 0, pp, 5, '#5f9a34');
      if (pp < 0.6) return;
    } else if (sp < 0.98) {
      return;
    }
    const { grow, blush, open } = budState(b);
    if (!grow) return;

    const base = b.ped ? b.ped[3] : bez(b.stem, 1);
    const [x, y] = sway(base[0], base[1]);
    const multi = Array.isArray(pal.petal);
    const petal = multi ? pal.petal[b.colorIdx % pal.petal.length] : pal.petal;
    const edge = pal.edge || mix(petal, '#ffffff', 0.25);

    // bud colour: green → dusty pink as it matures → petal colour as it opens
    const budCol = mix('#9cc63e', pal.blush, blush);
    const color = mix(budCol, petal, smooth(0.05, 0.45, open));
    const edgeCol = mix(mix('#b4d860', pal.blush, blush), edge, smooth(0.05, 0.45, open));
    const throat = mix('#8fbf3a', pal.throat, open);

    const L = b.len * (0.3 + 0.7 * grow) * (1 + 0.3 * open);
    const W = b.width * (0.6 + 0.4 * grow) * (1 + 1.4 * open);

    g.save();
    g.translate(x, y);
    g.rotate(b.dir + b.droop * open);
    g.scale(1, lerp(1, b.squash, open));
    // short green receptacle where the bud meets the pedicel
    g.fillStyle = '#5f9a34';
    g.beginPath(); g.ellipse(0, 0, 9, 7, 0, 0, Math.PI * 2); g.fill();
    g.rotate(b.twist * open);
    // back three tepals first, then the front three
    for (const k of [3, 1, -1, 2, -2, 0]) {
      g.save();
      g.rotate(rad(k * 60) * open);
      const wob = 1 + (b.rnd[(k + 3) % 12] - 0.5) * 0.12 * open;
      tepal(g, L * wob, W, color, edgeCol, throat, pal.vein, open, k === 0 ? 0.3 : Math.sign(k) || 1, pal.spots, b.rnd);
      g.restore();
    }
    // stamens and pistil reach out once the tepals have parted
    const st = smooth(0.55, 1, open);
    if (st > 0) {
      for (let i = 0; i < 6; i++) {
        const a = rad(-28 + i * 11);
        const l = L * 0.72 * st * (0.92 + b.rnd[i] * 0.16);
        g.strokeStyle = '#d6dca8';
        g.lineWidth = 3;
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, a * l * 0.3, Math.cos(a) * l, Math.sin(a) * l); g.stroke();
        g.fillStyle = pal.anther;
        g.beginPath(); g.ellipse(Math.cos(a) * l, Math.sin(a) * l, 11, 4.5, a + Math.PI / 2, 0, Math.PI * 2); g.fill();
      }
      const pl = L * 0.82 * st;
      g.strokeStyle = '#cfe0a0';
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(pl, 0); g.stroke();
      g.fillStyle = '#86a83c';
      g.beginPath(); g.arc(pl, 0, 7, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  function leafShape(g, L, W, bend) {
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(L * 0.25, -W, L * 0.7, -W * 0.8 + bend * 0.5, L, bend);
    g.bezierCurveTo(L * 0.7, W * 0.8 + bend * 0.5, L * 0.25, W, 0, 0);
  }

  function drawRuscus(g, S) {
    for (const sp of S.ruscus) {
      const p = easeOut(prog(T, sp.start, 2.2));
      if (!p) continue;
      strokeCurve(g, sp.pts, 0, p, 4, '#4f7a34');
      for (const lf of sp.leaves) {
        const lp = easeOut(prog(p, lf.t - 0.04, 0.22));
        if (!lp) continue;
        const a = bez(sp.pts, lf.t);
        const [x, y] = sway(a[0], a[1]);
        g.save();
        g.translate(x, y);
        g.rotate(bezAngle(sp.pts, lf.t) + lf.side * rad(38));
        const L = lf.len * lp, W = lf.w * lp;
        leafShape(g, L, W, lf.side * L * 0.08);
        const grad = g.createLinearGradient(0, -W, L, W);
        grad.addColorStop(0, lf.tint > 0.5 ? '#356a2c' : '#2c5f30');
        grad.addColorStop(0.55, lf.tint > 0.5 ? '#5aa046' : '#4c9240');
        grad.addColorStop(1, '#3a7436');
        g.fillStyle = grad;
        g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.6)';
        g.lineWidth = 4;
        g.stroke();
        g.strokeStyle = 'rgba(150,190,110,0.5)';
        g.lineWidth = 2;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(L * 0.85, lf.side * L * 0.06); g.stroke();
        g.restore();
      }
    }
  }

  function drawGyp(g, S, front) {
    for (const c of S.gyp) {
      if (c.front !== front) continue;
      const p = prog(T, c.start, 3.2);
      if (!p) continue;
      strokeCurve(g, c.main, 0, easeOut(Math.min(1, p * 3)), 3, '#6b8a4a');
      const local = p * 3.2 - 0.6; // seconds since the branching began
      g.strokeStyle = '#6f8f50';
      for (const sg of c.segs) {
        const k = clamp((local - sg.t) / 0.25, 0, 1);
        if (!k) continue;
        const [x, y] = sway(sg.x, sg.y), [x2, y2] = sway(sg.x2, sg.y2);
        g.lineWidth = sg.w;
        g.beginPath(); g.moveTo(x, y); g.lineTo(lerp(x, x2, k), lerp(y, y2, k)); g.stroke();
      }
      for (const f of c.flowers) {
        const k = easeOut(clamp((local - f.t) / 0.5, 0, 1));
        if (!k) continue;
        const [x, y] = sway(f.x, f.y);
        const tw = 0.88 + 0.12 * Math.sin(T * 2.5 + f.x * 0.3);
        g.fillStyle = `rgba(252,250,244,${tw})`;
        for (let i = 0; i < f.puffs; i++) {
          g.beginPath();
          g.arc(x + (i - (f.puffs - 1) / 2) * f.s * 0.9, y - (i % 2) * f.s * 0.6, f.s * k, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
  }


  // ---------- Opsi 1: Exact Reference Bouquet (100% Persis + Animasi Smooth) ----------
  const REF_IMG = new Image();
  let refReady = false;
  REF_IMG.onload = () => { refReady = true; };
  REF_IMG.src = "data:image/webp;base64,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";

  const PALETTE_HUE = [0, 28, -32, 185, -18];

  // Partikel aura & pita kecil terbang di sekitar buket
  const AURA_RIBBONS = [];
  for (let i = 0; i < 14; i++) {
    AURA_RIBBONS.push({
      ang: (Math.PI * 2 * i) / 14,
      radX: 280 + (i % 4) * 58,
      radY: 260 + ((i + 2) % 4) * 55,
      spd: (i % 2 === 0 ? 1 : -1) * (0.28 + (i % 5) * 0.08),
      phase: i * 1.37,
      len: 26 + (i % 3) * 14,
      isRibbon: i % 2 === 0
    });
  }

  function drawScene(g, S, pal) {
    if (!refReady) return;

    const palIdx = PALETTES.indexOf(pal);
    const hueDeg = PALETTE_HUE[palIdx >= 0 ? palIdx % PALETTE_HUE.length : 0];

    const imgRatio = REF_IMG.width / REF_IMG.height;
    const drawH = 980;
    const drawW = drawH * imgRatio;
    const dx = (WORLD_W - drawW) / 2;
    const dy = 110;
    const cx = WORLD_W / 2;
    const cy = dy + drawH * 0.46;
    const waistY = dy + drawH * 0.67;
    const baseY = dy + drawH;

    // 1. Kurva easing super halus & saling terhubung
    const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const easeOutQuart = (x) => 1 - Math.pow(1 - x, 4);
    const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);

    // Fase 1: Tumbuh dari pangkal bawah ke atas, lalu mekar penuh
    const pGrow  = easeOutCubic(prog(T, 0.0, 1.35));    // Tumbuh ke atas
    const pBloom = easeOutQuart(prog(T, 0.45, 1.75));   // Kelopak melebar & mekar penuh
    // Fase 2: Kertas pembungkus buket melipat mulus dari kiri & kanan (tanpa potongan kotak)
    const pWrap  = easeInOutCubic(prog(T, 0.85, 1.65)); // Melipat membungkus pinggang
    const wrapFade = clamp(pWrap * 2.2, 0, 1) * (1 - easeInOutCubic(prog(T, 2.35, 0.95)));
    // Fase 3: Pita spiral 3D melingkar rapi & mengikat pinggang
    const pOrbit = easeInOutCubic(prog(T, 0.65, 2.75));
    const orbitFade = clamp(pOrbit * 3.0, 0, 1) * (1 - easeInOutCubic(prog(T, 3.05, 0.95)));

    // Goyangan sangat halus tertiup angin dari pangkal bawah
    const swayAng = Math.sin(T * 1.15) * 0.013 * pBloom;
    const scaleX = lerp(0.58, 1.0, pBloom);
    const scaleY = lerp(0.32, 1.0, pGrow);

    // 2. AURA LEMBUT DI SEKITAR BUKET (tetap di background)
    if (pGrow > 0.03) {
      g.save();
      const pulse = 0.78 + 0.22 * Math.sin(T * 2.1);
      const auraA = clamp(pGrow, 0, 1) * 0.30 * pulse;
      const auraGrad = g.createRadialGradient(cx, cy, 50, cx, cy, 480);
      auraGrad.addColorStop(0, `rgba(255, 175, 205, ${auraA.toFixed(3)})`);
      auraGrad.addColorStop(0.55, `rgba(255, 215, 165, ${(auraA * 0.52).toFixed(3)})`);
      auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = auraGrad;
      g.fillRect(0, 0, WORLD_W, WORLD_H);
      g.restore();
    }

    // Helper: Kertas pembungkus buket melengkung organik (melipat dari kiri & kanan lalu menyatu)
    const drawBouquetWrapFold = (isFront) => {
      if (wrapFade <= 0.01) return;
      g.save();
      g.globalAlpha = wrapFade * (isFront ? 0.72 : 0.45);
      const openAng = lerp(0.68, 0.0, pWrap);
      const spreadX = lerp(195, 0, pWrap);
      const dropY   = lerp(95, 0, pWrap);

      for (const side of [-1, 1]) {
        g.save();
        g.translate(cx + side * spreadX, waistY + dropY);
        g.rotate(side * openAng);

        const grad = g.createLinearGradient(0, -240, side * 190, 160);
        if (isFront) {
          grad.addColorStop(0, 'rgba(255, 232, 238, 0.88)');
          grad.addColorStop(0.65, 'rgba(242, 198, 212, 0.78)');
          grad.addColorStop(1, 'rgba(205, 145, 168, 0.65)');
        } else {
          grad.addColorStop(0, 'rgba(255, 218, 228, 0.65)');
          grad.addColorStop(1, 'rgba(180, 120, 145, 0.45)');
        }
        g.fillStyle = grad;
        g.beginPath();
        if (isFront) {
          // Lipatan kertas depan yang memeluk pinggang buket
          g.moveTo(0, 145);
          g.quadraticCurveTo(side * 65, 20, side * 215, -185);
          g.quadraticCurveTo(side * 125, -215, side * 24, -145);
          g.quadraticCurveTo(side * 12, -10, 0, 145);
        } else {
          // Kerah kertas belakang yang membingkai bunga
          g.moveTo(0, 110);
          g.quadraticCurveTo(side * 140, -60, side * 250, -255);
          g.quadraticCurveTo(side * 115, -295, 0, -220);
          g.closePath();
        }
        g.fill();
        g.restore();
      }
      g.restore();
    };

    // Helper: Pita pembungkus spiral 3D (melewati belakang & depan buket)
    const drawWrapRibbon = (isFront) => {
      if (orbitFade <= 0.01) return;
      g.save();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      const turns = 1.85;
      const headAngle = pOrbit * Math.PI * 2 * turns - Math.PI * 0.5;
      const trailLen = Math.PI * 1.15;
      const steps = 42;

      for (let s = 0; s < steps; s++) {
        const f0 = s / steps;
        const f1 = (s + 1) / steps;
        const a0 = headAngle - (1 - f0) * trailLen;
        const a1 = headAngle - (1 - f1) * trailLen;
        const zMid = Math.sin((a0 + a1) * 0.5);
        if (isFront ? zMid < 0 : zMid >= 0) continue;

        const rShrink = lerp(1.0, 0.34, easeInOutCubic(pOrbit));
        const radX0 = (360 * rShrink + (1 - f0) * 55);
        const radX1 = (360 * rShrink + (1 - f1) * 55);
        const radY0 = 92 * rShrink;
        const radY1 = 92 * rShrink;

        const yBase0 = lerp(cy - 90, waistY, clamp(pOrbit * 1.15 - (1 - f0) * 0.25, 0, 1));
        const yBase1 = lerp(cy - 90, waistY, clamp(pOrbit * 1.15 - (1 - f1) * 0.25, 0, 1));

        const x0 = cx + Math.cos(a0) * radX0;
        const y0 = yBase0 + Math.sin(a0) * radY0;
        const x1 = cx + Math.cos(a1) * radX1;
        const y1 = yBase1 + Math.sin(a1) * radY1;

        const alpha = orbitFade * Math.sin(f0 * Math.PI) * (isFront ? 0.92 : 0.45);
        g.strokeStyle = isFront
          ? `rgba(255, 170, 208, ${alpha.toFixed(3)})`
          : `rgba(255, 215, 175, ${alpha.toFixed(3)})`;
        g.lineWidth = lerp(8, 22, Math.sin(f0 * Math.PI)) * (isFront ? 1.0 : 0.78);
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      }
      g.restore();
    };

    g.save();
    g.translate(cx, baseY);
    g.rotate(swayAng);
    g.scale(scaleX, scaleY);
    g.translate(-cx, -baseY);

    // Lapisan belakang: kertas kerah belakang + spiral belakang
    drawBouquetWrapFold(false);
    drawWrapRibbon(false);

    // Pertajam gambar referensi agar hasil ASCII lebih detail & kontras
    if ('filter' in g) {
      g.filter = hueDeg !== 0
        ? `hue-rotate(${hueDeg}deg) contrast(1.22) saturate(1.14)`
        : 'contrast(1.22) saturate(1.14)';
    }

    // BUKET UTUH: tumbuh dari bawah ke atas & mekar penuh tanpa potongan kotak
    if (pGrow > 0.001) {
      g.save();
      g.globalAlpha = clamp(pGrow * 1.25, 0, 1);
      if (pBloom < 0.995) {
        const clipR = Math.hypot(drawW, drawH) * (0.35 + 0.75 * pBloom);
        const clipY = lerp(baseY - 60, cy, pGrow);
        g.beginPath();
        g.arc(cx, clipY, clipR, 0, Math.PI * 2);
        g.clip();
      }
      g.drawImage(REF_IMG, dx, dy, drawW, drawH);
      g.restore();
    }

    if ('filter' in g) g.filter = 'none';

    // Lapisan depan: lipatan kertas pembungkus depan + spiral pita pengikat depan
    drawBouquetWrapFold(true);
    drawWrapRibbon(true);

    g.restore();

    // 3. PITA KECIL & KILAU AURA TERBANG MELAYANG DI SEKITAR BUKET
    if (pBloom > 0.20) {
      const auraVis = clamp((pBloom - 0.20) / 0.80, 0, 1);
      g.save();
      for (let i = 0; i < AURA_RIBBONS.length; i++) {
        const rb = AURA_RIBBONS[i];
        const a = rb.ang + T * rb.spd;
        const px = cx + Math.cos(a) * rb.radX;
        const py = (dy + drawH * 0.46) + Math.sin(a) * rb.radY + Math.sin(T * 1.9 + rb.phase) * 18;
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(T * 2.6 + rb.phase));
        g.globalAlpha = auraVis * tw * 0.82;

        if (rb.isRibbon) {
          const rot = a + Math.sin(T * 2.2 + rb.phase) * 0.45;
          g.save();
          g.translate(px, py);
          g.rotate(rot);
          g.strokeStyle = i % 4 === 0 ? '#ff9ec4' : '#ffd89b';
          g.lineWidth = 6;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(-rb.len * 0.5, 0);
          g.quadraticCurveTo(0, -10, rb.len * 0.5, 3);
          g.stroke();
          g.restore();
        } else {
          g.fillStyle = '#fff3d6';
          g.beginPath();
          g.arc(px, py, 6.5, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
    }
  }

  // ---------- ascii renderer ----------
  const screen = document.getElementById('screen');
  const sctx = screen.getContext('2d');
  const off = document.createElement('canvas');
  const octx = off.getContext('2d', { willReadFrequently: true });

  let cols = 0, rows = 0, cellW = 0, cellH = 0, fontSize = 0, dpr = 1;
  const styleCache = new Map();
  function style(r, g, b) {
    const key = (r << 16) | (g << 8) | b;
    let s = styleCache.get(key);
    if (!s) { s = `rgb(${r},${g},${b})`; styleCache.set(key, s); }
    return s;
  }


  // ---------- ASCII greeting text (muncul setelah bunga mekar penuh) ----------
  const TEXT_START = 13.8;     // detik mulai mengetik (setelah semua bunga mekar)
  const CHAR_INTERVAL = 0.11;  // kecepatan mengetik per huruf (detik), serasi dgn tempo bunga
  const LINE_PAUSE = 0.42;     // jeda alami sebelum mengetik baris nama
  const CHAR_BLOOM = 0.24;     // durasi tiap huruf muncul halus melalui densitas ASCII

  const FONT_7 = {
    " ": ["   ", "   ", "   ", "   ", "   ", "   ", "   "],
    ",": ["  ", "  ", "  ", "  ", "  ", "##", "# "],
    ".": ["  ", "  ", "  ", "  ", "  ", "##", "  "],
    "!": ["##", "##", "##", "##", "  ", "##", "  "],
    "?": [" ### ", "## ##", "   ##", "  ## ", "     ", "  ## ", "     "],
    "-": ["    ", "    ", "    ", "####", "    ", "    ", "    "],
    "_": ["     ", "     ", "     ", "     ", "     ", "#####", "     "],
    "'": ["##", "##", "# ", "  ", "  ", "  ", "  "],
    "\"": ["## ##", "## ##", "#  # ", "     ", "     ", "     ", "     "],
    ":": ["  ", "  ", "##", "  ", "  ", "##", "  "],
    ";": ["  ", "  ", "##", "  ", "  ", "##", "# "],
    "/": ["    #", "   # ", "  #  ", " #   ", "#    ", "#    ", "     "],
    "(": ["  ##", " #  ", "#   ", "#   ", " #  ", "  ##", "    "],
    ")": ["##  ", "  # ", "   #", "   #", "  # ", "##  ", "    "],
    "&": [" ###  ", "## ## ", " ###  ", "## ## ", "##  # ", " ### #", "      "],
    "+": ["     ", "  #  ", "  #  ", "#####", "  #  ", "  #  ", "     "],
    "\u2665": [" ## ## ", "#######", "#######", " ##### ", "  ###  ", "   #   ", "       "],
    "A": ["  ##  ", " #### ", "##  ##", "######", "##  ##", "##  ##", "      "],
    "B": ["##### ", "##  ##", "##### ", "##  ##", "##  ##", "##### ", "      "],
    "C": [" #### ", "##  ##", "##    ", "##    ", "##  ##", " #### ", "      "],
    "D": ["##### ", "##  ##", "##  ##", "##  ##", "##  ##", "##### ", "      "],
    "E": ["######", "##    ", "##### ", "##    ", "##    ", "######", "      "],
    "F": ["######", "##    ", "##### ", "##    ", "##    ", "##    ", "      "],
    "G": [" #### ", "##  ##", "##    ", "## ###", "##  ##", " #####", "      "],
    "H": ["##  ##", "##  ##", "######", "##  ##", "##  ##", "##  ##", "      "],
    "I": ["####", " ## ", " ## ", " ## ", " ## ", "####", "    "],
    "J": ["  ####", "    ##", "    ##", "    ##", "##  ##", " #### ", "      "],
    "K": ["##  ##", "## ## ", "####  ", "## ## ", "##  ##", "##  ##", "      "],
    "L": ["##    ", "##    ", "##    ", "##    ", "##    ", "######", "      "],
    "M": ["##   ##", "### ###", "#######", "## # ##", "##   ##", "##   ##", "       "],
    "N": ["##  ##", "### ##", "######", "## ###", "##  ##", "##  ##", "      "],
    "O": [" #### ", "##  ##", "##  ##", "##  ##", "##  ##", " #### ", "      "],
    "P": ["##### ", "##  ##", "##  ##", "##### ", "##    ", "##    ", "      "],
    "Q": [" #### ", "##  ##", "##  ##", "##  ##", "## ###", " #####", "     #"],
    "R": ["##### ", "##  ##", "##  ##", "##### ", "## ## ", "##  ##", "      "],
    "S": [" #### ", "##  ##", " ###  ", "   ###", "##  ##", " #### ", "      "],
    "T": ["######", "  ##  ", "  ##  ", "  ##  ", "  ##  ", "  ##  ", "      "],
    "U": ["##  ##", "##  ##", "##  ##", "##  ##", "##  ##", " #### ", "      "],
    "V": ["##  ##", "##  ##", "##  ##", "##  ##", " #### ", "  ##  ", "      "],
    "W": ["##   ##", "##   ##", "## # ##", "#######", "### ###", "##   ##", "       "],
    "X": ["##  ##", " #### ", "  ##  ", "  ##  ", " #### ", "##  ##", "      "],
    "Y": ["##  ##", "##  ##", " #### ", "  ##  ", "  ##  ", "  ##  ", "      "],
    "Z": ["######", "   ## ", "  ##  ", " ##   ", "##    ", "######", "      "],
    "a": ["     ", " ####", "   ##", " ####", "## ##", " ####", "     "],
    "b": ["##   ", "##   ", "#### ", "## ##", "## ##", "#### ", "     "],
    "c": ["     ", " ####", "##   ", "##   ", "##   ", " ####", "     "],
    "d": ["   ##", "   ##", " ####", "## ##", "## ##", " ####", "     "],
    "e": ["     ", " ### ", "## ##", "#####", "##   ", " ####", "     "],
    "f": ["  ###", " ##  ", "#### ", " ##  ", " ##  ", " ##  ", "     "],
    "g": ["     ", " ####", "## ##", "## ##", " ####", "   ##", "#### "],
    "h": ["##   ", "##   ", "#### ", "## ##", "## ##", "## ##", "     "],
    "i": ["##", "  ", "##", "##", "##", "##", "  "],
    "j": ["  ##", "    ", "  ##", "  ##", "  ##", "  ##", "### "],
    "k": ["##   ", "##  #", "## # ", "###  ", "## # ", "##  #", "     "],
    "l": ["## ", "## ", "## ", "## ", "## ", " ##", "   "],
    "m": ["       ", "### ## ", "#######", "## # ##", "## # ##", "##   ##", "       "],
    "n": ["     ", "#### ", "## ##", "## ##", "## ##", "## ##", "     "],
    "o": ["     ", " ### ", "## ##", "## ##", "## ##", " ### ", "     "],
    "p": ["     ", "#### ", "## ##", "## ##", "#### ", "##   ", "##   "],
    "q": ["     ", " ####", "## ##", "## ##", " ####", "   ##", "   ##"],
    "r": ["     ", "## ##", "###  ", "##   ", "##   ", "##   ", "     "],
    "s": ["     ", " ####", "##   ", " ### ", "   ##", "#### ", "     "],
    "t": [" ## ", " ## ", "####", " ## ", " ## ", "  ##", "    "],
    "u": ["     ", "## ##", "## ##", "## ##", "## ##", " ####", "     "],
    "v": ["     ", "## ##", "## ##", "## ##", " ### ", "  #  ", "     "],
    "w": ["       ", "##   ##", "## # ##", "## # ##", "#######", " ## ## ", "       "],
    "x": ["     ", "## ##", " ### ", "  #  ", " ### ", "## ##", "     "],
    "y": ["     ", "## ##", "## ##", "## ##", " ####", "   ##", "#### "],
    "z": ["     ", "#####", "   # ", "  #  ", " #   ", "#####", "     "],
    "0": [" #### ", "##  ##", "## ###", "### ##", "##  ##", " #### ", "      "],
    "1": [" ## ", "### ", " ## ", " ## ", " ## ", "####", "    "],
    "2": [" #### ", "##  ##", "   ## ", "  ##  ", " ##   ", "######", "      "],
    "3": [" #### ", "##  ##", "  ### ", "    ##", "##  ##", " #### ", "      "],
    "4": ["   ## ", "  ### ", " # ## ", "######", "   ## ", "   ## ", "      "],
    "5": ["######", "##    ", "##### ", "    ##", "##  ##", " #### ", "      "],
    "6": [" #### ", "##    ", "##### ", "##  ##", "##  ##", " #### ", "      "],
    "7": ["######", "    ##", "   ## ", "  ##  ", " ##   ", " ##   ", "      "],
    "8": [" #### ", "##  ##", " #### ", "##  ##", "##  ##", " #### ", "      "],
    "9": [" #### ", "##  ##", "##  ##", " #####", "    ##", " #### ", "      "]
  };

  const bd = window.BIRTHDAY_DATA || {};
  const greetingCfg = window.UCAPAN_ULTAH || {};
  const qParams = new URLSearchParams(location.search);
  const greetingText = (typeof bd.ucapan === 'string' && bd.ucapan.trim())
    ? bd.ucapan.trim()
    : ((typeof greetingCfg.ucapan === 'string' && greetingCfg.ucapan.trim())
      ? greetingCfg.ucapan.trim()
      : 'Selamat Ulang Tahun,');
  const greetingName = qParams.has('n')
    ? qParams.get('n').trim()
    : ((typeof bd.nama === 'string' && bd.nama.trim())
      ? bd.nama.trim()
      : ((typeof greetingCfg.nama === 'string' && greetingCfg.nama.trim()) ? greetingCfg.nama.trim() : 'Nama Kamu'));

  function glyphOf(ch) {
    return FONT_7[ch] || FONT_7[ch.toUpperCase()] || FONT_7['?'];
  }

  function linePixelWidth(str) {
    if (!str) return 0;
    let w = 0;
    for (let i = 0; i < str.length; i++) {
      w += glyphOf(str[i])[0].length + (i < str.length - 1 ? 1 : 0);
    }
    return w;
  }

  function wrapAsciiLine(str, maxCols) {
    const words = str.trim().split(/\s+/).filter(Boolean);
    const out = [];
    let cur = '';
    for (const word of words) {
      const cand = cur ? `${cur} ${word}` : word;
      if (linePixelWidth(cand) <= maxCols) {
        cur = cand;
      } else {
        if (cur) out.push(cur);
        if (linePixelWidth(word) <= maxCols) {
          cur = word;
        } else {
          let part = '';
          for (const ch of word) {
            if (linePixelWidth(part + ch) <= maxCols) {
              part += ch;
            } else {
              if (part) out.push(part);
              part = ch;
            }
          }
          cur = part;
        }
      }
    }
    if (cur) out.push(cur);
    return out;
  }

  function buildGreetingLayout(maxCols) {
    const lines = [];
    const l1 = wrapAsciiLine(greetingText, maxCols);
    const l2 = wrapAsciiLine(greetingName, maxCols);
    let tCursor = TEXT_START;
    for (const text of l1) {
      lines.push({ text, isName: false, startT: tCursor, width: linePixelWidth(text) });
      tCursor += text.length * CHAR_INTERVAL;
    }
    if (l1.length && l2.length) tCursor += LINE_PAUSE;
    for (const text of l2) {
      lines.push({ text, isName: true, startT: tCursor, width: linePixelWidth(text) });
      tCursor += text.length * CHAR_INTERVAL;
    }
    return { lines, endT: tCursor };
  }

  function drawAsciiGreeting(g, layout, startRow, pal) {
    if (T < TEXT_START || !layout.lines.length) return;
    const basePetal = Array.isArray(pal.petal) ? pal.petal[pal.petal.length - 1] : pal.petal;
    const topGreet = pal.edge || '#fff4f7';
    const botGreet = mix(basePetal, '#ffffff', 0.25);
    const topName = '#ffffff';
    const botName = basePetal;

    let activeCursor = null;

    for (let li = 0; li < layout.lines.length; li++) {
      const ln = layout.lines[li];
      const ry = startRow + li * 9;
      let cx = Math.floor((cols - ln.width) / 2);

      for (let ci = 0; ci < ln.text.length; ci++) {
        const ch = ln.text[ci];
        const gl = glyphOf(ch);
        const gw = gl[0].length;
        const charStart = ln.startT + ci * CHAR_INTERVAL;
        const p = easeOut(prog(T, charStart, CHAR_BLOOM));

        if (p > 0) {
          const cTop = ln.isName ? topName : topGreet;
          const cBot = ln.isName ? botName : botGreet;
          for (let r = 0; r < 7; r++) {
            const tv = r / 6;
            const col = mix(cTop, cBot, tv);
            const [cr, cg, cb] = rgbOf(col);
            // efek muncul halus mengikuti densitas karakter ASCII
            const shade = p * (1 - 0.14 * tv);
            g.fillStyle = `rgb(${Math.round(cr * shade)},${Math.round(cg * shade)},${Math.round(cb * shade)})`;
            for (let c = 0; c < gw; c++) {
              if (gl[r][c] === '#') {
                g.fillRect(cx + c, ry + r, 1, 1);
              }
            }
          }
        }

        if (T >= charStart && T < charStart + CHAR_INTERVAL) {
          activeCursor = { x: cx + gw + 1, y: ry };
        }
        cx += gw + 1;
      }

      // Posisi kursor saat jeda antar baris atau setelah selesai mengetik
      if (!activeCursor && T >= ln.startT + ln.text.length * CHAR_INTERVAL) {
        activeCursor = { x: cx + 1, y: ry };
      }
    }

    // Kursor ketik ASCII berkedip halus
    if (activeCursor) {
      const finished = T >= layout.endT;
      const blink = finished
        ? (Math.sin((T - layout.endT) * 4.5) > 0 ? 0.85 : 0)
        : 0.95;
      if (blink > 0) {
        const [cr, cg, cb] = rgbOf(topGreet);
        g.fillStyle = `rgb(${Math.round(cr * blink)},${Math.round(cg * blink)},${Math.round(cb * blink)})`;
        g.fillRect(activeCursor.x, activeCursor.y, 2, 6);
      }
    }
  }

  let greetingLayout = { lines: [], endT: TEXT_START };

  function resize() {
    const isMob = window.innerWidth < 768;
    dpr = Math.min(window.devicePixelRatio || 1, isMob ? 1.5 : 2);
    const w = window.innerWidth, h = window.innerHeight;
    fontSize = clamp(Math.floor(Math.min(w / 115, h / 102)), 5, 10);
    sctx.font = `bold ${fontSize}px Menlo, Consolas, "DejaVu Sans Mono", monospace`;
    cellW = sctx.measureText('M').width || fontSize * 0.6;
    cellH = fontSize;
    screen.width = Math.floor(w * dpr);
    screen.height = Math.floor(h * dpr);
    cols = Math.ceil(w / cellW);
    rows = Math.ceil(h / cellH);
    off.width = cols;
    off.height = rows;
    greetingLayout = buildGreetingLayout(Math.max(20, cols - 8));
  }


  // ---------- festive background fireworks & fireflies ----------
  const fwParticles = [];
  const fireflies = [];
  let nextFwTime = 0.6;
  const FW_COLORS = ['#ff7aa8', '#ffd166', '#a8e6cf', '#90caf9', '#f4a261', '#e0aaff', '#ffffff'];

  function initFireflies(w, h) {
    fireflies.length = 0;
    const count = Math.min(28, Math.max(14, Math.floor((w * h) / 22000)));
    for (let i = 0; i < count; i++) {
      fireflies.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.1 + Math.random() * 1.8,
        vx: (Math.random() - 0.5) * 14,
        vy: -6 - Math.random() * 12,
        phase: Math.random() * Math.PI * 2,
        speed: 1.5 + Math.random() * 2.2,
        color: FW_COLORS[i % FW_COLORS.length]
      });
    }
  }

  function spawnFirework(w, h) {
    if (fwParticles.length > 340) return;
    const side = Math.random();
    let cx, cy;
    if (side < 0.32) {
      cx = w * (0.08 + Math.random() * 0.26);
      cy = h * (0.10 + Math.random() * 0.44);
    } else if (side < 0.64) {
      cx = w * (0.66 + Math.random() * 0.26);
      cy = h * (0.10 + Math.random() * 0.44);
    } else {
      cx = w * (0.20 + Math.random() * 0.60);
      cy = h * (0.06 + Math.random() * 0.28);
    }
    const baseColor = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
    const accentColor = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
    const isMobFw = w < 768;
    const count = isMobFw ? (24 + Math.floor(Math.random() * 12)) : (34 + Math.floor(Math.random() * 18));
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16;
      const ring = i % 3 === 0 ? 0.55 : 1.0;
      const spd = (36 + Math.random() * 88) * ring;
      fwParticles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0,
        maxLife: 1.15 + Math.random() * 0.95,
        size: 1.6 + Math.random() * 2.0,
        color: Math.random() < 0.20 ? '#ffffff' : (Math.random() < 0.32 ? accentColor : baseColor)
      });
    }
  }

  function drawFestiveBg(dt, w, h) {
    if (!fireflies.length && w > 0 && h > 0) initFireflies(w, h);
    if (T >= nextFwTime) {
      spawnFirework(w, h);
      if (Math.random() < 0.65) spawnFirework(w, h);
      nextFwTime = T + 0.42 + Math.random() * 0.52;
    }

    sctx.save();
    // Drifting fireflies
    for (let i = 0; i < fireflies.length; i++) {
      const f = fireflies[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.y < -10) { f.y = h + 10; f.x = Math.random() * w; }
      if (f.x < -10) f.x = w + 10;
      if (f.x > w + 10) f.x = -10;
      const alpha = 0.22 + 0.45 * (0.5 + 0.5 * Math.sin(T * f.speed + f.phase));
      sctx.globalAlpha = alpha;
      sctx.fillStyle = f.color;
      sctx.beginPath();
      sctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      sctx.fill();
    }

    // Fireworks particles
    for (let i = fwParticles.length - 1; i >= 0; i--) {
      const p = fwParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        fwParticles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 42 * dt; // gentle gravity
      p.vx *= 0.982;
      p.vy *= 0.982;
      const k = 1 - p.life / p.maxLife;
      sctx.globalAlpha = Math.max(0, k * 0.82);
      sctx.fillStyle = p.color;
      sctx.beginPath();
      sctx.arc(p.x, p.y, p.size * (0.45 + 0.55 * k), 0, Math.PI * 2);
      sctx.fill();
    }
    sctx.restore();
  }

  function render(S, pal) {
    // paint the scene into the low-res buffer, correcting for tall character cells
    const aspect = cellH / cellW;
    const lineCount = greetingLayout.lines.length;
    const textRows = lineCount ? (lineCount * 7 + (lineCount - 1) * 2) : 0;
    const gapRows = lineCount ? 2 : 0;
    const topPadRows = Math.max(3, Math.ceil(52 / cellH));    // ruang aman tombol ikon di atas
    const botPadRows = Math.max(10, Math.ceil(132 / cellH));  // ruang aman tombol scroll di bawah agar tidak tenggelam
    const availFlowerRows = Math.max(34, rows - textRows - gapRows - topPadRows - botPadRows);
    const sx = Math.min(cols / WORLD_W, (availFlowerRows * aspect) / WORLD_H) * 0.92;
    const flowerRows = (WORLD_H * sx) / aspect;
    const totalRows = flowerRows + gapRows + textRows;
    const freeRows = Math.max(0, rows - topPadRows - botPadRows - totalRows);
    const topOffset = topPadRows + freeRows * 0.22;

    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.fillStyle = '#000';
    octx.fillRect(0, 0, cols, rows);
    octx.setTransform(sx, 0, 0, sx / aspect, (cols - WORLD_W * sx) / 2, topOffset);

    drawScene(octx, S, pal);

    // gambar teks ucapan ASCII pada kanvas yang sama agar ikut glow & shimmer
    octx.setTransform(1, 0, 0, 1, 0, 0);
    const textStartRow = Math.round(topOffset + flowerRows + gapRows);
    drawAsciiGreeting(octx, greetingLayout, textStartRow, pal);

    const data = octx.getImageData(0, 0, cols, rows).data;
    const viewW = screen.width / dpr;
    const viewH = screen.height / dpr;
    const gridOffsetX = (viewW - cols * cellW) / 2;
    const bouquetCenterX = viewW / 2;
    const bouquetCenterY = (topOffset + flowerRows * 0.48) * cellH;

    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.clearRect(0, 0, viewW, viewH);
    drawFestiveBg(1 / FPS, viewW, viewH);

    // AURA BERCAHAYA NYATA DI BELAKANG BUKET (jelas terlihat & ringan di GPU)
    const auraVisScreen = clamp(T / 1.4, 0, 1);
    if (auraVisScreen > 0.02) {
      sctx.save();
      sctx.globalCompositeOperation = 'lighter';
      const pulse = 0.82 + 0.18 * Math.sin(T * 2.0);
      const auraR = Math.min(viewW, viewH) * 0.44;
      const gAura = sctx.createRadialGradient(bouquetCenterX, bouquetCenterY, auraR * 0.08, bouquetCenterX, bouquetCenterY, auraR);
      gAura.addColorStop(0, `rgba(255, 165, 205, ${(0.34 * auraVisScreen * pulse).toFixed(3)})`);
      gAura.addColorStop(0.45, `rgba(255, 210, 155, ${(0.18 * auraVisScreen * pulse).toFixed(3)})`);
      gAura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      sctx.fillStyle = gAura;
      sctx.beginPath();
      sctx.arc(bouquetCenterX, bouquetCenterY, auraR, 0, Math.PI * 2);
      sctx.fill();

      // Partikel & pita aura bercahaya mengorbit halus di sekitar buket
      for (let i = 0; i < AURA_RIBBONS.length; i++) {
        const rb = AURA_RIBBONS[i];
        const a = rb.ang + T * rb.spd;
        const rx = (rb.radX / WORLD_W) * Math.min(viewW, viewH) * 0.92;
        const ry = (rb.radY / WORLD_H) * Math.min(viewW, viewH) * 0.86;
        const px = bouquetCenterX + Math.cos(a) * rx;
        const py = bouquetCenterY + Math.sin(a) * ry + Math.sin(T * 1.8 + rb.phase) * 7;
        const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(T * 2.5 + rb.phase));
        sctx.globalAlpha = auraVisScreen * tw * 0.72;
        if (rb.isRibbon) {
          sctx.save();
          sctx.translate(px, py);
          sctx.rotate(a + Math.sin(T * 2.1 + rb.phase) * 0.4);
          sctx.strokeStyle = i % 4 === 0 ? '#ff9ec8' : '#ffd89b';
          sctx.lineWidth = 2.2;
          sctx.lineCap = 'round';
          sctx.beginPath();
          sctx.moveTo(-7, 0);
          sctx.quadraticCurveTo(0, -4, 7, 1.5);
          sctx.stroke();
          sctx.restore();
        } else {
          sctx.fillStyle = '#fff2cc';
          sctx.beginPath();
          sctx.arc(px, py, 2.4, 0, Math.PI * 2);
          sctx.fill();
        }
      }
      sctx.restore();
    }

    // soft glow tipis di bawah karakter agar huruf ASCII tetap tajam & tidak buram
    sctx.save();
    const isMobScreen = window.innerWidth < 768;
    sctx.globalAlpha = isMobScreen ? 0.16 : 0.22;
    if (!isMobScreen) sctx.filter = `blur(${Math.max(1, Math.round(cellH * 0.22))}px)`;
    sctx.imageSmoothingEnabled = true;
    sctx.drawImage(off, gridOffsetX, 0, cols * cellW, rows * cellH);
    sctx.restore();
    sctx.textBaseline = 'top';
    const n = RAMP.length - 1;
    const flick = Math.floor(T * 8);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const m = Math.max(r, g, b);
        if (m < 18) continue;
        const v = m / 255;
        // a little shimmer so the glyphs feel alive
        const h = ((x * 73856093) ^ (y * 19349663) ^ (flick * 83492791)) >>> 0;
        const j = h % 7 === 0 ? (h & 8 ? 1 : -1) : 0;
        const idx = clamp(Math.round(Math.pow(v, 0.82) * n) + j, 1, n);
        const k = Math.min(1.25, (40 + 215 * v) / m);
        sctx.fillStyle = style(Math.min(255, (r * k) | 0) & 0xf8, Math.min(255, (g * k) | 0) & 0xf8, Math.min(255, (b * k) | 0) & 0xf8);
        sctx.fillText(RAMP[idx], gridOffsetX + x * cellW, y * cellH);
      }
    }
  }

  // ---------- loop & external controller ----------
  const S = buildScene();
  let palette = 0;
  let t0 = performance.now();
  let last = 0;
  let started = false;
  let paused = true;
  let pauseElapsed = 0;
  let typedNotified = false;
  let rafId = 0;

  function frame(now) {
    if (paused) { rafId = 0; return; }
    rafId = requestAnimationFrame(frame);
    if (document.hidden) return;
    const targetFps = window.innerWidth < 768 ? 24 : FPS;
    if (now - last < 1000 / targetFps) return;
    last = now;
    T = (now - t0) / 1000;
    render(S, PALETTES[palette]);
    if (!typedNotified && greetingLayout.endT > TEXT_START && T >= greetingLayout.endT + 0.35) {
      typedNotified = true;
      window.dispatchEvent(new CustomEvent('bouquet:typed'));
    }
  }

  function start(offsetSec = 0) {
    started = true;
    paused = false;
    typedNotified = false;
    nextFwTime = offsetSec + 0.5;
    fwParticles.length = 0;
    fireflies.length = 0;
    resize();
    t0 = performance.now() - offsetSec * 1000;
    last = 0;
    if (!rafId) rafId = requestAnimationFrame(frame);
  }

  function pause() {
    if (paused) return;
    paused = true;
    pauseElapsed = performance.now() - t0;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }

  function resume() {
    if (!started || !paused) return;
    paused = false;
    t0 = performance.now() - pauseElapsed;
    last = 0;
    if (!rafId) rafId = requestAnimationFrame(frame);
  }

  function replay() {
    start(0);
  }

  function nextPalette() {
    palette = (palette + 1) % PALETTES.length;
    if (started) render(S, PALETTES[palette]);
    return palette;
  }

  window.addEventListener('resize', () => {
    resize();
    if (started) render(S, PALETTES[palette]);
  });

  window.addEventListener('keydown', (e) => {
    if (!started) return;
    if (e.key === 'r' || e.key === 'R') replay();
    if (e.key === 'p' || e.key === 'P' || e.key === 'c' || e.key === 'C') nextPalette();
  });

  const q = new URLSearchParams(location.search);
  if (q.has('p')) palette = clamp(+q.get('p') | 0, 0, PALETTES.length - 1);

  window.AsciiBouquet = { start, pause, resume, replay, nextPalette };
  resize();
  if (q.has('t')) {
    start(+q.get('t') || 0);
  }
})();
