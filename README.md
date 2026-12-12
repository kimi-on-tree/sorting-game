# Sort It! – Multimodal Sorting Game (DT2140)

Items fall from the top. Sort **Fruit → LEFT** and **Trash → RIGHT**.
Each item falls faster than the previous one. The same game can be played with
different input modalities (buttons, voice, hand gesture, eye tracking).

## Getting started (for teammates)

You only need **Google Chrome** and **Python 3**. No other installation.

> ⚠️ Double-clicking `index.html` will show a blank/broken page.
> The game must be opened through a small local web server (step 3). This is normal.

### 1. Get the code

**Option A – no Git (easiest):**
On the GitHub repo page click the green **Code** button → **Download ZIP**, then unzip it
(e.g. to your Desktop). You get a folder called `sorting-game` (or `sorting-game-main`).

**Option B – with Git:**
```bash
git clone https://github.com/<USERNAME>/sorting-game.git
```
To get the latest changes later: `cd sorting-game` then `git pull`.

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
python3 -m http.server 8000     # Mac
python -m http.server 8000      # Windows
```
You should see `Serving HTTP on ... port 8000`. **Leave this terminal window open** while playing.

### 4. Play

Open **Chrome** and go to: **<http://localhost:8000>**

Enter a participant ID, choose a mode, press **Start**.

### 5. Stop

Go back to the terminal and press `Ctrl + C` (also on Mac). Then you can close it.

### Troubleshooting

| Problem | Fix |
|---|---|
| Blank page / nothing happens | You opened the file directly. Use `http://localhost:8000` (step 3–4). |
| `python3: command not found` (Mac) / `'python' is not recognized` (Windows) | Install Python (step 2). On Windows try `py -m http.server 8000`. |
| `Address already in use` | Port 8000 is busy. Use another number, e.g. `python3 -m http.server 8080`, then open `http://localhost:8080`. |
| Page shows a list of files instead of the game | You started the server in the wrong folder. `cd` into the folder that contains `index.html`. |
| Old version still showing after `git pull` | Hard-refresh Chrome: `Cmd + Shift + R` (Mac) / `Ctrl + Shift + R` (Windows). |
| Mic / camera not working (later modes) | Use Chrome, open via `localhost` (not an IP address), and click **Allow** when asked. |

**Alternative for VS Code users:** install the **Live Server** extension, open the folder,
right-click `index.html` → **Open with Live Server**.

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
    voice.js          ⏳ Mode 2: speech (stub + hints)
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

## Before user testing

- Set `debugKeyboard: false` in `config.js`.
- Optionally set `seed` to a number so everyone gets the same item order.
- Use "Download all sessions (CSV)" at the end of the day; data lives in that browser's localStorage.