// Registry of interaction modes shown on the menu.
// To add / enable a mode: implement its class, then set `available: true`.

import { ButtonInput } from './button.js';
import { VoiceInput } from './voice.js';
import { GestureInput } from './gesture.js';
import { EyeTrackerInput } from './eyetracker.js';

export const MODALITIES = [
  {
    id: 'button',
    label: 'Buttons',
    icon: '🖱️',
    description: 'Click LEFT / RIGHT on screen',
    available: true,
    create: (onCommand) => new ButtonInput(onCommand),
  },
  {
    id: 'voice',
    label: 'Voice',
    icon: '🎤',
    description: 'Say “left” or “right”',
    available: true,
    create: (onCommand) => new VoiceInput(onCommand),
  },
  {
    id: 'gesture',
    label: 'Hand gesture',
    icon: '✋',
    description: 'Swipe left / right at the webcam',
    available: true,
    create: (onCommand, onError, getTrialStart) => new GestureInput(onCommand, onError, getTrialStart),
  },
  {
    id: 'eye',
    label: 'Eye tracking',
    icon: '👁️',
    description: 'Look at the bin (Tobii)',
    available: false,
    create: (onCommand) => new EyeTrackerInput(onCommand),
  },
];
