// Mode 4: eye tracking with the webcam, using WebGazer.js.
// The canvas is split into left / centre / right columns. Looking at a side column for
// eyeDwellMs sorts the item; you have to look back at the centre before the next one.
// Note: rtMs in the log includes the dwell time.

import { CONFIG } from '../config.js';
import { InputModality } from './base.js';

const WEBGAZER_CDN = 'https://cdn.jsdelivr.net/npm/webgazer@3.5.3/dist';
const WEBGAZER_LIB = `${WEBGAZER_CDN}/webgazer.js`;
// by default WebGazer looks for the face model next to the page, so point it at the CDN
const FACE_MESH_PATH = `${WEBGAZER_CDN}/mediapipe/face_mesh`;
const CAL_POINTS = [10, 50, 90].flatMap((y) => [10, 50, 90].map((x) => ({ x, y })));
const CAL_SAMPLES_PER_POINT = 10;
const CAL_SAMPLE_INTERVAL_MS = 100;

let libPromise = null;
let begun = false;
let calibrated = false; // keep the calibration for later rounds

function loadWebGazer() {
  libPromise ??= new Promise((resolve, reject) => {
    if (window.webgazer) { resolve(window.webgazer); return; }
    const s = document.createElement('script');
    s.src = WEBGAZER_LIB;
    s.onload = () => resolve(window.webgazer);
    s.onerror = () => {
      libPromise = null;
      reject(new Error('Could not download WebGazer – check the internet connection.'));
    };
    document.head.appendChild(s);
  });
  return libPromise;
}

class Cancelled extends Error {}

export class EyeTrackerInput extends InputModality {
  constructor(onCommand) {
    super('eye', onCommand);
    this.active = false;
    this.playing = false;
    this.samples = [];
    this.sampleTimes = [];
    this.zone = null; // 'left', 'right', 'centre' or null
    this.zoneSince = 0;
    this.armed = true; // false after a command until the gaze is back in the centre
    this.gaze = null;
    this.face = false;
    this.resetDrift();
  }

  async start() {
    if (!window.isSecureContext) throw new Error('Eye tracking needs http://localhost or https://');
    this.active = true;
    this.buildPanel();
    this.buildOverlay();
    this.setState('Loading eye tracker…');

    try {
      const wg = await loadWebGazer();
      if (!this.active) return;
      this.wg = wg;
      await this.startWebGazer();
      if (!this.active) return;

      if (!calibrated) {
        await this.positionStep();
        await this.calibrationStep();
        calibrated = true;
      }
      await this.checkStep();
    } catch (err) {
      if (err instanceof Cancelled) {
        document.getElementById('btn-quit')?.click();
        return;
      }
      throw err;
    }
    if (!this.active) return;

    this.playing = true;
    this.resetDrift(); // looking at the bins during the check step shouldn't count
    this.armed = this.zone === 'centre';
    this.panel.querySelector('.ep-actions').classList.add('hidden');
    this.setState('Look at a bin to sort', 'ok');
  }

  stop() {
    this.active = false;
    this.playing = false;
    this.cancelWait?.(new Cancelled());
    if (this.wg) {
      this.wg.clearGazeListener();
      this.wg.showVideoPreview(false);
      this.wg.pause();
    }
    cancelAnimationFrame(this.raf);
    document.body.classList.remove('eye-video-centre');
    this.calLayer?.remove();
    this.calLayer = null;
    this.overlay?.remove();
    this.overlay = null;
    this.panel?.remove();
    this.panel = null;
  }

  async startWebGazer() {
    const wg = this.wg;
    wg.params.showVideoPreview = false;
    wg.params.faceMeshSolutionPath = FACE_MESH_PATH;
    wg.saveDataAcrossSessions(false);
    wg.applyKalmanFilter(true);
    wg.showPredictionPoints(false);

    if (!begun) {
      this.setState('Asking for camera… (first time: loading face model)');
      try {
        await wg.setRegression('ridge').begin();
      } catch (err) {
        console.error(err);
        const name = err?.name ?? '';
        if (name === 'NotAllowedError' || name === 'NotFoundError' || name === 'NotReadableError') {
          throw new Error(`Camera not available (${name}). Allow camera access for this page and try again.`);
        }
        throw new Error(`Could not start the eye tracker (${name || 'error'}: ${err?.message ?? err}). ` +
          'Check the internet connection, then reload the page and try again.');
      }
      begun = true;
    } else {
      await wg.resume();
    }
    // only train on the calibration dots, not on every click
    wg.removeMouseEventListeners();
    wg.showPredictionPoints(false);
    wg.setGazeListener((data) => this.onGaze(data));
    this.loop();
  }

  wait(setup) {
    return new Promise((resolve, reject) => {
      this.cancelWait = reject;
      setup(resolve, () => reject(new Cancelled()));
    }).finally(() => { this.cancelWait = null; });
  }

  makeCalLayer(html) {
    this.calLayer?.remove();
    const layer = document.createElement('div');
    layer.className = 'eye-cal';
    layer.innerHTML = html;
    document.body.appendChild(layer);
    this.calLayer = layer;
    return layer;
  }

  positionStep() {
    this.setState('Calibration: position your face');
    this.wg.showVideoPreview(true);
    this.wg.showVideo(true);
    this.wg.showFaceOverlay(true);
    this.wg.showFaceFeedbackBox(true);
    const layer = this.makeCalLayer(`
      <div class="eye-cal-card">
        <h2>👁️ Eye tracking – setup</h2>
        <p>Sit at a comfortable distance and centre your face in the camera image.
           Your face should be inside the box. Good, even light on your face helps a lot.</p>
        <p class="eye-cal-face">Looking for your face…</p>
        <div class="eye-cal-buttons">
          <button class="ghost eye-cancel">Cancel</button>
          <button class="primary eye-next" disabled>Continue</button>
        </div>
      </div>`);
    document.body.classList.add('eye-video-centre');

    return this.wait((resolve, cancel) => {
      const next = layer.querySelector('.eye-next');
      const face = layer.querySelector('.eye-cal-face');
      layer.querySelector('.eye-cancel').onclick = cancel;
      next.onclick = () => {
        document.body.classList.remove('eye-video-centre');
        this.wg.showVideoPreview(false);
        resolve();
      };
      this.onFaceChange = (found) => {
        next.disabled = !found;
        face.textContent = found ? '✓ Face found' : 'Looking for your face…';
        face.classList.toggle('ok', found);
      };
      this.onFaceChange(this.face);
    }).finally(() => { this.onFaceChange = null; });
  }

  calibrationStep() {
    this.setState('Calibration: click the dots');
    const layer = this.makeCalLayer(`
      <div class="eye-cal-help">
        Look at a dot and <b>click it once</b>. Keep looking at it until it turns green (about 1 s).
        Do this for all ${CAL_POINTS.length} dots and keep your head still.
        <button class="ghost eye-cancel">Cancel</button>
      </div>
      ${CAL_POINTS.map((p, i) => `
        <button class="eye-dot" data-i="${i}" style="left:${p.x}%;top:${p.y}%"
                aria-label="Calibration point ${i + 1}"></button>`).join('')}`);

    return this.wait((resolve, cancel) => {
      layer.querySelector('.eye-cancel').onclick = cancel;
      let done = 0;
      let busy = false;
      layer.querySelectorAll('.eye-dot').forEach((dot) => {
        // pointerdown instead of click, otherwise some clicks got lost
        dot.addEventListener('pointerdown', async (e) => {
          e.preventDefault();
          if (busy || dot.classList.contains('done')) return;
          busy = true;
          dot.classList.add('recording');
          const r = dot.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          for (let i = 1; i <= CAL_SAMPLES_PER_POINT; i++) {
            await new Promise((res) => setTimeout(res, CAL_SAMPLE_INTERVAL_MS));
            if (!this.calLayer) return;
            this.wg.recordScreenPosition(cx, cy, 'click');
            dot.style.setProperty('--p', i / CAL_SAMPLES_PER_POINT);
          }
          dot.classList.remove('recording');
          dot.classList.add('done');
          busy = false;
          done += 1;
          if (done === CAL_POINTS.length) {
            this.calLayer.remove();
            this.calLayer = null;
            resolve();
          }
        });
      });
    });
  }

  checkStep() {
    this.setState('Check: look at the LEFT and RIGHT bin – the side should light up', 'warn');
    const actions = this.panel.querySelector('.ep-actions');
    actions.classList.remove('hidden');
    return this.wait((resolve, cancel) => {
      actions.querySelector('.ep-start').onclick = resolve;
      actions.querySelector('.ep-recal').onclick = async () => {
        actions.classList.add('hidden');
        try {
          await this.wg.clearData();
          await this.positionStep();
          await this.calibrationStep();
        } catch (err) {
          cancel();
          return;
        }
        actions.classList.remove('hidden');
        this.setState('Check: look at the LEFT and RIGHT bin – the side should light up', 'warn');
      };
    });
  }

  onGaze(data) {
    if (!this.active) return;
    const now = performance.now();

    if (!data) {
      this.samples = [];
      this.gaze = null;
      this.setZone(null, now);
    } else {
      this.sampleTimes.push(now);
      while (this.sampleTimes.length && now - this.sampleTimes[0] > 1000) this.sampleTimes.shift();

      this.samples.push({ x: data.x, y: data.y });
      if (this.samples.length > CONFIG.eyeSmoothingSamples) this.samples.shift();
      const n = this.samples.length;
      this.gaze = {
        x: this.samples.reduce((s, p) => s + p.x, 0) / n,
        y: this.samples.reduce((s, p) => s + p.y, 0) / n,
      };
      this.updateDrift(this.toCanvas(this.gaze).x, now);
      this.setZone(this.zoneOf(this.gaze), now);
    }

    const z = this.zone;
    if (this.playing && this.armed && (z === 'left' || z === 'right')
        && now - this.zoneSince >= CONFIG.eyeDwellMs) {
      this.armed = false;
      const dwellMs = Math.round(now - this.zoneSince);
      const gazeX = Math.round(this.toCanvas(this.gaze).x);
      this.emit(z, {
        dwellMs, gazeX, driftX: Math.round(this.drift), sampleHz: this.sampleTimes.length,
      }, now);
      this.showCommand(z, dwellMs);
    }
  }

  setZone(zone, now) {
    if (zone === this.zone) return;
    this.zone = zone;
    this.zoneSince = now;
    if (zone === 'centre') this.armed = true;
  }

  // screen position to canvas coordinates (800x600)
  toCanvas(p) {
    const r = document.getElementById('game-canvas').getBoundingClientRect();
    return {
      x: ((p.x - r.left) / r.width) * CONFIG.canvas.width,
      y: ((p.y - r.top) / r.height) * CONFIG.canvas.height,
    };
  }

  // The webcam estimate drifts over time when you move your head. Players look at the
  // item in the middle most of the time, so we use the median gaze x of the last few
  // seconds as the centre.
  updateDrift(x, now) {
    if (!CONFIG.eyeDriftCorrection) { this.drift = 0; return; }
    this.xHist.push({ t: now, x });
    while (this.xHist.length && now - this.xHist[0].t > CONFIG.eyeDriftWindowMs) this.xHist.shift();
    if (now - this.xHist[0].t < 1000) return;
    const xs = this.xHist.map((h) => h.x).sort((a, b) => a - b);
    const median = xs[Math.floor(xs.length / 2)];
    const W = CONFIG.canvas.width;
    this.drift = Math.max(-W, Math.min(W, median - W / 2));
  }

  resetDrift() {
    this.xHist = [];
    this.drift = 0;
  }

  zoneOf(p) {
    const x = this.toCanvas(p).x - this.drift;
    const W = CONFIG.canvas.width;
    if (x < W * CONFIG.eyeZoneWidth) return 'left';
    if (x > W * (1 - CONFIG.eyeZoneWidth)) return 'right';
    return 'centre';
  }

  buildOverlay() {
    const o = document.createElement('div');
    o.className = 'eye-overlay';
    o.innerHTML = `
      <div class="eye-zone left"><div class="eye-fill"></div></div>
      <div class="eye-zone right"><div class="eye-fill"></div></div>`;
    document.body.appendChild(o);
    this.overlay = o;
    this.dot = document.createElement('div');
    this.dot.className = 'eye-dot-gaze';
    if (CONFIG.eyeShowGazeDot) o.appendChild(this.dot);
    o.style.setProperty('--zone', `${CONFIG.eyeZoneWidth * 100}%`);
  }

  // runs every frame: moves the overlay with the canvas and updates the dwell bars
  loop() {
    cancelAnimationFrame(this.raf);
    const tick = () => {
      if (!this.active || !this.overlay) return;
      const r = document.getElementById('game-canvas').getBoundingClientRect();
      const o = this.overlay;
      Object.assign(o.style, {
        left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`,
      });

      const face = Boolean(this.wg?.getTracker()?.getPositions()?.length);
      if (face !== this.face) { this.face = face; this.onFaceChange?.(face); }

      const now = performance.now();
      const progress = this.armed ? Math.min(1, (now - this.zoneSince) / CONFIG.eyeDwellMs) : 1;
      for (const side of ['left', 'right']) {
        const el = o.querySelector(`.eye-zone.${side}`);
        const on = this.zone === side;
        el.classList.toggle('on', on);
        el.classList.toggle('fired', on && !this.armed);
        el.firstElementChild.style.height = `${on ? progress * 100 : 0}%`;
      }
      this.dot.style.display = this.gaze ? 'block' : 'none';
      if (this.gaze) {
        const dx = (this.drift / CONFIG.canvas.width) * r.width;
        this.dot.style.transform = `translate(${this.gaze.x - dx - r.left}px, ${this.gaze.y - r.top}px)`;
      }
      if (this.panel) {
        this.ui.level.style.width = `${this.zone === 'left' || this.zone === 'right' ? progress * 100 : 0}%`;
        this.ui.face.textContent = !this.face ? 'no face' : (this.zone ?? '–');
        this.ui.rate.textContent = `${this.sampleTimes.length} Hz`;
        this.ui.drift.textContent = CONFIG.eyeDriftCorrection ? `${Math.round(this.drift)} px` : 'off';
        if (this.gaze) {
          const c = this.toCanvas(this.gaze);
          this.ui.gaze.textContent = `x ${Math.round(c.x)}, y ${Math.round(c.y)}`;
        } else {
          this.ui.gaze.textContent = '–';
        }
      }
      this.raf = requestAnimationFrame(tick);
    };
    tick();
  }

  buildPanel() {
    const panel = document.createElement('div');
    panel.className = 'voice-panel eye-panel';
    panel.innerHTML = `
      <div class="vp-status">
        <span class="vp-mic">👁️</span>
        <span class="vp-state"></span>
        <div class="vp-meter" title="dwell progress"><div class="vp-level"></div></div>
      </div>
      <div class="ep-actions hidden">
        <button class="ghost ep-recal">Recalibrate</button>
        <button class="primary ep-start">Start game</button>
      </div>
      <div class="vp-debug ${CONFIG.debugPanel ? '' : 'hidden'}">
        <span class="vp-key">Zone</span><span class="ep-face">–</span>
        <span class="vp-key">Gaze</span><span class="ep-gaze">–</span>
        <span class="vp-key">Rate</span><span class="ep-rate">–</span>
        <span class="vp-key">Drift</span><span class="ep-drift" title="estimated offset of the gaze (canvas px), corrected automatically">–</span>
        <span class="vp-key">Command</span><span class="vp-command">–</span>
        <span class="vp-key">Dwell</span><span class="vp-latency" title="zone entered → command">–</span>
      </div>`;
    document.getElementById('game-canvas').after(panel);
    this.panel = panel;
    this.ui = {
      state: panel.querySelector('.vp-state'),
      level: panel.querySelector('.vp-level'),
      face: panel.querySelector('.ep-face'),
      gaze: panel.querySelector('.ep-gaze'),
      rate: panel.querySelector('.ep-rate'),
      drift: panel.querySelector('.ep-drift'),
      command: panel.querySelector('.vp-command'),
      latency: panel.querySelector('.vp-latency'),
    };
  }

  setState(text, kind = '') {
    if (!this.panel) return;
    this.ui.state.textContent = text;
    this.ui.state.className = `vp-state ${kind}`;
  }

  showCommand(dir, dwellMs) {
    if (!this.panel) return;
    this.ui.command.textContent = dir === 'left' ? '◀ LEFT' : 'RIGHT ▶';
    this.ui.command.className = `vp-command ${dir}`;
    this.ui.latency.textContent = `${dwellMs} ms`;
  }
}
