import type { Rules, State } from './model';
export type Level = { small: number; big: number; minutes: number; ante: number; rest: number };
export type Competition = { levels: Level[]; rebuy: number; addon: number; late: number };
export type Clock = { ms: number; turn: number; banks: number[] };
export function schedule(levels: Level[], ms: number) {
  let remaining = ms;
  for (let i = 0; i < levels.length; i++) {
    const l = levels[i],
      next = levels[i + 1];
    remaining -= 60000 * l.minutes;
    if (remaining < 0 || !next)
      return { level: i + 1, current: l, next, break: false, left: Math.max(0, -remaining) };
    remaining -= 60000 * l.rest;
    if (remaining < 0) return { level: i + 1, current: l, next, break: true, left: -remaining };
  }
  throw new Error('Empty schedule.');
}
export function clockText(ms: number) {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
export const isDraw = (s: State) => s.rules.variant === 'Five-Card Draw';
export const drawing = (s: State) => isDraw(s) && s.stage === 1;
export const stageName = (s: State) =>
  isDraw(s)
    ? ['Before draw', 'Exchange', 'After draw', '', 'Showdown'][s.stage]
    : ['Pre-flop', 'Flop', 'Turn', 'River', 'Showdown'][s.stage];
export const capacity = (r: Rules) => (r.variant === 'Five-Card Draw' ? 5 : 10);
export function isTimed(r: Rules) {
  return !!r.tournament || !!r.turnSeconds;
}
export function initialClock(s: State): Clock {
  return { ms: 0, turn: 0, banks: s.players.map(() => 1000 * (s.rules.bank ?? 0)) };
}
export function tick(clock: Clock, ms: number, s: State, changed: boolean) {
  const b = clock.banks.slice(),
    turn = clock.turn + ms;
  if (changed && s.actor >= 0 && s.rules.turnSeconds)
    b[s.actor] = Math.max(0, (b[s.actor] ?? 0) - Math.max(0, turn - s.rules.turnSeconds * 1000));
  return { ms: clock.ms + ms, turn: changed ? 0 : turn, banks: b };
}
