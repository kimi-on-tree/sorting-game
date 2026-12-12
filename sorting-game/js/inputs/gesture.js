// Mode 3: mid-air hand gesture – swipe left / right in front of the webcam.
//
// TODO (not implemented yet). Suggested approach – MediaPipe Hand Landmarker
// (@mediapipe/tasks-vision, runs fully in the browser):
//   1. navigator.mediaDevices.getUserMedia({ video: true }) → hidden or small <video> preview
//   2. Each frame: detect hand landmarks, track the wrist (landmark 0) x-position.
//   3. If x moves more than a threshold within ~300 ms → swipe; take the sign as direction.
//      Remember the webcam image is MIRRORED: the user's "left" is the image's right.
//   4. Add a cooldown (~500 ms) so one swipe doesn't fire twice.
//   5. this.emit('left' | 'right', { dx, durationMs }, detectionTimestamp)
// stop(): stop the detection loop and call track.stop() on the camera stream.
// After implementing, set `available: true` for 'gesture' in inputs/index.js.

import { InputModality } from './base.js';

export class GestureInput extends InputModality {
  constructor(onCommand) {
    super('gesture', onCommand);
  }

  async start() {
    throw new Error('Gesture input is not implemented yet.');
  }

  stop() {}
}
