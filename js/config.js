// All tunable game parameters live here, so the group can tweak difficulty
// without touching the game logic.

export const CONFIG = {
  // ---- session ----
  totalItems: 30,          // items per round (same for every mode → fair comparison)
  countdownSeconds: 3,     // "3, 2, 1" before the first item

  // ---- difficulty: every item falls faster than the previous one ----
  // Set as the TIME an item needs from appearing to the "too slow" line (= time to respond).
  // It shrinks linearly from firstItemSec (item 1) to lastItemSec (last item).
  // Difficulty depends on the item index, NOT on elapsed time, so a slow modality
  // (e.g. speech) gets exactly the same curve as a fast one (buttons).
  // The range is deliberately wide: easy for every modality at the start, too fast for every
  // modality at the end. Where each modality starts to miss = its speed limit (compare that).
  // Buttons are the BASELINE: they may stay near 100% (shows the task itself is doable).
  // The end of the range must challenge the fastest NON-baseline modality (voice / gesture / eye).
  // Pilot (1 person, 2026-12-12) with 2.5 → 0.5: buttons 100% / 559 ms, voice 80% / 916 ms.
  firstItemSec: 2.0,
  lastItemSec: 0.5,

  // ---- timing of the feedback animation (ms) ----
  sortAnimMs: 350,         // item slides into the chosen bin
  feedbackMs: 450,         // ✓ / ✗ / missed banner stays on screen
  gapMs: 250,              // short pause before the next item

  // ---- randomness ----
  // null → a new random order every round.
  // A number (e.g. 42) → the same item order every time (reproducible experiments).
  seed: null,

  // ---- feedback output ----
  soundFeedback: true,     // short beeps for correct / wrong / missed

  // ---- voice mode ----
  // 'vosk'     : local recogniser restricted to "left"/"right". Recommended (reliable, ~0.4 s, offline after first load).
  // 'webspeech': Chrome / Edge cloud dictation. Often misses single short words.
  voiceEngine: 'vosk',
  // vosk engine: English model (~41 MB, cached after the first download). For the user study,
  // consider downloading it once into the project (e.g. models/) and pointing this at the local file.
  voskModelUrl: 'https://ccoreilly.github.io/vosk-browser/models/vosk-model-small-en-us-0.15.tar.gz',
  voiceLang: 'en-US',      // webspeech engine: recogniser language

  // eye tracking (webcam)
  eyeDwellMs: 400,          // how long to look at a bin before it counts
  eyeZoneWidth: 0.33,       // width of each side zone, as a fraction of the canvas
  eyeSmoothingSamples: 3,   // average over the last few gaze points
  eyeShowGazeDot: true,
  eyeDriftCorrection: true,
  eyeDriftWindowMs: 6000,   // time window for the drift correction

  // ---- development ----
  // Arrow keys ← → work in ANY mode. Handy while building the other modalities.
  // Turn OFF for user testing (trials from the keyboard are logged with source "keyboard-debug").
  debugKeyboard: true,

  // Shows recogniser details under the game (voice: transcript, command, latency).
  // Turn OFF for user testing so every modality looks the same to participants.
  debugPanel: true,

  // Logical canvas size; the canvas is scaled with CSS, game logic always uses these units.
  canvas: { width: 800, height: 600 },
};
