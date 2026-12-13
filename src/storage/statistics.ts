import { engine } from '../engine/game';
import type { Action, State } from '../engine/model';
import { replay, type RecordV1 } from './history';

export function signed(value: number) {
  return value > 0 ? '+' + value : String(value);
}

// One pass over the active branch for both the statistics screen and text exports.
// Nothing is added to the save format, including for tables begun on older versions.
export function tableReport(r: RecordV1, visit?: (s: State, a: Action, next: State) => void) {
  const players = r.setup.players.map((member, id) => ({
    ...member,
    id,
    played: 0,
    wins: 0,
    shared: 0,
    folds: 0,
    bet: 0,
    received: 0,
    best: 0,
    stacks: [r.setup.rules.stack],
  }));
  let hands = 0;
  const { state } = replay(engine, r, r.cursor, (state, action, next) => {
    visit?.(state, action, next);
    const result = next.result;
    if (result && !state.result) {
      hands++;
      for (const player of players) {
        const { id } = player;
        const seat = next.players[id];
        // out is set at the deal. Count the hand in which a player busts.
        if (seat.out) continue;
        player.played++;
        if (seat.fold) player.folds++;
        if (result.won[id] > 0) player.wins++;
        if (result.pots.some((pot) => pot.length > 1 && pot.some((pay) => pay.id === id)))
          player.shared++;
        // The engine has already returned any unmatched excess at settlement.
        player.bet += seat.total;
        player.received += result.won[id];
        player.best = Math.max(player.best, result.delta[id]);
        player.stacks.push(seat.stack);
        if (player.stacks.length > 21) player.stacks.shift();
      }
    }
  });
  return {
    state,
    hands,
    name: r.name,
    players: players.map((p) => ({
      ...p,
      net: p.received - p.bet,
      rate: p.played ? Math.round((100 * p.wins) / p.played) + '%' : '—',
    })),
  };
}
export type Report = ReturnType<typeof tableReport>;
export type PlayerStats = Report['players'][number];

export function statsText(players: PlayerStats[]) {
  return [
    'Player statistics · completed hands',
    ...players.map(
      (p) =>
        p.name +
        ' · played ' +
        p.played +
        ' · wins ' +
        p.wins +
        ' · win rate ' +
        p.rate +
        ' · total bet ' +
        p.bet +
        ' · received ' +
        p.received +
        ' · net ' +
        signed(p.net) +
        ' · best net ' +
        signed(p.best) +
        ' · shared wins ' +
        p.shared +
        ' · folds ' +
        p.folds,
    ),
  ].join('\n');
}
