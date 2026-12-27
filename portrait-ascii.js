// True-Color ASCII Portrait Engine (static images + animated GIFs up to 20s, all browsers)
(() => {
  'use strict';

  const PORTRAIT_RAMP = " .'`^\",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";
  const MAX_GIF_MS = 20000;

  function parseGifDurationsMs(buffer) {
    const bytes = new Uint8Array(buffer);
    if (bytes.length < 13 || bytes[0] !== 0x47 || bytes[1] !== 0x49 || bytes[2] !== 0x46) return [];

    let pos = 10;
    const packed = bytes[pos];
    pos += 3;
    if (packed & 0x80) pos += 3 * (1 << ((packed & 0x07) + 1));

    const durations = [];
    let currentDelay = 100;

    while (pos < bytes.length) {
      const blockId = bytes[pos++];
      if (blockId === 0x3b) break;
      if (blockId === 0x21) {
        if (pos >= bytes.length) break;
        const label = bytes[pos++];
        if (label === 0xf9 && pos + 5 < bytes.length) {
          const blockSize = bytes[pos++];
          if (blockSize === 4) {
            const delayCs = bytes[pos + 1] | (bytes[pos + 2] << 8);
            currentDelay = delayCs <= 1 ? 100 : delayCs * 10;
          }
          pos += blockSize;
          if (pos < bytes.length && bytes[pos] === 0x00) pos++;
        } else {
          while (pos < bytes.length) {
            const subLen = bytes[pos++];
            if (subLen === 0) break;
            pos += subLen;
          }
        }
      } else if (blockId === 0x2c) {
        if (pos + 9 > bytes.length) break;
        const imgPacked = bytes[pos + 8];
        pos += 9;
        if (imgPacked & 0x80) pos += 3 * (1 << ((imgPacked & 0x07) + 1));
        if (pos >= bytes.length) break;
        pos++;
        while (pos < bytes.length) {
          const subLen = bytes[pos++];
          if (subLen === 0) break;
          pos += subLen;
        }
        durations.push(currentDelay);
        currentDelay = 100;
      } else {
        break;
      }
    }
    return durations;
  }

  class PortraitAsciiEngine {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.cols = options.cols || 84;
      this.rows = options.rows || 68;
      this.cellW = options.cellW || 6.4;
      this.cellH = options.cellH || 9.0;
      this.cw = Math.round(this.cols * this.cellW);
      this.ch = Math.round(this.rows * this.cellH);
      this.asciiBlend = options.asciiBlend ?? 0.82;
      this.ready = false;
      this.hasError = false;
      this.revealTime = 0;
      this._loadToken = 0;

      this._gifDecoder = null;
      this._gifDurations = [];
      this._gifFrameCount = 0;
      this._gifFrameIdx = 0;
      this._gifAccumMs = 0;
      this._gifDecoding = false;
      this._liveGifImg = null;
      this._liveGifAccumMs = 0;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.dpr = dpr;
      canvas.width = this.cw * dpr;
      canvas.height = this.ch * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      this.asciiCanvas = document.createElement('canvas');
      this.asciiCanvas.width = this.cw * dpr;
      this.asciiCanvas.height = this.ch * dpr;
      this.asciiCtx = this.asciiCanvas.getContext('2d', { alpha: false });
      this.asciiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      this.photoCanvas = document.createElement('canvas');
      this.photoCanvas.width = this.cw * dpr;
      this.photoCanvas.height = this.ch * dpr;
      this.photoCtx = this.photoCanvas.getContext('2d', { alpha: false });
      this.photoCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      this.sampler = document.createElement('canvas');
      this.sampler.width = this.cols;
      this.sampler.height = this.rows;
      this.samplerCtx = this.sampler.getContext('2d', { willReadFrequently: true });

      let seed = 987654;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      this.sparkles = [];
      for (let i = 0; i < 34; i++) {
        this.sparkles.push({
          x: (0.1 + rand() * 0.8) * this.cw,
          y: (0.08 + rand() * 0.84) * this.ch,
          phase: rand() * Math.PI * 2,
          speed: 1.5 + rand() * 2.4,
          size: 1.6 + rand() * 2.4,
          color: rand() > 0.45 ? '#ffd68a' : '#ff99bb'
        });
      }

      this.petals = [];
      for (let i = 0; i < 14; i++) {
        this.petals.push({
          x: rand() * this.cw,
          y: rand() * this.ch,
          vx: -10 + rand() * 22,
          vy: 14 + rand() * 22,
          phase: rand() * Math.PI * 2,
          ch: rand() > 0.65 ? '♥' : '✿',
          color: rand() > 0.5 ? '#ff7597' : '#ffbe76'
        });
      }
    }

    _disposeGif() {
      if (this._gifDecoder) {
        try { this._gifDecoder.close(); } catch {}
        this._gifDecoder = null;
      }
      if (this._liveGifImg && this._liveGifImg.parentNode) {
        try { this._liveGifImg.parentNode.removeChild(this._liveGifImg); } catch {}
      }
      this._liveGifImg = null;
      this._gifDurations = [];
      this._gifFrameCount = 0;
      this._gifFrameIdx = 0;
      this._gifAccumMs = 0;
      this._liveGifAccumMs = 0;
      this._gifDecoding = false;
    }

    async loadImageSource(src) {
      const token = ++this._loadToken;
      this._disposeGif();
      this.ready = false;
      this.hasError = false;

      if (!src) {
        this.hasError = true;
        return false;
      }

      const isGifUrl = /\.gif(\?|#|$)/i.test(src) || /^data:image\/gif/i.test(src);
      if (isGifUrl && typeof window.ImageDecoder === 'function') {
        try {
          const ok = await this._loadAnimatedGif(src, token);
          if (token !== this._loadToken) return false;
          if (ok) return true;
        } catch {
          if (token !== this._loadToken) return false;
        }
      }

      return new Promise((resolve) => {
        const img = new Image();
        // Only set crossOrigin for external URLs; avoid breaking local/relative loads
        if (/^https?:\/\//i.test(src) && !src.startsWith(location.origin)) {
          img.crossOrigin = 'anonymous';
        }
        img.onload = () => {
          if (token !== this._loadToken) { resolve(false); return; }
          try {
            this._bake(img);
            this.ready = true;
            this.revealTime = 0;
            // Fallback live GIF animation for browsers without ImageDecoder
            if (isGifUrl) {
              img.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:2px;height:2px;opacity:0.01;pointer-events:none;';
              document.body.appendChild(img);
              this._liveGifImg = img;
            }
            resolve(true);
          } catch {
            this.hasError = true;
            resolve(false);
          }
        };
        img.onerror = () => {
          if (token !== this._loadToken) { resolve(false); return; }
          this.hasError = true;
          resolve(false);
        };
        img.src = src;
      });
    }

    async _loadAnimatedGif(src, token) {
      const res = await fetch(src, { cache: 'no-cache' });
      if (!res.ok) return false;
      const buf = await res.arrayBuffer();
      if (token !== this._loadToken) return false;

      const rawDurations = parseGifDurationsMs(buf);
      const decoder = new window.ImageDecoder({ data: buf, type: 'image/gif' });
      await decoder.tracks.ready;
      if (token !== this._loadToken) {
        try { decoder.close(); } catch {}
        return false;
      }

      const track = decoder.tracks.selectedTrack;
      const totalFrames = track ? track.frameCount : 1;

      if (totalFrames <= 1) {
        const decoded = await decoder.decode({ frameIndex: 0 });
        try {
          if (token === this._loadToken) {
            this._bake(decoded.image);
            this.ready = true;
            this.revealTime = 0;
          }
        } finally {
          decoded.image.close();
          try { decoder.close(); } catch {}
        }
        return true;
      }

      const cappedDurations = [];
      let sumMs = 0;
      for (let i = 0; i < totalFrames; i++) {
        const d = rawDurations[i] || 100;
        if (sumMs + d > MAX_GIF_MS && cappedDurations.length > 0) break;
        cappedDurations.push(d);
        sumMs += d;
      }

      this._gifDecoder = decoder;
      this._gifDurations = cappedDurations;
      this._gifFrameCount = cappedDurations.length;
      this._gifFrameIdx = 0;
      this._gifAccumMs = 0;

      const first = await decoder.decode({ frameIndex: 0 });
      try {
        if (token !== this._loadToken) return false;
        this._bake(first.image);
        this.ready = true;
        this.revealTime = 0;
      } finally {
        first.image.close();
      }
      return true;
    }

    _stepGif(dt) {
      if (this._gifDecoder && this._gifFrameCount > 1 && !this._gifDecoding) {
        this._gifAccumMs += dt * 1000;
        const curDur = this._gifDurations[this._gifFrameIdx] || 100;
        if (this._gifAccumMs < curDur) return;

        while (this._gifAccumMs >= (this._gifDurations[this._gifFrameIdx] || 100)) {
          this._gifAccumMs -= (this._gifDurations[this._gifFrameIdx] || 100);
          this._gifFrameIdx = (this._gifFrameIdx + 1) % this._gifFrameCount;
        }

        const targetIdx = this._gifFrameIdx;
        const token = this._loadToken;
        this._gifDecoding = true;
        this._gifDecoder.decode({ frameIndex: targetIdx }).then((res) => {
          try {
            if (token === this._loadToken && this._gifDecoder) {
              this._bake(res.image);
            }
          } finally {
            res.image.close();
            this._gifDecoding = false;
          }
        }).catch(() => {
          this._gifDecoding = false;
        });
      } else if (this._liveGifImg) {
        this._liveGifAccumMs += dt * 1000;
        if (this._liveGifAccumMs >= 70) {
          this._liveGifAccumMs = 0;
          try { this._bake(this._liveGifImg); } catch {}
        }
      }
    }

    _bake(img) {
      const srcW = img.displayWidth || img.naturalWidth || img.width;
      const srcH = img.displayHeight || img.naturalHeight || img.height;
      if (!srcW || !srcH) return;

      const targetRatio = this.cw / this.ch;
      const srcRatio = srcW / srcH;
      let sx = 0, sy = 0, sw = srcW, sh = srcH;
      if (srcRatio > targetRatio) {
        sw = srcH * targetRatio;
        sx = (srcW - sw) * 0.5;
      } else {
        sh = srcW / targetRatio;
        sy = Math.max(0, (srcH - sh) * 0.18);
      }

      const pCtx = this.photoCtx;
      pCtx.fillStyle = '#0d050a';
      pCtx.fillRect(0, 0, this.cw, this.ch);
      pCtx.drawImage(img, sx, sy, sw, sh, 0, 0, this.cw, this.ch);

      const vig = pCtx.createRadialGradient(
        this.cw * 0.5, this.ch * 0.44, this.cw * 0.28,
        this.cw * 0.5, this.ch * 0.5, this.cw * 0.78
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(10,3,8,0.44)');
      pCtx.fillStyle = vig;
      pCtx.fillRect(0, 0, this.cw, this.ch);

      const sCtx = this.samplerCtx;
      sCtx.clearRect(0, 0, this.cols, this.rows);
      sCtx.drawImage(img, sx, sy, sw, sh, 0, 0, this.cols, this.rows);
      const data = sCtx.getImageData(0, 0, this.cols, this.rows).data;

      const aCtx = this.asciiCtx;
      aCtx.fillStyle = '#0c050a';
      aCtx.fillRect(0, 0, this.cw, this.ch);
      aCtx.font = `700 ${Math.round(this.cellH * 0.94)}px "SF Mono", Menlo, Consolas, monospace`;
      aCtx.textBaseline = 'top';

      const rampLen = PORTRAIT_RAMP.length - 1;
      for (let r = 0; r < this.rows; r++) {
        const py = r * this.cellH;
        for (let c = 0; c < this.cols; c++) {
          const i = (r * this.cols + c) * 4;
          let R = data[i], G = data[i + 1], B = data[i + 2];

          const avg = (R + G + B) / 3;
          R = Math.min(255, Math.max(0, avg + (R - avg) * 1.22));
          G = Math.min(255, Math.max(0, avg + (G - avg) * 1.16));
          B = Math.min(255, Math.max(0, avg + (B - avg) * 1.14));

          const lum = (0.299 * R + 0.587 * G + 0.114 * B) / 255;
          const boosted = Math.pow(lum, 0.80);
          const chIdx = Math.max(2, Math.min(rampLen, Math.floor(boosted * rampLen)));
          const ch = PORTRAIT_RAMP[chIdx];

          const gain = 1.08 + 0.30 * (1 - lum);
          const rr = Math.min(255, Math.round(R * gain));
          const gg = Math.min(255, Math.round(G * gain));
          const bb = Math.min(255, Math.round(B * gain));
          aCtx.fillStyle = `rgb(${rr},${gg},${bb})`;
          aCtx.fillText(ch, c * this.cellW, py);
        }
      }
    }

    setAsciiBlend(val) {
      this.asciiBlend = Math.max(0, Math.min(1, val));
    }

    resetReveal() {
      this.revealTime = 0;
    }

    render(t, dt) {
      const ctx = this.ctx;
      ctx.fillStyle = '#0c050a';
      ctx.fillRect(0, 0, this.cw, this.ch);

      if (!this.ready) {
        ctx.fillStyle = 'rgba(255, 214, 170, 0.72)';
        ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(this.hasError ? 'Tambahkan foto potret di Editor ✨' : 'Memuat potret ASCII...', this.cw / 2, this.ch / 2);
        ctx.textAlign = 'left';
        return;
      }

      if ((this._gifDecoder && this._gifFrameCount > 1) || this._liveGifImg) {
        this._stepGif(dt);
      }

      this.revealTime = Math.min(3.0, this.revealTime + dt);
      const revealP = Math.min(1.0, this.revealTime / 1.7);
      const easeReveal = 1 - Math.pow(1 - revealP, 3);

      ctx.save();
      if (easeReveal < 0.999) {
        const maxR = Math.hypot(this.cw, this.ch) * 0.76;
        ctx.beginPath();
        ctx.arc(this.cw * 0.5, this.ch * 0.44, maxR * easeReveal, 0, Math.PI * 2);
        ctx.clip();
      }

      if (this.asciiBlend < 0.99) {
        ctx.globalAlpha = 1;
        ctx.drawImage(this.photoCanvas, 0, 0, this.cw, this.ch);
      }
      if (this.asciiBlend > 0.01) {
        ctx.globalAlpha = this.asciiBlend;
        ctx.drawImage(this.asciiCanvas, 0, 0, this.cw, this.ch);
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      if (easeReveal < 0.995) {
        const ringR = Math.hypot(this.cw, this.ch) * 0.76 * easeReveal;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 198, 128, ${(1 - easeReveal) * 0.85})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(this.cw * 0.5, this.ch * 0.44, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      for (let i = 0; i < this.sparkles.length; i++) {
        const s = this.sparkles[i];
        const tw = Math.pow(0.5 + 0.5 * Math.sin(t * s.speed + s.phase), 4);
        if (tw < 0.14) continue;
        ctx.globalAlpha = tw * 0.82;
        ctx.fillStyle = s.color;
        ctx.fillRect(s.x - s.size, s.y - 0.6, s.size * 2, 1.2);
        ctx.fillRect(s.x - 0.6, s.y - s.size, 1.2, s.size * 2);
      }

      ctx.font = '12px sans-serif';
      for (let i = 0; i < this.petals.length; i++) {
        const p = this.petals[i];
        const px = (((p.x + t * p.vx + Math.sin(t * 1.4 + p.phase) * 16) % this.cw) + this.cw) % this.cw;
        const py = (((p.y + t * p.vy) % this.ch) + this.ch) % this.ch;
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = p.color;
        ctx.fillText(p.ch, px, py);
      }

      ctx.globalAlpha = 0.42;
      ctx.fillStyle = '#ffcf86';
      ctx.font = '600 10px "SF Mono", Menlo, monospace';
      ctx.fillText('╔══ ✿', 8, 13);
      ctx.fillText('✿ ══╗', this.cw - 44, 13);
      ctx.fillText('╚══ ♥', 8, this.ch - 10);
      ctx.fillText('♥ ══╝', this.cw - 44, this.ch - 10);
      ctx.restore();
    }
  }

  window.PortraitAsciiEngine = PortraitAsciiEngine;
})();
