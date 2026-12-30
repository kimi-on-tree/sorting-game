// Distances are fractions of the camera width, independent of resolution.
const MIN_DISTANCE = 0.14;
const WINDOW_MS = 300;
const FAST_DISTANCE = 0.07;
const FAST_WINDOW_MS = 150;
const MAX_GAP_MS = 110;

export class SwipeDetector {
  samples = [];

  update(palm, time, aspectRatio) {
    // A blurred frame can lose the hand mid-swipe. Bridge a short gap only.
    const last = this.samples.at(-1);
    if (last && time - last.time > MAX_GAP_MS) this.samples = [];
    if (!palm) return null;

    // Mirror raw camera coordinates so positive dx means the player's right.
    const x = 1 - palm.x;
    const y = palm.y / aspectRatio;
    this.samples = this.samples.filter((point) => time - point.time <= WINDOW_MS);
    this.samples.push({ x, y, time, wristX: palm.wristX });

    // Use the most recent qualifying start so resting frames don't inflate duration.
    for (let i = this.samples.length - 2; i >= 0; i--) {
      const start = this.samples[i];
      const dx = x - start.x;
      const duration = time - start.time;
      const threshold = duration <= FAST_WINDOW_MS ? FAST_DISTANCE : MIN_DISTANCE;
      if (Math.abs(dx) < threshold || Math.abs(dx) < Math.abs(y - start.y) * 1.5) continue;

      if (start === last) {
        // A quick flick may span just two frames. Require the wrist to confirm it.
        const wristRatio = (start.wristX - palm.wristX) / dx;
        const wristAgrees = wristRatio > 0.6 && wristRatio < 1.4;
        if (duration > 85 || Math.abs(dx) > 0.22 || !wristAgrees) continue;
      } else {
        const crossed = this.samples.slice(i + 1, -1).some((point) => {
          const progress = (point.x - start.x) / dx;
          return progress > 0.1 && progress < 0.9;
        });
        if (!crossed) continue;
      }

      this.samples = [];
      return {
        direction: dx < 0 ? 'left' : 'right',
        dx: Number(dx.toFixed(3)),
        durationMs: Math.round(duration),
      };
    }
    return null;
  }
}
