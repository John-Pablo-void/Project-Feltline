import { engine } from '../engine/game';
import type { Action, State, Member } from '../engine/model';
import { replay, type RecordV1 } from './history';

export function signed(value: number) {
  return value > 0 ? '+' + value : String(value);
}

export const percent = (n: number, d: number) => (d ? Math.round((100 * n) / d) + '%' : '—');
export function position(s: State, i: number) {
  if (i === s.dealer) return s.dealer === s.sb ? 'BTN/SB' : 'BTN';
  if (i === s.sb) return 'SB';
  if (i === s.bb) return 'BB';
  let after = 0;
  for (let j = (i + 1) % s.players.length; j !== s.dealer; j = (j + 1) % s.players.length)
    if (!s.players[j].out) after++;
  return ['CO', 'HJ', 'LJ'][after] ?? 'Early';
}
const activity = () => ({ vpip: 0, pfr: 0, raises: 0, calls: 0, all: 0 });
// One pass over the active branch for both the statistics screen and text exports.
// Nothing is added to the save format, including for tables begun on older versions.
export function tableReport(r: RecordV1, visit?: (s: State, a: Action, next: State) => void) {
  const init = (member: Member, id: number) => ({
    ...member,
    id,
    played: 0,
    wins: 0,
    shared: 0,
    folds: 0,
    bet: 0,
    received: 0,
    best: 0,
    worst: 0,
    biggest: 0,
    hero: 0,
    short: 0,
    run: 0,
    streak: 0,
    ...activity(),
    allWon: 0,
    showdowns: 0,
    showWins: 0,
    bb: 0,
    trend: [0],
    positions: {} as Record<string, { hands: number; net: number; wins: number }>,
    place: 0,
    peak: 0,

    stacks: [r.setup.rules.stack],
  });
  const players = r.setup.players.map(init);
  const exits = new Map<number, { hand: number; starting: number }>();
  let hands = 0;
  let actions = players.map(activity);

  const { state } = replay(engine, r, r.cursor, (state, action, next) => {
    visit?.(state, action, next);
    if (action.type === 'Register') {
      players.push(init(action.player, players.length));
      actions.push(activity());
    }
    if (action.type === 'Buy' && action.kind === 'rebuy') exits.delete(action.id);
    if (state.actor >= 0 && ['Call', 'Raise', 'Bet', 'All-in'].includes(action.type)) {
      const i = state.actor,
        seat = state.players[i],
        m = actions[i];
      const amount =
        action.type === 'All-in'
          ? seat.stack + seat.street
          : 'to' in action
            ? action.to
            : Math.min(state.highest, seat.street + seat.stack);
      const raises = amount > state.highest;
      if (state.stage === 0) {
        m.vpip = 1;
        if (raises) m.pfr = 1;
      }
      if (raises) m.raises++;
      else m.calls++;
      if (amount === seat.stack + seat.street) m.all = 1;
    }
    const result = next.result;
    if (result && !state.result) {
      hands++;
      for (const player of players) {
        const { id } = player;
        const seat = next.players[id];
        // out is set at the deal. Count the hand in which a player busts.
        if (seat.out) continue;
        player.played++;
        const won = Number(result.won[id] > 0),
          delta = result.delta[id];
        const move = actions[id];
        for (const key of Object.keys(move) as (keyof typeof move)[]) player[key] += move[key];
        const starting = seat.stack - delta;
        const pushed = move.all || (!seat.fold && starting === seat.total);
        if (pushed && !move.all) player.all++;
        if (pushed) player.allWon += won;
        if (!seat.fold && !result.uncontested) {
          player.showdowns++;
          player.showWins += won;
        }
        player.run = won ? player.run + 1 : 0;
        player.streak = Math.max(player.streak, player.run);
        player.worst = Math.min(player.worst, delta);
        player.biggest = Math.max(
          player.biggest,
          ...result.pots.map((pot) =>
            pot.some((p) => p.id === id) ? pot.reduce((v, p) => v + p.amount, 0) : 0,
          ),
        );
        if (starting <= 5 * next.big && delta > 0) player.short++;
        player.peak = Math.max(player.peak, seat.stack);
        if (starting <= r.setup.rules.stack / 4 && delta > 0)
          player.hero = Math.max(player.hero, delta);
        player.bb += delta / next.big;
        player.trend.push(Number(player.bb.toFixed(2)));
        const pos = position(next, id);
        const info = (player.positions[pos] ??= { hands: 0, net: 0, wins: 0 });
        info.hands++;
        info.net += delta;
        info.wins += won;
        if (!seat.stack) exits.set(id, { hand: next.hand, starting });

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
      actions = players.map(activity);
    }
  });
  // Calculate places after late entries and rebuys. Same hand and starting
  // stack is a genuine tie. Committed chips still belong to a live seat.
  const remaining = players.length - exits.size;
  for (const [id, exit] of exits)
    players[id].place =
      remaining +
      1 +
      [...exits.values()].filter(
        (q) => q.hand > exit.hand || (q.hand === exit.hand && q.starting > exit.starting),
      ).length;
  return {
    state,
    hands,
    name: r.name,
    players: players.map((p) => ({
      ...p,
      net: p.received - p.bet,
      place:
        state.result &&
        state.players[p.id].stack &&
        state.players.filter((q) => q.stack).length === 1
          ? 1
          : p.place,
      aggression: p.calls ? (p.raises / p.calls).toFixed(2) : p.raises ? '∞' : '—',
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
        p.folds +
        ' · VPIP ' +
        percent(p.vpip, p.played) +
        ' · PFR ' +
        percent(p.pfr, p.played) +
        ' · AF ' +
        p.aggression +
        ' · showdown ' +
        percent(p.showWins, p.showdowns) +
        ' · BB/100 ' +
        (p.played ? ((p.bb * 100) / p.played).toFixed(2) : '—'),
    ),
  ].join('\n');
}
