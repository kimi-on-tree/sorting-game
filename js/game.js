// Core game logic, shared by ALL interaction modes.
//
// The game knows nothing about buttons, microphones or cameras.
// Every modality just calls   game.handleCommand('left' | 'right', meta)
//
// Phases of one item:
//   countdown → falling → (sorting) → feedback → gap → falling (next item) ... → finished

import { CONFIG } from './config.js';
import { CATEGORIES, buildSequence } from './items.js';
import { createRng } from './rng.js';

const { width: W, height: H } = CONFIG.canvas;

// Shared screen layout (used by Game and Renderer)
export const LAYOUT = {
  spawnX: W / 2,
  spawnY: 80,
  deadlineY: H - 170,        // if the item reaches this line → "missed"
  bins: {
    left:  { x: W * 0.18, y: H - 75, w: 220, h: 110 },
    right: { x: W * 0.82, y: H - 75, w: 220, h: 110 },
  },
};

const FALL_DISTANCE = LAYOUT.deadlineY - LAYOUT.spawnY; // px from spawn to the "too slow" line

const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

export class Game {
  /**
   * @param {object} opts
   * @param {import('./renderer.js').Renderer} opts.renderer
   * @param {import('./logger.js').Logger} opts.logger
   * @param {import('./sound.js').Sound} [opts.sound]
   * @param {string} opts.modeLabel
   * @param {(summary: object) => void} opts.onEnd
   */
  constructor({ renderer, logger, sound, modeLabel, onEnd }) {
    this.renderer = renderer;
    this.logger = logger;
    this.sound = sound;
    this.modeLabel = modeLabel;
    this.onEnd = onEnd;
    this.running = false;
    this.loop = this.loop.bind(this);
  }

  // ------------------------------------------------------------------ lifecycle
  start() {
    // Fail loudly instead of drawing a frozen item at (0,0) when speed would be NaN.
    const bad = ['firstItemSec', 'lastItemSec'].filter((k) => !(CONFIG[k] > 0));
    if (bad.length) {
      throw new Error(`config.js: ${bad.join(', ')} must be positive numbers. ` +
        'If you just edited the code, the browser may be using a cached file: press Ctrl+F5.');
    }

    const rng = createRng(CONFIG.seed);
    this.sequence = buildSequence(CONFIG.totalItems, rng);
    this.index = -1;
    this.stats = { correct: 0, wrong: 0, miss: 0 };
    this.item = null;
    this.feedback = null;
    this.hint = null;
    this.phase = 'countdown';
    this.timer = CONFIG.countdownSeconds * 1000;

    this.running = true;
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  loop(ts) {
    if (!this.running) return;
    // Clamp dt so the item doesn't teleport after a tab switch / lag spike.
    const dt = Math.min(ts - this.lastTs, 50);
    this.lastTs = ts;

    this.update(dt);
    this.renderer.draw(this.getViewState());

    if (this.running) this.rafId = requestAnimationFrame(this.loop);
  }

  finish() {
    this.phase = 'finished';
    this.stop();
    this.renderer.draw(this.getViewState());
    this.onEnd?.(this.logger.summary());
  }

  // ------------------------------------------------------------------ difficulty
  /** Seconds item `index` needs to reach the "too slow" line. */
  fallTimeFor(index) {
    const t = Math.min(1, index / Math.max(1, CONFIG.totalItems - 1));
    return CONFIG.firstItemSec + (CONFIG.lastItemSec - CONFIG.firstItemSec) * t;
  }

  /** Falling speed in canvas px / second. */
  speedFor(index) {
    return FALL_DISTANCE / this.fallTimeFor(index);
  }

  spawnNext() {
    this.index += 1;
    if (this.index >= this.sequence.length) {
      this.finish();
      return;
    }
    const def = this.sequence[this.index];
    this.item = {
      ...def,
      x: LAYOUT.spawnX,
      y: LAYOUT.spawnY,
      scale: 1,
      alpha: 1,
      speed: this.speedFor(this.index),
      spawnTime: performance.now(),
    };
    this.phase = 'falling';
  }

  // ------------------------------------------------------------------ input
  /**
   * The ONE entry point for every modality.
   * @param {'left'|'right'} direction
   * @param {{source?: string, timestamp?: number, extra?: object}} meta
   *        timestamp: performance.now() at the moment the modality detected the command
   *        extra: anything modality-specific worth logging (transcript, confidence, ...)
   * @returns {boolean} true if the command was used to sort an item
   */
  handleCommand(direction, meta = {}) {
    if (!this.running || (direction !== 'left' && direction !== 'right')) return false;

    // Always show what the system "understood" – important feedback for speech / gesture.
    this.hint = { direction, source: meta.source ?? '', ttl: 700 };

    if (this.phase !== 'falling' || !this.item) return false; // ignored (between items)
    this.resolve(direction, meta);
    return true;
  }

  resolve(response, meta = {}) {
    const it = this.item;
    const t = meta.timestamp ?? performance.now();
    const rt = response ? Math.round(t - it.spawnTime) : null;
    const outcome = response == null ? 'miss' : response === it.side ? 'correct' : 'wrong';
    this.stats[outcome] += 1;

    this.logger.logTrial({
      trial: this.index + 1,
      item: it.name,
      category: CATEGORIES[it.side].id,
      correctSide: it.side,
      response: response ?? '',
      outcome,
      rtMs: rt ?? '',
      speed: Math.round(it.speed),
      timeLimitMs: Math.round(this.fallTimeFor(this.index) * 1000), // time available for this item
      source: meta.source ?? '',
      extra: meta.extra ? JSON.stringify(meta.extra) : '',
    });

    this.sound?.play(outcome);
    this.feedback = { outcome, chosen: response, correctSide: it.side };

    if (response) {
      const bin = LAYOUT.bins[response];
      this.anim = { t: 0, fromX: it.x, fromY: it.y, toX: bin.x, toY: bin.y - 15 };
      this.phase = 'sorting';
    } else {
      this.phase = 'feedback';
      this.timer = CONFIG.feedbackMs;
    }
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    if (this.hint) {
      this.hint.ttl -= dt;
      if (this.hint.ttl <= 0) this.hint = null;
    }

    switch (this.phase) {
      case 'countdown':
        this.timer -= dt;
        if (this.timer <= 0) this.spawnNext();
        break;

      case 'falling': {
        const it = this.item;
        it.y += (it.speed * dt) / 1000;
        if (it.y >= LAYOUT.deadlineY) {
          it.y = LAYOUT.deadlineY;
          this.resolve(null); // too slow → missed
        }
        break;
      }

      case 'sorting': {
        const it = this.item;
        const a = this.anim;
        a.t += dt;
        const p = Math.min(1, a.t / CONFIG.sortAnimMs);
        const e = easeOutCubic(p);
        it.x = lerp(a.fromX, a.toX, e);
        it.y = lerp(a.fromY, a.toY, e);
        it.scale = 1 - 0.45 * e;
        if (p >= 1) {
          this.phase = 'feedback';
          this.timer = CONFIG.feedbackMs;
        }
        break;
      }

      case 'feedback':
        this.timer -= dt;
        if (this.feedback?.outcome === 'miss' && this.item) {
          this.item.alpha = Math.max(0, this.timer / CONFIG.feedbackMs);
        }
        if (this.timer <= 0) {
          this.item = null;
          this.feedback = null;
          this.phase = 'gap';
          this.timer = CONFIG.gapMs;
        }
        break;

      case 'gap':
        this.timer -= dt;
        if (this.timer <= 0) this.spawnNext();
        break;
    }
  }

  // ------------------------------------------------------------------ view
  getViewState() {
    const currentIndex = Math.max(0, Math.min(this.index, this.sequence.length - 1));
    return {
      phase: this.phase,
      countdown: Math.ceil(this.timer / 1000),
      item: this.item,
      feedback: this.feedback,
      hint: this.hint,
      stats: this.stats,
      progress: { current: Math.max(0, this.index + 1), total: this.sequence.length },
      speedFactor: this.speedFor(currentIndex) / this.speedFor(0),
      modeLabel: this.modeLabel,
    };
  }
}
