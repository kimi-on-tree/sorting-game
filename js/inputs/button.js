// Mode 1: on-screen LEFT / RIGHT buttons (baseline condition).

import { InputModality } from './base.js';

export class ButtonInput extends InputModality {
  constructor(onCommand) {
    super('button', onCommand);
    this.container = document.getElementById('button-controls');
    this.btnLeft = document.getElementById('btn-left');
    this.btnRight = document.getElementById('btn-right');

    // pointerdown (not click) → fires on press, not release: lower, more comparable latency.
    this.onLeft = (e) => { e.preventDefault(); this.emit('left'); };
    this.onRight = (e) => { e.preventDefault(); this.emit('right'); };
  }

  async start() {
    this.container.classList.remove('hidden');
    this.btnLeft.addEventListener('pointerdown', this.onLeft);
    this.btnRight.addEventListener('pointerdown', this.onRight);
  }

  stop() {
    this.container.classList.add('hidden');
    this.btnLeft.removeEventListener('pointerdown', this.onLeft);
    this.btnRight.removeEventListener('pointerdown', this.onRight);
  }
}
