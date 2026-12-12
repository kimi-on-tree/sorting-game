// Mode 2: speech – say "left" / "right" into the laptop microphone.
//
// Two recognition engines (CONFIG.voiceEngine):
//
//   'vosk'      (default) Vosk / Kaldi speech recogniser running locally in the browser (WebAssembly),
//               with its vocabulary restricted to "left" / "right" (a grammar). Because it can only
//               choose between those two words (or "unknown"), short isolated commands are recognised
//               reliably, typically ~0.3–0.4 s after speech onset (partial results).
//               No audio leaves the machine. Library (~6 MB) + English model (~41 MB) are downloaded
//               the first time and then cached by the browser.
//
//   'webspeech' Web Speech API (Chrome / Edge). General dictation on the browser vendor's servers:
//               needs internet, audio leaves the machine, often misses single short words.
//               interimResults = true → react to the *interim* transcript.
//
// Shared by both: a local audio pipeline (AnalyserNode) drives the mic-level meter and detects when
// the user *started* speaking. "speech onset → command" = recognition latency, logged per trial as
// extra.onsetToCommandMs (approximate: threshold-based, ±1 frame ≈ 17 ms).

import { CONFIG } from '../config.js';
import { InputModality } from './base.js';

// ---------------------------------------------------------------- vosk engine
const VOSK_LIB = 'https://cdn.jsdelivr.net/npm/vosk-browser@0.0.8/dist/vosk.js';
const VOSK_GRAMMAR = JSON.stringify(['left', 'right', '[unk]']);
let voskModelPromise = null; // the model is loaded once per page and reused for every round

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error(`Could not download ${src} – check the internet connection.`));
    document.head.appendChild(s);
  });
}

function loadVoskModel() {
  voskModelPromise ??= (async () => {
    if (!window.Vosk) await loadScript(VOSK_LIB);
    return window.Vosk.createModel(CONFIG.voskModelUrl);
  })().catch((err) => {
    voskModelPromise = null; // allow a retry on the next Start
    throw err ?? new Error('Could not load the Vosk speech model.');
  });
  return voskModelPromise;
}

function withTimeout(promise, ms, message) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms); }),
  ]).finally(() => clearTimeout(timer));
}

// ---------------------------------------------------------------- transcript → commands

// Words the recogniser often returns instead of "left" / "right".
// Watch the "Heard" line in the debug panel and add what you see during testing.
export const WORDS = {
  left: ['left', 'lift', 'laughed', 'loft', 'lefts'],
  right: ['right', 'write', 'rite', 'wright', 'alright', 'rights', 'ride'],
};
const LOOKUP = new Map(
  Object.entries(WORDS).flatMap(([dir, words]) => words.map((w) => [w, dir])),
);

/** "Left, right!" → ['left', 'right'] */
export function extractCommands(transcript) {
  return transcript
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .map((w) => LOOKUP.get(w))
    .filter(Boolean);
}

/**
 * The recogniser sends the same words several times (interim updates, then the final result).
 * This remembers how many commands were already emitted for each result index, so every
 * spoken command fires exactly once – on its earliest (interim) appearance.
 */
export class CommandTracker {
  constructor() { this.reset(); }

  reset() { this.emitted = []; }        // call whenever a new recognition session starts

  /** @returns {('left'|'right')[]} commands that are new in this update */
  update(resultIndex, transcript) {
    const cmds = extractCommands(transcript);
    const done = this.emitted[resultIndex] ?? 0;
    if (cmds.length <= done) return [];
    this.emitted[resultIndex] = cmds.length;
    return cmds.slice(done);
  }
}

const FATAL_ERRORS = {
  'not-allowed': 'Microphone / speech permission was denied.',
  'service-not-allowed': 'The speech service is not allowed in this browser.',
  'audio-capture': 'No microphone found.',
  'language-not-supported': `Language "${CONFIG.voiceLang}" is not supported.`,
};

export class VoiceInput extends InputModality {
  constructor(onCommand) {
    super('voice', onCommand);
    this.active = false;
    this.tracker = new CommandTracker();
    this.latencies = [];
    this.restartTimes = [];
  }

  // ------------------------------------------------------------------ lifecycle
  async start() {
    this.engine = CONFIG.voiceEngine === 'webspeech' ? 'webspeech' : 'vosk';
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (this.engine === 'webspeech' && !SR) {
      throw new Error('This browser has no speech recognition. Use Chrome / Edge, or set voiceEngine: "vosk".');
    }
    if (!window.isSecureContext) throw new Error('Speech input needs http://localhost or https://');

    this.active = true;
    this.fatal = false;
    this.buildPanel();
    this.setState('Asking for microphone…');

    // Created before the first await, i.e. still inside the Start click → allowed to run.
    this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch (err) {
      throw new Error(`Microphone not available (${err.name}). Allow microphone access in the address bar and try again.`);
    }
    if (!this.active) { this.stop(); return; } // user quit while the permission prompt was open

    this.startMeter();
    if (this.engine === 'vosk') {
      await this.startVosk();
    } else {
      this.setState('Connecting to speech service…');
      await this.startRecognition(SR);
    }
    if (!this.active) { this.stop(); return; }
  }

  stop() {
    this.active = false;
    if (this.voskNode) {
      this.voskNode.onaudioprocess = null;
      this.voskNode.disconnect();
      this.voskNode = null;
    }
    if (this.vosk) {
      try { this.vosk.remove(); } catch { /* model worker already gone */ }
      this.vosk = null;
    }
    if (this.rec) {
      this.rec.onresult = this.rec.onerror = this.rec.onend = this.rec.onstart = null;
      try { this.rec.abort(); } catch { /* already stopped */ }
      this.rec = null;
    }
    cancelAnimationFrame(this.meterRaf);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.audioSource = null;
    this.audioCtx?.close().catch(() => {});
    this.audioCtx = null;
    this.panel?.remove();
    this.panel = null;
  }

  // ------------------------------------------------------------------ vosk engine
  async startVosk() {
    this.setState('Loading speech model… (first time: ~45 MB download, then cached)');
    const model = await withTimeout(loadVoskModel(), 120000, 'Downloading the speech model timed out.');
    if (!this.active) return;

    const rec = new model.KaldiRecognizer(this.audioCtx.sampleRate, VOSK_GRAMMAR);
    this.vosk = rec;
    this.utterance = 0; // CommandTracker index: one per utterance (ends with a final "result")
    this.tracker.reset();
    rec.on('partialresult', (m) => this.handleVoskText(m?.result?.partial ?? '', false));
    rec.on('result', (m) => this.handleVoskText(m?.result?.text ?? '', true));

    // Feed the same microphone stream that drives the level meter into the recogniser.
    // ScriptProcessor is deprecated but simple and still supported everywhere; 2048 samples ≈ 46 ms.
    const node = this.audioCtx.createScriptProcessor(2048, 1, 1);
    node.onaudioprocess = (e) => { if (this.vosk) this.vosk.acceptWaveform(e.inputBuffer); };
    this.audioSource.connect(node);
    node.connect(this.audioCtx.destination); // required for onaudioprocess to fire (outputs silence)
    this.voskNode = node;
    this.setState('Listening – say “left” or “right”', 'ok');
  }

  handleVoskText(text, isFinal) {
    const now = performance.now();
    const clean = text.replace(/\[unk\]/g, '').trim();
    if (clean) this.showTranscript(clean, isFinal);
    for (const dir of this.tracker.update(this.utterance, clean)) {
      const latency = this.takeOnsetLatency(now);
      this.emit(dir, {
        engine: 'vosk',
        transcript: clean,
        final: isFinal,
        onsetToCommandMs: latency,
      }, now);
      this.showCommand(dir, latency);
    }
    if (isFinal) this.utterance += 1;
  }

  // ------------------------------------------------------------------ webspeech engine
  startRecognition(SR) {
    const rec = new SR();
    rec.lang = CONFIG.voiceLang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    this.rec = rec;

    rec.onresult = (e) => this.handleResult(e);
    rec.onerror = (e) => this.handleError(e);
    rec.onend = () => this.handleEnd();

    return new Promise((resolve, reject) => {
      let timer;
      const fail = (err) => {
        clearTimeout(timer);
        this.pendingStart = null;
        this.fatal = true;
        reject(err);
      };
      timer = setTimeout(() => fail(new Error('Speech recognition did not start (timeout). Check the internet connection.')), 8000);
      this.pendingStart = { fail };

      rec.onstart = () => {
        this.tracker.reset(); // result indices restart at 0 in every session
        this.setState('Listening – say “left” or “right”', 'ok');
        if (this.pendingStart) {
          clearTimeout(timer);
          this.pendingStart = null;
          resolve();
        }
      };
      rec.start();
    });
  }

  handleResult(e) {
    const now = performance.now();
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i];
      const text = res[0].transcript.trim();
      this.showTranscript(text, res.isFinal);

      for (const dir of this.tracker.update(i, text)) {
        const latency = this.takeOnsetLatency(now);
        this.emit(dir, {
          engine: 'webspeech',
          transcript: text,
          final: res.isFinal,
          confidence: Math.round((res[0].confidence || 0) * 100) / 100,
          onsetToCommandMs: latency,
        }, now);
        this.showCommand(dir, latency);
      }
    }
  }

  handleError(e) {
    const message = FATAL_ERRORS[e.error];
    if (this.pendingStart) {
      this.pendingStart.fail(new Error(message ?? `Speech recognition error: ${e.error}`));
      return;
    }
    if (e.error === 'no-speech' || e.error === 'aborted') return; // normal; onend restarts
    if (message) {
      this.fatal = true;
      this.setState(message, 'error');
      return;
    }
    this.setState(
      e.error === 'network' ? 'Network error – speech service unreachable, retrying…' : `Error "${e.error}" – retrying…`,
      'warn',
    );
  }

  // Chrome ends a session after some silence (and after ~60 s anyway) → restart it.
  handleEnd() {
    if (!this.active || this.fatal || this.pendingStart) return;
    const now = performance.now();
    this.restartTimes = this.restartTimes.filter((t) => now - t < 5000);
    this.restartTimes.push(now);
    if (this.restartTimes.length > 6) {
      this.setState('Speech recognition keeps stopping – check internet / microphone.', 'error');
      return;
    }
    try { this.rec.start(); } catch (err) { console.warn('restart failed', err); }
  }

  // ------------------------------------------------------------------ mic level + speech onset
  startMeter() {
    const ctx = this.audioCtx;
    ctx.resume?.();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    this.audioSource = ctx.createMediaStreamSource(this.stream); // also feeds the vosk engine
    this.audioSource.connect(analyser);
    const buf = new Float32Array(analyser.fftSize);

    this.noise = 0.01;          // running estimate of background noise (RMS)
    this.speaking = false;
    this.lastLoud = -Infinity;
    this.onset = null;          // performance.now() when the current utterance started

    const tick = () => {
      if (!this.active || !this.panel) return;
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / buf.length);
      const now = performance.now();

      if (!this.speaking) this.noise = this.noise * 0.98 + rms * 0.02;
      const threshold = Math.max(0.01, this.noise * 3);
      if (rms > threshold) {
        if (!this.speaking && now - this.lastLoud > 300) this.onset = now; // a new utterance
        this.speaking = true;
        this.lastLoud = now;
      } else if (now - this.lastLoud > 150) {
        this.speaking = false;
      }

      this.ui.level.style.width = `${Math.min(100, (rms / 0.15) * 100)}%`;
      this.panel.classList.toggle('speaking', this.speaking);
      this.meterRaf = requestAnimationFrame(tick);
    };
    tick();
  }

  takeOnsetLatency(now) {
    if (this.onset == null || now - this.onset > 4000) return null;
    const latency = Math.round(now - this.onset);
    this.onset = null; // one latency per utterance
    this.latencies.push(latency);
    return latency;
  }

  // ------------------------------------------------------------------ panel UI
  buildPanel() {
    const panel = document.createElement('div');
    panel.className = 'voice-panel';
    panel.innerHTML = `
      <div class="vp-status">
        <span class="vp-mic">🎤</span>
        <span class="vp-state"></span>
        <div class="vp-meter"><div class="vp-level"></div></div>
      </div>
      <div class="vp-debug ${CONFIG.debugPanel ? '' : 'hidden'}">
        <span class="vp-key">Heard</span><span class="vp-transcript">–</span>
        <span class="vp-key">Command</span><span class="vp-command">–</span>
        <span class="vp-key">Latency</span><span class="vp-latency" title="speech onset → command recognised">–</span>
      </div>`;
    document.getElementById('game-canvas').after(panel);
    this.panel = panel;
    this.ui = {
      state: panel.querySelector('.vp-state'),
      level: panel.querySelector('.vp-level'),
      transcript: panel.querySelector('.vp-transcript'),
      command: panel.querySelector('.vp-command'),
      latency: panel.querySelector('.vp-latency'),
    };
  }

  setState(text, kind = '') {
    if (!this.panel) return;
    this.ui.state.textContent = text;
    this.ui.state.className = `vp-state ${kind}`;
  }

  showTranscript(text, isFinal) {
    if (!this.panel) return;
    this.ui.transcript.textContent = `“${text}”${isFinal ? '' : ' …'}`;
    this.ui.transcript.classList.toggle('interim', !isFinal);
  }

  showCommand(dir, latency) {
    if (!this.panel) return;
    this.ui.command.textContent = dir === 'left' ? '◀ LEFT' : 'RIGHT ▶';
    this.ui.command.className = `vp-command ${dir}`;
    const n = this.latencies.length;
    const avg = n ? Math.round(this.latencies.reduce((a, b) => a + b, 0) / n) : null;
    this.ui.latency.textContent =
      `${latency != null ? `${latency} ms` : 'n/a'}` + (avg != null ? `   (avg ${avg} ms, n=${n})` : '');
  }
}
