# Sort It! – Multimodal Sorting Game (DT2140)

Items fall from the top. Sort **Fruit → LEFT** and **Trash → RIGHT**.
Each item falls faster than the previous one. The same game can be played with
different input modalities (buttons, voice, hand gesture, eye tracking).

## Run it

ES modules need a local web server (opening `index.html` as `file://` will NOT work):

```bash
cd sorting-game
python -m http.server 8000      # on Windows use `python`, not `python3`
# open http://localhost:8000 in Chrome
```

`localhost` counts as a secure context, so the microphone and camera will also work there later.

## Project structure

```
index.html            3 screens: menu → game → results
style.css
js/
  config.js           ALL tunable parameters (speed curve, #items, seed, debug keys...)
  items.js            item pool + categories + balanced sequence builder
  rng.js              seedable random (for reproducible item order)
  game.js             core game loop & rules – shared by every mode
  renderer.js         canvas drawing only
  logger.js           per-trial logging → CSV (also saved in localStorage)
  sound.js            correct / wrong / miss beeps (Web Audio)
  main.js             screens, mode selection, wiring input ↔ game
  inputs/
    base.js           InputModality base class (the interface every mode implements)
    button.js         ✅ Mode 1: on-screen buttons
    voice.js          ✅ Mode 2: speech (Web Speech API, Chrome / Edge)
    gesture.js        ⏳ Mode 3: webcam hand gesture (stub + hints)
    eyetracker.js     ⏳ Mode 4: Tobii eye tracker (stub + hints)
    index.js          registry shown on the menu (set available: true when done)
```

## How a modality plugs in

```
 ButtonInput / VoiceInput / GestureInput / EyeTrackerInput
                │  this.emit('left' | 'right', extra)
                ▼
        game.handleCommand(direction, { source, timestamp, extra })
                │
                ▼
     Game: sort item → feedback → log trial → next item (faster)
```

To add a modality: extend `InputModality`, implement `start()` / `stop()`,
call `this.emit(...)` when a command is detected, and set `available: true` in `inputs/index.js`.

## Difficulty

`speed(i) = min(maxSpeed, baseSpeed + speedIncrement × i)` (px/s on an 800×600 canvas).
Speed depends on the **item number**, not elapsed time, so every modality faces the same speed curve.

## Logged data (one row per item)

`participant, mode, sessionId, sessionStart, trial, item, category, correctSide, response,
outcome (correct|wrong|miss), rtMs, speed, source, extra, timestamp`

`rtMs` = time from the item appearing to the command being recognised
(so for speech/gesture it includes recognition latency).

## Voice mode

- Chrome or Edge only; needs internet (recognition runs on Google / Microsoft servers –
  mention this in the consent form).
- Commands fire on the *interim* transcript, so they don't wait for the end of the sentence.
- Misrecognitions ("write" for "right", "lift" for "left") are mapped in `WORDS` at the top of
  `js/inputs/voice.js`. Watch the **Heard** line in the debug panel and add what you see.
- `extra.onsetToCommandMs` in the log = time from speech onset (mic level threshold) to the
  recognised command, i.e. the recognition latency. Use it to tune the speed curve.

## Before user testing

- Set `debugKeyboard: false` and `debugPanel: false` in `config.js`.
- Optionally set `seed` to a number so everyone gets the same item order.
- Use "Download all sessions (CSV)" at the end of the day; data lives in that browser's localStorage.
