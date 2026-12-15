// Mode 3: one horizontal swipe in a mirrored webcam view.
import { CONFIG } from '../config.js';
import { InputModality } from './base.js';
import { SwipeDetector } from './swipe.js';

export class GestureInput extends InputModality {
  constructor(onCommand, onError, getTrialStart) {
    super('gesture', onCommand);
    this.onError = onError;
    this.getTrialStart = getTrialStart;
  }

  async start() {
    if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext ||
        !HTMLVideoElement.prototype.requestVideoFrameCallback) {
      throw new Error('Camera input needs Chrome on localhost or HTTPS.');
    }
    this.active = true;
    this.buildPanel();
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user', frameRate: { ideal: 60 },
          width: { ideal: 640 }, height: { ideal: 480 },
        },
        audio: false,
      });
    } catch (err) {
      throw new Error(`Camera unavailable (${err.name}). Allow camera access in Chrome and close any other app using it.`);
    }
    if (!this.active) {
      this.stop(); // permission was granted after Quit
      return;
    }

    this.video.srcObject = this.stream;
    await this.video.play();
    if (!this.active) return;

    this.state.textContent = 'Loading hand tracker…';
    await new Promise((resolve, reject) => {
      this.pending = { resolve, reject };
      this.stream.getVideoTracks()[0].onended = () => this.fail('Camera disconnected. Reconnect it and try again.');
      this.worker = new Worker(new URL('./gesture-worker.js', import.meta.url));
      this.worker.onerror = () => this.fail('Hand tracking stopped. Restart the game in Chrome.');
      this.worker.onmessage = ({ data }) => this.receive(data);
      this.timeout = setTimeout(() => this.fail('Hand tracker timed out. Check your connection and retry.'), 90000);
    });
  }

  // Request the next frame only after the previous result, so slow devices never queue stale swipes.
  nextFrame() {
    this.frameId = this.video.requestVideoFrameCallback(async () => {
      const time = performance.now();
      try {
        const frame = await createImageBitmap(this.video);
        if (!this.active) {
          frame.close();
          return;
        }
        this.worker.postMessage({ frame, time }, [frame]);
      } catch {
        this.fail('Could not read the camera. Restart the game and try again.');
      }
    });
  }

  receive({ ready, error, palm, time }) {
    if (!this.active) return;
    if (error) return this.fail(error);
    if (ready) {
      clearTimeout(this.timeout);
      this.state.textContent = 'Hold one hand in view';
      this.nextFrame();
      return;
    }

    const now = performance.now();
    const tracked = Boolean(palm) && now - time < 250;
    if (this.pending && tracked) {
      this.command.textContent = 'Swipe left or right';
      this.panel.classList.remove('setup');
      this.panel.hidden = !CONFIG.debugPanel;
      document.getElementById('btn-quit').before(this.panel);
      this.pending.resolve();
      this.pending = null;
    }

    if (!this.pending) {
      if (tracked !== this.tracked) {
        this.tracked = tracked;
        this.state.textContent = tracked ? 'Hand tracked' : 'Show one hand';
      }
      if (tracked) this.trackSwipe(palm, time, now);
    }
    this.nextFrame();
  }

  trackSwipe(palm, time, now) {
    // Drop frames captured during feedback, even if inference finished after the next spawn.
    const trialStart = this.getTrialStart();
    if (trialStart == null || time < trialStart) return;
    if (trialStart !== this.trialStart) {
      this.trialStart = trialStart;
      this.detector = new SwipeDetector();
    }

    const aspectRatio = this.video.videoWidth / this.video.videoHeight;
    const swipe = this.detector.update(palm, time, aspectRatio);
    if (!swipe) return;

    const { direction, dx, durationMs } = swipe;
    const frameToCommandMs = Math.round(now - time);
    this.command.textContent = `${direction === 'left' ? '◀ LEFT' : 'RIGHT ▶'} · ${durationMs} ms`;
    this.emit(direction, { dx, durationMs, frameToCommandMs }, now);
  }

  fail(message) {
    if (!this.active) return;
    const error = new Error(message);
    if (this.pending) {
      this.pending.reject(error);
      this.stop();
    } else {
      this.onError(error);
    }
  }

  stop() {
    this.active = false;
    clearTimeout(this.timeout);
    this.pending?.resolve();
    this.pending = null;
    this.worker?.terminate();
    this.stream?.getTracks().forEach((track) => {
      track.onended = null;
      track.stop();
    });
    if (this.video) {
      if (this.frameId != null) this.video.cancelVideoFrameCallback(this.frameId);
      this.video.srcObject = null;
    }
    this.panel?.remove();
  }

  buildPanel() {
    this.panel = document.createElement('div');
    this.panel.className = 'gesture-panel setup';
    this.panel.innerHTML = `
      <video muted playsinline aria-label="Mirrored camera preview"></video>
      <div>
        <strong role="status">Allow camera access to start</strong>
        <span>Swipe left for fruit, right for trash. Return to the centre after each swipe.</span>
      </div>`;
    this.video = this.panel.querySelector('video');
    this.state = this.panel.querySelector('strong');
    this.command = this.panel.querySelector('span');
    document.getElementById('game-canvas').before(this.panel);
  }
}
