# Sort It! – Multimodal Sorting Game (DT2140)

Items fall from the top. Sort **Fruit → LEFT** and **Trash → RIGHT**.
Each item falls faster than the previous one. The same game can be played with
different input modalities (buttons, voice, hand gesture, eye tracking).

## What the study investigates

**Research question:** How do different input modalities compare in a fast, time-pressured
binary choice task, in terms of speed and accuracy, and at what speed does each one stop
being usable?

The game is only a controlled task; the **input modality is the one thing that changes**:

| Condition | Input | Role |
|---|---|---|
| Buttons | Click LEFT / RIGHT on screen | **Baseline** (familiar, fast input) |
| Voice | Say "left" / "right" (laptop microphone) | Compared with the baseline |
| Hand gesture | Gesture at the webcam | Compared with the baseline |
| Eye tracking | Look at the bin (laptop webcam, WebGazer.js) | Compared with the baseline |

### Design decisions (and why)

- **Same game for every modality.** Items, rules, feedback and difficulty curve are identical;
  each modality only sends "left" / "right" to the shared game core. Any difference in
  results can therefore be attributed to the modality.
- **The sorting decision is deliberately easy** (fruit vs. trash). Mistakes should come from the
  input method, not from not knowing the answer.
- **Difficulty = time pressure.** The time an item needs to reach the "too slow" line shrinks
  from 2.0 s (item 1) to 0.5 s (item 30) – see `js/config.js`. Every modality starts easy and
  is pushed towards its limit; where it starts to miss is its **speed limit**.
- **Buttons are the baseline and may stay near 100 %.** That shows the task itself is doable,
  so lower scores in the other conditions are caused by the modality.
- Difficulty depends on the **item number, not elapsed time**, so a slow modality does not get
  easier items.

### What we measure (logged automatically, one row per item)

- **Accuracy**: correct / wrong / too slow (miss) for each item.
- **Reaction time** (`rtMs`): item appears → command recognised, including the system's
  recognition delay.
- **Time available** (`timeLimitMs`): lets us plot accuracy against speed per modality.
- **Recognition latency** (voice: `onsetToCommandMs`): start of speech → command recognised.

Planned analysis: compare each modality with the baseline – accuracy as a function of
`timeLimitMs`, the speed at which accuracy drops, and the extra reaction time compared with buttons.

First pilot (1 person, old curve 2.5 → 0.5 s): buttons 100 % / 559 ms, voice 80 % / 916 ms.

### Still to decide as a group

- [ ] Hypotheses (e.g. expected ranking of the modalities)
- [ ] Subjective measures after each condition (e.g. a workload or usability questionnaire)
- [ ] Number of participants and how to recruit them
- [ ] Order of conditions per participant (e.g. counterbalanced, so later conditions don't benefit from practice)
- [ ] Practice round before each condition
- [ ] Final difficulty curve (after pilots of gesture and eye tracking)

## Getting started (for teammates)

You only need **Google Chrome** and **Python 3**. No other installation.

> ⚠️ Double-clicking `index.html` will show a blank/broken page.
> The game must be opened through a small local web server (step 3). This is normal.

### 1. Get the code

**Option A – with Git (needed if you will change code):**
```bash
git clone https://github.com/kimi-on-tree/sorting-game.git
```
Then create your own branch before changing anything – see
[Working on the code: your own branch](#working-on-the-code-your-own-branch).

**Option B – no Git (only to play / test):**
On the GitHub repo page click the green **Code** button → **Download ZIP**, then unzip it
(e.g. to your Desktop). You get a folder called `sorting-game` (or `sorting-game-main`).
You cannot upload changes from a ZIP copy.

### 2. Check that Python is installed

Open a terminal:
- **Mac:** press `Cmd + Space`, type **Terminal**, press Enter.
- **Windows:** press the Windows key, type **cmd**, press Enter.

Type:
```bash
python3 --version      # Mac
python --version       # Windows
```
If you see something like `Python 3.12.1`, you are good.
If not, install it from <https://www.python.org/downloads/>
(**Windows:** tick **"Add python.exe to PATH"** on the first installer screen).

### 3. Start the game

In the terminal, go into the code folder. Easiest way: type `cd ` (with a space), then
**drag the `sorting-game` folder into the terminal window** and press Enter.

Then start the server:
```bash
python3 serve.py     # Mac
python serve.py      # Windows
```
You should see `Open http://localhost:8000`. **Leave this terminal window open** while playing.

(`serve.py` is the same as `python -m http.server`, but it stops the browser from caching old
code files. With plain `http.server`, an edited `.js` file can be mixed with an old cached one
and the game breaks in strange ways.)

### 4. Play

Open **Chrome** and go to: **<http://localhost:8000>**

Enter a participant ID, choose a mode, press **Start**.

### 5. Stop

Go back to the terminal and press `Ctrl + C` (also on Mac). Then you can close it.

### Troubleshooting

| Problem | Fix |
|---|---|
| Blank page / nothing happens | You opened the file directly. Use `http://localhost:8000` (step 3–4). |
| `python3: command not found` (Mac) / `'python' is not recognized` (Windows) | Install Python (step 2). On Windows try `py serve.py`. |
| `Address already in use` | Port 8000 is busy. Use another number, e.g. `python3 serve.py 8080`, then open `http://localhost:8080`. |
| Page shows a list of files instead of the game | You started the server in the wrong folder. `cd` into the folder that contains `index.html`. |
| Old version still showing after `git pull` | Hard-refresh Chrome: `Cmd + Shift + R` (Mac) / `Ctrl + Shift + R` (Windows). |
| Mic / camera not working (later modes) | Use Chrome, open via `localhost` (not an IP address), and click **Allow** when asked. |

**Alternative for VS Code users:** install the **Live Server** extension, open the folder,
right-click `index.html` → **Open with Live Server**.

## Working on the code: your own branch

Everyone works on **their own branch**. Nobody commits directly to `main`.
Changes reach `main` only through a **Pull Request** on GitHub, so one person's half-finished
work never breaks the game for everyone else.

### Once: set up

1. Install Git if `git --version` gives an error:
   **Windows:** <https://git-scm.com/download/win> (keep the default options) ·
   **Mac:** running `git --version` offers to install it.
2. Ask the repo owner to add you as a **collaborator** on GitHub
   (repo → Settings → Collaborators). Accept the invitation e-mail.
3. Clone the repo (step 1, Option A) and go into the folder:
   ```bash
   cd sorting-game
   ```
4. Create your branch and upload it. Use your name (lowercase, no spaces), e.g. `anna`:
   ```bash
   git switch -c <your-name>
   git push -u origin <your-name>
   ```
   The first push may open a browser window to log in to GitHub.

### Every time you start working

```bash
git switch <your-name>        # 1. make sure you are on YOUR branch
git fetch origin              # 2. download what others merged into main
git merge origin/main         # 3. bring it into your branch
```
Step 2–3 keep your branch close to `main`, so merging back later is easy.

### Save and upload your work
```bash
git status                    # see what you changed
git add .
git commit -m "Short description, e.g. gesture: detect hand position"
git push
```

Check which branch you are on any time with `git status` (first line: `On branch ...`).

### When a feature works: Pull Request into `main`

1. Bring in the latest `main` (`git fetch origin` + `git merge origin/main`) and test the game once more.
2. `git push`.
3. On GitHub, open the repo → **Pull requests** → **New pull request** →
   base: `main`, compare: `<your-name>` → **Create pull request**.
   Write in a few lines what you changed and how to test it.
4. Another group member tries it and clicks **Merge pull request**.
5. Keep working on your branch afterwards (start again with "Every time you start working").

### If something goes wrong

| Situation | What to do |
|---|---|
| `git merge` says **CONFLICT** | Two people changed the same lines. Open the files it lists in VS Code, choose the right version in the highlighted blocks (**Accept Current / Incoming / Both**), then `git add .` and `git commit`. Unsure? Ask in the group chat before committing. |
| `git push` is rejected (`fetch first`) | Run `git pull`, then `git push` again. |
| You committed on `main` by mistake (not pushed yet) | `git switch -c <your-name>-fix` keeps your work on a new branch; ask the group how to continue. |
| You changed `js/config.js` only to try something | Don't commit it: `git restore js/config.js`. Shared settings (speed, items) are agreed in the group first. |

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
    voice.js          ✅ Mode 2: speech (Vosk, local, restricted to left/right)
    gesture.js        ✅ Mode 3: webcam hand gesture (MediaPipe)
    gesture-worker.js    hand landmark detection in a Web Worker
    swipe.js             palm motion → left / right
    eyetracker.js     ✅ Mode 4: webcam eye tracking (WebGazer, dwell selection)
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

The time an item needs to reach the "too slow" line shrinks linearly from `firstItemSec`
(item 1) to `lastItemSec` (last item); see `js/config.js`. The logged `speed` is the resulting
px/s on the 800×600 canvas.
Speed depends on the **item number**, not elapsed time, so every modality faces the same speed curve.

## Voice mode

- Default engine (`voiceEngine: 'vosk'` in `config.js`): [Vosk](https://alphacephei.com/vosk/) runs
  **locally in the browser** with its vocabulary restricted to "left" / "right". Commands fire on
  partial results, ~0.3–0.4 s after you start speaking. No audio leaves the computer.
- First start downloads ~45 MB (library + English model), then the browser caches it.
  Needs internet the first time only.
- The panel under the game shows mic level, what was heard, and the latency.
  `extra.onsetToCommandMs` in the CSV = speech onset → command recognised.
- Words that *sound* like the commands also trigger them ("write" → right, "light"/"lift" → left).
  Unrelated words ("hello", "up", "okay", …) are ignored.
- Alternative: `voiceEngine: 'webspeech'` (Chrome's cloud dictation). Less reliable for single words.

## Hand gesture mode

Select **Hand gesture**, press **Start** and allow camera access in Chrome. The first
load needs internet for MediaPipe and its hand model. Frames are processed locally.
Hold one hand near the centre of the mirrored preview to start the countdown.
Swipe to your left for fruit or right for trash, then bring your hand back during feedback.
Keep your wrist in view. With `debugPanel` enabled, the top bar shows tracking status,
the last direction and the detected motion duration.

The detector tracks the palm using the wrist and four knuckles. Swipe horizontally
by 7% of the frame width within 150 ms, or 14% within 300 ms. A two-frame flick
also needs matching wrist motion. Each item starts with a fresh motion history.
Only frames sampled while the item is falling count, so returning your hand during
feedback cannot block the next swipe. In the CSV, `extra`
includes signed displacement `dx` (positive to your right), `durationMs` for the
qualifying motion segment and `frameToCommandMs` from sampling the last video frame
to receiving its tracking result. The latter excludes camera capture latency.

## Eye-tracking mode

- Uses the **laptop webcam** with [WebGazer.js](https://webgazer.cs.brown.edu) (runs in the browser;
  no Tobii or other hardware). First start downloads ~2 MB library + face model; needs internet.
  Video is processed locally and never leaves the computer.
- **Calibration** (first round after loading the page): centre your face in the camera preview,
  then click each of the 9 dots **once** and keep looking at it until it turns green (~1 s).
  Then a check step: look at the
  left / right bin, the side should light up. Press **Start game** (or **Recalibrate**).
  Later rounds reuse the calibration and only show the check step.
- **Selection = dwell:** the canvas is split into LEFT | centre | RIGHT columns
  (`eyeZoneWidth` in `config.js`). Looking into a side column for `eyeDwellMs` (400 ms) selects it.
  The gaze must return to the centre before the next command (avoids accidental repeats).
  Height is ignored on purpose: webcam gaze is much less precise than a dedicated eye tracker
  (~2–5° error vs. ~0.5–1°).
- **Drift correction** (`eyeDriftCorrection`): webcam gaze slowly drifts when the head moves.
  Since players mostly look at the falling item in the centre, the median gaze of the last 6 s is
  used as the current centre and the zones move with it. The debug panel shows the current `Drift`.
- Logged in `extra`: `dwellMs` (zone entered → command), `gazeX` (raw canvas x), `driftX`, `sampleHz`.
  `rtMs` **includes** the dwell time; subtract `dwellMs` to get the time the eyes reached the bin.
- Tips: even light on the face (no bright window behind), keep the head still, laptop on a table.
  If the dot drifts, press Quit → Start and choose **Recalibrate**.
- The camera stays on after the first round (paused); reload the page to switch it off.

## Logged data (one row per item)

`participant, mode, sessionId, sessionStart, trial, item, category, correctSide, response,
outcome (correct|wrong|miss), rtMs, timeLimitMs, speed, source, extra, timestamp`

`timeLimitMs` = time this item needed to reach the "too slow" line (the time available to respond).
`rtMs` = time from the item appearing to the command being recognised
(so for speech/gesture it includes recognition latency).

## Before user testing

Full procedure for organisers and instructions for participants: see [TESTING.md](TESTING.md).

- Set `debugKeyboard: false` and `debugPanel: false` in `config.js`.
- Start voice mode once on the test laptop beforehand, so the speech model is already downloaded and cached.
- Eye tracking: calibrate every participant (reload the page between participants so the previous
  person's calibration is not reused).
- Optionally set `seed` to a number so everyone gets the same item order.
- Use "Download all sessions (CSV)" at the end of the day; data lives in that browser's localStorage.
