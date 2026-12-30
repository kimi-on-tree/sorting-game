# User Testing Guide

This guide has two parts:

- **[Part 1 – For the test organiser](#part-1--for-the-test-organiser)**: setting up the laptop,
  running a session, entering participant IDs and saving the results.
- **[Part 2 – Instructions for participants](#part-2--instructions-for-participants)**: what to tell
  the participant for each input mode. You can read it aloud or show it on a second screen.

For installing and starting the game, see [README.md → Getting started](README.md#getting-started-for-teammates).

---

## Part 1 – For the test organiser

### 1.1 Prepare the test laptop (once, before the first participant)

1. **Use one laptop and one browser for the whole study.** Use Google Chrome, but not an incognito
   window: incognito deletes the saved results when it is closed.
2. **Always open the game at the same address: <http://localhost:8000>.** Results are stored
   in the browser *per address*. `localhost:8000`, `127.0.0.1:8000` and `localhost:8080` each
   have their own separate storage, so data saved at one is not visible at another.
3. **Turn off the developer options** in `js/config.js`, then restart `serve.py` and reload the page:
   ```js
   debugKeyboard: false,   // otherwise the arrow keys also sort items
   debugPanel: false,      // hides recogniser details so all modes look the same
   ```
   Do not commit this change. Restore it with `git restore js/config.js` after the study.
   With `debugPanel: false`, the camera preview in hand gesture mode is only shown during setup
   and is hidden during the round.
4. **Agree on the other shared settings with the group** and keep them the same for every
   participant: `seed` (same item order for everyone or not), `eyeShowGazeDot` (whether the
   participant sees their gaze dot), the difficulty curve (`firstItemSec` / `lastItemSec`).
5. **Download the models in advance.** Play one short round in each mode (voice, hand gesture,
   eye tracking) using ID `TEST`. This downloads the speech model (~45 MB), the hand model and
   the eye tracker, and lets you allow microphone and camera access once. You still need an
   internet connection during the study.
6. **Remove the test data** (optional, see [1.5](#15-where-the-results-are-saved)), so the
   result file only contains real participants.

### 1.2 Prepare the room

- Quiet room (voice mode). No one else talking near the microphone.
- Even light on the participant's face, no bright window behind them (eye tracking and gesture).
- Laptop on a table, participant seated at a normal distance. Only the participant in the camera image.
- Plug in the laptop charger: camera tracking is slower on battery saving mode.

### 1.3 Run a session (one participant)

1. **Reload the page** (`F5`) before each new participant. This forces a new eye-tracking
   calibration and switches off the camera from the previous participant.
2. **Type the participant ID** in the *Participant ID* field on the menu.
   - Use one fixed format, e.g. `P01`, `P02`, … Never use names (anonymous data).
   - The field keeps its value between rounds. **Change it for every new participant.**
   - If the field is empty, the rows are saved as `anonymous`. Avoid this.
   - Write the ID and the date on your session sheet (see [1.6](#16-session-sheet)).
3. **Choose the mode** for the first condition (see *Order of conditions* below) and press **Start**.
4. Give the participant the instructions for that mode ([Part 2](#part-2--instructions-for-participants)).
5. **Practice round (if the group decides to use one).** The game has no separate practice
   mode. Every round is saved. Use a different ID for practice, e.g. `P01-practice`, so you can
   filter it out later.
6. After the round, the **Results** screen shows accuracy, correct / wrong / too slow and mean
   reaction time. Press **Download this session (CSV)** (see [1.5](#15-where-the-results-are-saved)).
7. Press **Change mode** for the next condition (the ID stays), or **Play again** for another
   round in the same mode with the same ID.
8. After all conditions: give the questionnaire (if any), then reload the page for the next participant.

**Quit button:** pressing *Quit* during a round returns to the menu. The items played so far
are already saved, so the data contains an incomplete session. Write down that the round was
stopped and why (e.g. "camera lost the hand"), and repeat the condition if needed.

#### Order of conditions

Participants get better with practice, so do not use the same order for everyone. A balanced
order for 4 conditions (B = buttons, V = voice, G = hand gesture, E = eye tracking) is:

| Participant | 1st | 2nd | 3rd | 4th |
|---|---|---|---|---|
| P01, P05, P09, … | B | V | E | G |
| P02, P06, P10, … | V | G | B | E |
| P03, P07, P11, … | G | E | V | B |
| P04, P08, P12, … | E | B | G | V |

The final order (and whether buttons as the baseline always come first) is still a group decision.

### 1.4 Mode-specific notes for the organiser

| Mode | What to check |
|---|---|
| **Buttons** | Decide whether participants use the mouse or the touchpad, and use the same for everyone. |
| **Voice** | Wait until the panel says *"Listening – say 'left' or 'right'"* before the countdown. If it keeps failing, check the internet connection and microphone permission (address bar). |
| **Hand gesture** | The round starts only after a hand is seen in the centre of the camera image. If it says *"Show one hand"*, the hand is out of view or the light is too dark. |
| **Eye tracking** | Calibration takes about 1 minute. In the check step, ask the participant to look at the left and right bin: the correct side must light up. If not, press **Recalibrate**. Then press **Start game**. Calibration is kept until the page is reloaded. |

If a mode shows an error message, the round did not start and nothing was saved. Fix the
problem (permission, internet, light) and press **Start** again.

### 1.5 Where the results are saved

- **Automatically:** every item is saved immediately in the browser's local storage
  (`localStorage`, key `sortingGame.trials.v1`) of the test laptop. It survives a page reload or
  closing Chrome, but **not** clearing browser data, using another browser, or another address.
  Nothing is uploaded anywhere.
- **Download this session (CSV)** (results screen): only the round that just ended.
  File name: `trials_<ID>_<mode>_<sessionId>.csv`, e.g. `trials_P01_voice_m5x2k1.csv`.
- **Download all sessions (CSV)** (results screen): every row ever saved in this browser,
  including test and practice rounds. File name: `trials_all_sessions.csv`.
- Files go to Chrome's download folder (usually `Downloads`).

**Recommended routine:**

1. After each round: *Download this session*.
2. At the end of each test day: *Download all sessions* and copy the files to the group's shared
   folder (more than one copy).

**Removing test data before the study** (only after you downloaded a backup): open Chrome
DevTools (`F12`) → *Console*, and run:

```js
localStorage.removeItem('sortingGame.trials.v1')
```

**What is in the file** (one row per item): `participant`, `mode` (`button` / `voice` / `gesture` /
`eye`), `sessionId`, `trial`, `item`, `category`, `correctSide`, `response`,
`outcome` (`correct` / `wrong` / `miss`), `rtMs` (reaction time), `timeLimitMs`
(time available for this item), `speed`, `source`, `extra` (mode-specific details), `timestamp`.
See [README.md → Logged data](README.md#logged-data-one-row-per-item) for details.

### 1.6 Session sheet

Fill in one line per round, on paper or in a shared spreadsheet:

| Date | Participant ID | Order | Round | Mode | Practice? | Completed? | Notes (problems, recalibration, …) |
|---|---|---|---|---|---|---|---|
| 2027-01-10 | P01 | B V E G | 1 | button | no | yes | |
| 2027-01-10 | P01 | B V E G | 2 | voice | no | yes | said "light" once |

### 1.7 Checklist

Before the study:
- [ ] `debugKeyboard: false`, `debugPanel: false`, server restarted
- [ ] One round per mode played with ID `TEST` (models downloaded, permissions allowed)
- [ ] Test data removed (after backup)
- [ ] Order of conditions and session sheet ready

For each participant:
- [ ] Page reloaded (`F5`)
- [ ] New participant ID typed in
- [ ] CSV downloaded after each round
- [ ] Session sheet filled in

End of day:
- [ ] *Download all sessions* and copy to the shared folder

---

## Part 2 – Instructions for participants

### The game (read before the first round)

> Pictures fall from the top of the screen, one at a time.
> **Fruit goes to the LEFT bin. Trash goes to the RIGHT bin.**
> Sort each item before it reaches the line near the bottom; otherwise it counts as *too slow*.
> Every item falls a little faster than the one before, so at the end it is very hard –
> that is expected. Try to be as fast **and** as accurate as you can.
> You will hear a short sound for correct, wrong and too slow.
> Each round has 30 items, and starts after a 3-2-1 countdown.
> We test four different ways of controlling the game. We are testing the controls, not you.

### Buttons 🖱️

> Click the **◀ LEFT** button for fruit and the **RIGHT ▶** button for trash,
> below the game area.

### Voice 🎤

> Wait until the panel says **"Listening"**.
> Say **"left"** for fruit and **"right"** for trash. Say only that one word, clearly
> and at a normal volume. You don't need to shout.
> Please don't talk during the round, because other words can be misheard as a command.

### Hand gesture ✋

> The camera image is mirrored, like a mirror.
> 1. Hold **one hand** in front of the camera, near the **centre** of the image, until the
>    round starts.
> 2. For fruit, make a quick **swipe to your left**. For trash, a quick **swipe to your right**.
>    A short, fast sideways movement works best, not a slow one.
> 3. After each swipe, bring your hand **back to the centre** and wait for the next item.
> 4. Keep your wrist inside the camera image and use only one hand.

### Eye tracking 👁️

The organiser helps with the setup (about 1 minute):

> 1. **Face position:** sit comfortably and move until your face is inside the box in the
>    camera image. Then press **Continue**.
> 2. **Calibration:** 9 dots appear. Look at a dot and **click it once**, then **keep looking at it**
>    until it turns green (about 1 second). Do this for all 9 dots. Keep your head still.
> 3. **Check:** look at the left bin, then at the right bin. The side you look at should light up.
>    If it doesn't, tell the organiser (they can recalibrate).

During the game:

> Look at the falling item in the middle. To sort it, **look at the bin** – left for fruit,
> right for trash – and keep looking for a moment (less than half a second).
> Then **look back at the middle** before the next item.
> Only left or right matters, not up or down. Try to keep your head still during the round.
