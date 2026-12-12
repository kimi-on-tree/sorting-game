// All tunable game parameters live here, so the group can tweak difficulty
// without touching the game logic.

export const CONFIG = {
  // ---- session ----
  totalItems: 30,          // items per round (same for every mode → fair comparison)
  countdownSeconds: 3,     // "3, 2, 1" before the first item

  // ---- difficulty: falling speed grows with each item ----
  // speed(i) = min(maxSpeed, baseSpeed + speedIncrement * i)   [canvas px / second]
  // Difficulty depends on the item index, NOT on elapsed time, so a slow modality
  // (e.g. speech) gets exactly the same speed curve as a fast one (buttons).
  baseSpeed: 110,
  speedIncrement: 12,
  maxSpeed: 480,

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
  voiceLang: 'en-US',      // recogniser language (Chrome / Edge Web Speech API)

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
