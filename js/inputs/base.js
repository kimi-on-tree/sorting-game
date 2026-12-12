// Base class every interaction modality extends.
//
// Contract:
//   const input = new SomeInput(onCommand);
//   await input.start();   // ask for mic / camera / connect to tracker; throw on failure
//   ...                     // call this.emit('left' | 'right', extra) whenever a command is detected
//   input.stop();          // release mic / camera / listeners
//
// The game never needs to know which modality is active.

export class InputModality {
  /**
   * @param {string} id  short name, written to the log ("button", "voice", ...)
   * @param {(direction: 'left'|'right', meta: object) => void} onCommand
   */
  constructor(id, onCommand) {
    this.id = id;
    this.onCommand = onCommand;
  }

  async start() {}

  stop() {}

  /**
   * @param {'left'|'right'} direction
   * @param {object} [extra]      modality-specific info to log (transcript, confidence, ...)
   * @param {number} [timestamp]  performance.now() when the command actually happened,
   *                              if known more precisely than "now"
   */
  emit(direction, extra, timestamp = performance.now()) {
    if (direction !== 'left' && direction !== 'right') return;
    this.onCommand(direction, { source: this.id, timestamp, extra });
  }
}
