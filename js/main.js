// Entry point: screens, mode selection, and wiring Game <-> Input modality.

import { CONFIG } from './config.js';
import { Game } from './game.js';
import { Renderer } from './renderer.js';
import { Logger } from './logger.js';
import { Sound } from './sound.js';
import { MODALITIES } from './inputs/index.js';

const $ = (id) => document.getElementById(id);

const screens = {
  menu: $('screen-menu'),
  game: $('screen-game'),
  results: $('screen-results'),
};
function showScreen(name) {
  for (const [key, el] of Object.entries(screens)) el.classList.toggle('active', key === name);
}

const renderer = new Renderer($('game-canvas'), CONFIG.canvas.width, CONFIG.canvas.height);
const logger = new Logger();
const sound = new Sound(CONFIG.soundFeedback);

let selectedMode = null;
let game = null;
let input = null;

// ------------------------------------------------------------------ menu
function renderModeList() {
  const list = $('mode-list');
  list.innerHTML = '';
  for (const m of MODALITIES) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'mode-card';
    card.dataset.mode = m.id;
    card.disabled = !m.available;
    card.innerHTML = `
      <span class="mode-icon">${m.icon}</span>
      <span class="mode-name">${m.label}</span>
      <span class="mode-desc">${m.description}</span>
      ${m.available ? '' : '<span class="badge">Coming soon</span>'}`;
    card.addEventListener('click', () => selectMode(m));
    list.appendChild(card);
  }
}

function selectMode(mode) {
  selectedMode = mode;
  document.querySelectorAll('.mode-card').forEach((c) => {
    c.classList.toggle('selected', c.dataset.mode === mode.id);
  });
  $('btn-start').disabled = false;
}

// ------------------------------------------------------------------ game flow
async function startGame() {
  if (!selectedMode) return;
  const participantId = $('participant-id').value.trim() || 'anonymous';

  sound.unlock(); // must happen inside the click handler
  showScreen('game');
  $('mode-label').textContent = `${selectedMode.icon} ${selectedMode.label}`;
  renderer.resize();
  renderer.drawIdle(); // bins are visible while the input starts / calibrates

  game = new Game({
    renderer,
    logger,
    sound,
    modeLabel: selectedMode.label,
    onEnd: endGame,
  });

  // Continuous motion inputs need to distinguish a new trial from a return movement.
  const thisInput = selectedMode.create(
    (direction, meta) => game?.handleCommand(direction, meta),
    (error) => {
      if (input !== thisInput) return;
      quitGame();
      alert(error.message);
    },
    () => game?.phase === 'falling' ? game.item.spawnTime : null,
  );
  input = thisInput;

  try {
    await thisInput.start(); // may ask for mic / camera permission
  } catch (err) {
    if (input !== thisInput) return; // user already pressed Quit while we were waiting
    console.error(err);
    alert(`Could not start "${selectedMode.label}":\n${err.message}`);
    input.stop?.();
    input = null;
    game = null;
    showScreen('menu');
    return;
  }
  if (input !== thisInput || !game) return; // Quit was pressed during the permission prompt

  logger.beginSession({ participantId, mode: selectedMode.id });
  try {
    game.start();
  } catch (err) {
    console.error(err);
    alert(err.message);
    quitGame();
  }
}

function stopInput() {
  input?.stop();
  input = null;
}

function endGame(summary) {
  stopInput();
  showResults(summary);
}

function quitGame() {
  game?.stop();
  game = null;
  stopInput();
  showScreen('menu');
}

// ------------------------------------------------------------------ results
function showResults(s) {
  const stat = (value, label) =>
    `<div class="stat"><div class="value">${value}</div><div class="label">${label}</div></div>`;
  $('results-stats').innerHTML = [
    stat(`${Math.round(s.accuracy * 100)}%`, 'Accuracy'),
    stat(s.correct, 'Correct'),
    stat(s.wrong, 'Wrong'),
    stat(s.miss, 'Too slow'),
    stat(s.meanRtCorrect != null ? `${s.meanRtCorrect} ms` : '–', 'Mean reaction time (correct)'),
  ].join('');
  showScreen('results');
}

// ------------------------------------------------------------------ debug keyboard
window.addEventListener('keydown', (e) => {
  if (!CONFIG.debugKeyboard || !game?.running || e.repeat) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    game.handleCommand(e.key === 'ArrowLeft' ? 'left' : 'right', {
      source: 'keyboard-debug',
      timestamp: performance.now(),
    });
  }
});

// ------------------------------------------------------------------ buttons
$('btn-start').addEventListener('click', startGame);
$('btn-quit').addEventListener('click', quitGame);
$('btn-again').addEventListener('click', startGame);
$('btn-menu').addEventListener('click', () => showScreen('menu'));
$('btn-download').addEventListener('click', () => logger.downloadSession());
$('btn-download-all').addEventListener('click', () => logger.downloadAll());
window.addEventListener('resize', () => renderer.resize());

renderModeList();
selectMode(MODALITIES.find((m) => m.available));
