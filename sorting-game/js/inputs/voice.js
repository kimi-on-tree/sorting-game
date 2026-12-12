// Mode 2: speech – say "left" / "right" into the laptop microphone.
//
// TODO (not implemented yet). Suggested approach – Web Speech API (Chrome / Edge):
//   const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
//   this.rec = new SR();
//   this.rec.lang = 'en-US';
//   this.rec.continuous = true;
//   this.rec.interimResults = true;     // react before the sentence is "final" → much lower latency
//   this.rec.onresult = (e) => {
//     const res = e.results[e.results.length - 1];
//     const text = res[0].transcript.toLowerCase();
//     if (/\bleft\b/.test(text))  this.emit('left',  { transcript: text, confidence: res[0].confidence });
//     if (/\bright\b/.test(text)) this.emit('right', { transcript: text, confidence: res[0].confidence });
//     // careful: interim + final results can fire twice for one word → de-duplicate (e.g. by result index)
//   };
//   this.rec.onend = () => { if (this.active) this.rec.start(); };  // Chrome stops after silence
//
// Notes: needs http://localhost or https, the user must allow the microphone,
// and Chrome's recogniser runs on Google servers (needs internet).
// After implementing, set `available: true` for 'voice' in inputs/index.js.

import { InputModality } from './base.js';

export class VoiceInput extends InputModality {
  constructor(onCommand) {
    super('voice', onCommand);
  }

  async start() {
    throw new Error('Voice input is not implemented yet.');
  }

  stop() {}
}
