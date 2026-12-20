// Draws the game state onto a <canvas>. No game logic in here.
// Macaron palette – keep in sync with the CSS variables in style.css.

import { CATEGORIES } from './items.js';
import { LAYOUT } from './game.js';

const COLORS = {
  text: '#4a3b52',
  muted: '#7a6882',
  white: '#ffffff',
  good: '#2f8f6b',      // mint-deep
  goodSoft: '#e3f6ee',
  bad: '#d9536f',       // rose
  badSoft: '#fde2ec',
  miss: '#b8740a',      // honey
  missSoft: '#fff3d1',
  pink: '#f7b8cf',
  pinkSoft: '#fde2ec',
  pinkDeep: '#c94f80',
  shadow: 'rgba(74, 59, 82, 0.12)',
};
const UI_FONT = '"Nunito","Quicksand","Segoe UI",system-ui,sans-serif';
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

// Soft decorative "macaron" circles in the background (fixed positions).
const BLOBS = [
  { x: 70,  y: 120, r: 90,  c: 'rgba(247, 184, 207, 0.22)' },
  { x: 740, y: 90,  r: 110, c: 'rgba(220, 211, 247, 0.30)' },
  { x: 650, y: 330, r: 70,  c: 'rgba(255, 237, 176, 0.30)' },
  { x: 140, y: 360, r: 60,  c: 'rgba(196, 227, 245, 0.45)' },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas, width, height) {
    this.canvas = canvas;
    this.W = width;
    this.H = height;
    this.ctx = canvas.getContext('2d');
    this.resize();
  }

  // Render at device pixel ratio so emoji/text stay sharp on retina screens.
  resize() {
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // just the background and bins, used while calibrating
  drawIdle() {
    this.ctx.clearRect(0, 0, this.W, this.H);
    this.drawBackground();
    this.drawDeadline();
    this.drawBin('left', null);
    this.drawBin('right', null);
  }

  draw(s) {
    const { ctx, W, H } = this;
    ctx.clearRect(0, 0, W, H);

    this.drawBackground();
    this.drawDeadline();
    this.drawBin('left', s.feedback);
    this.drawBin('right', s.feedback);
    if (s.item) this.drawItem(s.item);
    this.drawHud(s);
    if (s.hint) this.drawHint(s.hint);
    if (s.feedback) this.drawFeedback(s.feedback);
    if (s.phase === 'countdown') this.drawCountdown(s.countdown);
  }

  // ------------------------------------------------------------------ helpers
  /** Rounded "pill" with centred text. Returns its width. */
  pill(text, cx, cy, { font = `bold 16px ${UI_FONT}`, fg = COLORS.text, bg = COLORS.white,
    border = null, padX = 14, h = 32, shadow = true, width = null } = {}) {
    const { ctx } = this;
    ctx.save();
    ctx.font = font;
    const w = width ?? ctx.measureText(text).width + padX * 2;
    if (shadow) {
      ctx.shadowColor = COLORS.shadow;
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;
    }
    roundRect(ctx, cx - w / 2, cy - h / 2, w, h, h / 2);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy + 1);
    ctx.restore();
    return w;
  }

  // ------------------------------------------------------------------ scene
  drawBackground() {
    const { ctx, W, H } = this;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#fff8f2');
    g.addColorStop(1, '#fdeef3');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    for (const b of BLOBS) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = b.c;
      ctx.fill();
    }
  }

  drawDeadline() {
    const { ctx, W } = this;
    ctx.save();
    ctx.strokeStyle = 'rgba(217, 83, 111, 0.45)';
    ctx.setLineDash([2, 12]);
    ctx.lineCap = 'round';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(W * 0.33, LAYOUT.deadlineY + 35);
    ctx.lineTo(W * 0.67, LAYOUT.deadlineY + 35);
    ctx.stroke();
    ctx.restore();
  }

  drawBin(side, feedback) {
    const { ctx } = this;
    const b = LAYOUT.bins[side];
    const cat = CATEGORIES[side];
    const x = b.x - b.w / 2;
    const y = b.y - b.h / 2;

    // Highlight: green ring on the correct bin, rose ring on a wrongly chosen bin.
    let stroke = cat.deep;
    let lineWidth = 3;
    let fill = cat.color;
    if (feedback && feedback.outcome !== 'miss') {
      if (side === feedback.correctSide) { stroke = COLORS.good; lineWidth = 6; fill = COLORS.goodSoft; }
      else if (side === feedback.chosen) { stroke = COLORS.bad; lineWidth = 6; fill = COLORS.badSoft; }
    }

    ctx.save();
    // soft drop shadow
    ctx.shadowColor = COLORS.shadow;
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    roundRect(ctx, x, y, b.w, b.h, 26);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();

    // white "lid" stripe for a cute, cake-box look
    roundRect(ctx, x + 14, y + 10, b.w - 28, 8, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `40px ${EMOJI_FONT}`;
    ctx.fillText(cat.icon, b.x, b.y - 10);
    ctx.font = `800 18px ${UI_FONT}`;
    ctx.fillStyle = cat.deep;
    const label = side === 'left' ? `◀ ${cat.label}` : `${cat.label} ▶`;
    ctx.fillText(label, b.x, b.y + 33);
    ctx.restore();
  }

  drawItem(it) {
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = it.alpha ?? 1;
    ctx.translate(it.x, it.y);
    ctx.scale(it.scale ?? 1, it.scale ?? 1);

    // white "plate" behind the item so every emoji pops on the pastel background
    ctx.shadowColor = COLORS.shadow;
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 50, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.white;
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `64px ${EMOJI_FONT}`;
    ctx.fillText(it.emoji, 0, 4);
    // name only while falling – once it shrinks into a bin it would cover the bin label
    if ((it.scale ?? 1) > 0.9) {
      ctx.font = `bold 16px ${UI_FONT}`;
      ctx.fillStyle = COLORS.muted;
      ctx.fillText(it.name, 0, 70);
    }
    ctx.restore();
  }

  drawHud(s) {
    const { ctx, W } = this;
    const y = 30;
    const font = `bold 16px ${UI_FONT}`;
    ctx.font = font;

    // left: progress
    const prog = `Item ${s.progress.current} / ${s.progress.total}`;
    const pw = ctx.measureText(prog).width + 28;
    this.pill(prog, 18 + pw / 2, y);

    // centre: speed
    this.pill(`🚀 Speed ×${s.speedFactor.toFixed(1)}`, W / 2, y, {
      bg: COLORS.pinkSoft, fg: COLORS.pinkDeep,
    });

    // right: score, each number in its own colour on one white pill
    const parts = [
      { t: `✓ ${s.stats.correct}`, c: COLORS.good },
      { t: `✗ ${s.stats.wrong}`, c: COLORS.bad },
      { t: `⏱ ${s.stats.miss}`, c: COLORS.miss },
    ];
    ctx.font = font;
    const gap = 18;
    const textW = parts.reduce((sum, p) => sum + ctx.measureText(p.t).width, 0) + gap * (parts.length - 1);
    const sw = textW + 28;
    const cx = W - 18 - sw / 2;
    this.pill('', cx, y, { width: sw });

    ctx.save();
    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    let x = cx - sw / 2 + 14;
    for (const p of parts) {
      ctx.fillStyle = p.c;
      ctx.fillText(p.t, x, y + 1);
      x += ctx.measureText(p.t).width + gap;
    }
    ctx.restore();
  }

  // Shows what the input system recognised, e.g. "◀ LEFT  (voice)".
  drawHint(hint) {
    const { ctx, W, H } = this;
    const cat = CATEGORIES[hint.direction];
    ctx.save();
    ctx.globalAlpha = Math.min(1, hint.ttl / 300);
    const label = hint.direction === 'left' ? '◀ LEFT' : 'RIGHT ▶';
    const src = hint.source ? `  ·  ${hint.source}` : '';
    this.pill(label + src, W / 2, H - 30, {
      bg: cat.soft, fg: cat.deep, border: cat.color, font: `800 16px ${UI_FONT}`,
    });
    ctx.restore();
  }

  drawFeedback(fb) {
    const { W } = this;
    const map = {
      correct: { text: '✓  Correct!', fg: COLORS.good, bg: COLORS.goodSoft },
      wrong:   { text: '✗  Wrong',    fg: COLORS.bad,  bg: COLORS.badSoft },
      miss:    { text: '⏱  Too slow!', fg: COLORS.miss, bg: COLORS.missSoft },
    };
    const m = map[fb.outcome];
    this.pill(m.text, W / 2, 200, {
      font: `800 30px ${UI_FONT}`, fg: m.fg, bg: m.bg, border: m.fg, h: 60, padX: 28,
    });
  }

  drawCountdown(n) {
    const { ctx, W, H } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 247, 240, 0.86)';
    ctx.fillRect(0, 0, W, H);

    // big macaron circle with the number
    const cy = H / 2 - 50;
    ctx.shadowColor = COLORS.shadow;
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    ctx.beginPath();
    ctx.arc(W / 2, cy, 92, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.pinkSoft;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 6;
    ctx.strokeStyle = COLORS.pink;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.pinkDeep;
    ctx.font = `800 110px ${UI_FONT}`;
    ctx.fillText(String(Math.max(1, n)), W / 2, cy + 6);
    ctx.restore();

    // rule reminder in the bin colours
    const L = CATEGORIES.left;
    const R = CATEGORIES.right;
    const opts = (c) => ({ font: `800 20px ${UI_FONT}`, h: 44, padX: 20, bg: c.color, fg: c.deep, border: c.deep });
    this.pill('🍎 Fruit → LEFT', W / 2 - 120, H / 2 + 100, opts(L));
    this.pill('Trash → RIGHT 🗑️', W / 2 + 120, H / 2 + 100, opts(R));
  }
}
