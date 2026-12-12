import { shuffle } from './rng.js';

// Which category belongs to which side.
// color = pastel fill, deep = border / text (matches the LEFT / RIGHT buttons in style.css)
export const CATEGORIES = {
  left:  { id: 'fruit', label: 'FRUIT', icon: '🧺', color: '#bfe9d9', soft: '#e3f6ee', deep: '#2f8f6b' },
  right: { id: 'trash', label: 'TRASH', icon: '🗑️', color: '#dcd3f7', soft: '#efebfc', deep: '#6f5db0' },
};

// Item pool. `side` is the correct answer.
export const ITEMS = [
  // fruit → left
  { name: 'apple',      emoji: '🍎', side: 'left' },
  { name: 'banana',     emoji: '🍌', side: 'left' },
  { name: 'grapes',     emoji: '🍇', side: 'left' },
  { name: 'strawberry', emoji: '🍓', side: 'left' },
  { name: 'orange',     emoji: '🍊', side: 'left' },
  { name: 'watermelon', emoji: '🍉', side: 'left' },
  { name: 'pear',       emoji: '🍐', side: 'left' },
  { name: 'cherries',   emoji: '🍒', side: 'left' },
  { name: 'pineapple',  emoji: '🍍', side: 'left' },
  { name: 'kiwi',       emoji: '🥝', side: 'left' },
  // trash → right
  { name: 'tin can',    emoji: '🥫', side: 'right' },
  { name: 'newspaper',  emoji: '📰', side: 'right' },
  { name: 'battery',    emoji: '🔋', side: 'right' },
  { name: 'old shoe',   emoji: '👟', side: 'right' },
  { name: 'box',        emoji: '📦', side: 'right' },
  { name: 'light bulb', emoji: '💡', side: 'right' },
  { name: 'bottle',     emoji: '🧴', side: 'right' },
  { name: 'tissue',     emoji: '🧻', side: 'right' },
  { name: 'bone',       emoji: '🦴', side: 'right' },
  { name: 'sock',       emoji: '🧦', side: 'right' },
];

// Build a round: half left items, half right items, in random order.
// Balancing the two sides keeps "always say left" from scoring 50%+ by luck.
export function buildSequence(total, rng = Math.random) {
  const leftPool = ITEMS.filter((it) => it.side === 'left');
  const rightPool = ITEMS.filter((it) => it.side === 'right');
  const pick = (pool) => pool[Math.floor(rng() * pool.length)];

  let nLeft = Math.floor(total / 2);
  if (total % 2 === 1 && rng() < 0.5) nLeft += 1;

  const seq = [];
  for (let i = 0; i < nLeft; i++) seq.push(pick(leftPool));
  for (let i = nLeft; i < total; i++) seq.push(pick(rightPool));
  return shuffle(seq, rng);
}
