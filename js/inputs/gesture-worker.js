// Run synchronous MediaPipe inference off the game's animation thread.
const LIB = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

async function load() {
  const { FilesetResolver, HandLandmarker } = await import(`${LIB}/vision_bundle.mjs`);
  const files = await FilesetResolver.forVisionTasks(`${LIB}/wasm`);
  const detector = await HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: MODEL },
    runningMode: 'VIDEO',
    numHands: 1,
  });

  self.onmessage = ({ data: { frame, time } }) => {
    try {
      const hand = detector.detectForVideo(frame, time).landmarks[0];
      // The wrist and four knuckles are steadier than fingertips during a fast swipe.
      let palm = null;
      if (hand) {
        const [wrist, index, middle, ring, little] = [hand[0], hand[5], hand[9], hand[13], hand[17]];
        palm = {
          x: (wrist.x + index.x + middle.x + ring.x + little.x) / 5,
          y: (wrist.y + index.y + middle.y + ring.y + little.y) / 5,
          wristX: wrist.x,
        };
      }
      self.postMessage({ palm, time });
    } finally {
      frame.close();
    }
  };
  self.postMessage({ ready: true });
}

load().catch((err) => {
  console.error(err);
  self.postMessage({ error: 'Could not load hand tracking. Check your internet connection and WebGL, then retry.' });
});
