// Mode 4: eye tracking with a Tobii eye tracker.
//
// TODO (not implemented yet). A browser cannot talk to a Tobii device directly, so:
//   1. Run a small local "bridge" program that reads gaze data with Tobii's SDK
//      (which SDK depends on the tracker model) and sends it over a WebSocket,
//      e.g. ws://localhost:8765, as JSON { x, y } in normalised screen coordinates.
//   2. Here: open the WebSocket in start(), convert gaze to canvas coordinates.
//   3. Use DWELL selection: if gaze stays on the left / right bin for e.g. 400 ms → emit.
//      (Avoids the "Midas touch" problem – just looking at something shouldn't select it.)
//   4. Optionally draw a gaze cursor / dwell progress ring for feedback.
// stop(): close the WebSocket.
// After implementing, set `available: true` for 'eye' in inputs/index.js.

import { InputModality } from './base.js';

export class EyeTrackerInput extends InputModality {
  constructor(onCommand) {
    super('eye', onCommand);
  }

  async start() {
    throw new Error('Eye-tracker input is not implemented yet.');
  }

  stop() {}
}
