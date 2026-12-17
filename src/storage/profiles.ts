import { type StoragePort } from './archive';
import { type Member, assert } from '../engine/model';
import { type Report, type PlayerStats, signed, percent } from './statistics';

export type Profile = Member & { id: string; avatar: string };
export type Personal = {
  table: string;
  player: PlayerStats;
  at: number;
  tournament: boolean;
  source: string;
};
export const avatars = ['♠', '♥', '♦', '♣', '★', '☀', '☾', '♛'];
export const uid = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
export function profiles(db: StoragePort) {
  const key = 'feltline.profiles.v1';
  const all = (): Profile[] => JSON.parse(db.get(key) ?? '[]');
  const link = (table: string, seat: number) => 'feltline.link.' + table + '.' + seat;
  const results = (id: string) => 'feltline.personal.' + id + '.';
  // A late registration can be undone and a different player registered
  // at that index. Guard links made during play with the saved table name.
  const linked = (table: string, seat: number, name?: string) => {
    const key = link(table, seat);
    const member = name === undefined ? null : db.get(key + '.member');
    return member !== null && member !== name ? null : db.get(key);
  };
  return {
    all,
    put(profile: Profile) {
      const list = all().filter((q) => q.id !== profile.id);
      assert(
        profile.name.trim() &&
          profile.name.length <= 24 &&
          !list.some((p) => p.name.toLowerCase() === profile.name.trim().toLowerCase()),
        'Choose a unique profile name.',
      );
      db.set(key, JSON.stringify([...list, { ...profile, name: profile.name.trim() }]));
    },
    linked,
    bind(game: string, seat: number, id: string, name?: string) {
      const key = link(game, seat);
      if (name !== undefined) db.set(key + '.member', name);
      else if (db.get(key + '.member') !== null) db.remove(key + '.member');
      db.set(key, id);
    },
    remember(game: string, seat: number, entry: Personal) {
      const id = linked(game, seat, entry.player.name);
      if (!id) return;
      const k = results(id) + game + '.' + seat;
      if (entry.player.played) db.set(k, JSON.stringify(entry));
      else db.remove(k);
    },
    history(id: string) {
      return db
        .keys()
        .filter((k) => k.startsWith(results(id)))
        .map((k) => JSON.parse(db.get(k)!) as Personal)
        .sort((a, b) => a.at - b.at);
    },
  };
}
export function lifetime(list: Personal[]) {
  let hands = 0,
    wins = 0,
    net = 0,
    bet = 0,
    best = 0,
    worst = 0,
    streak = 0,
    champions = 0,
    bb = 0;
  const chart = [0],
    badges = new Set<string>();
  for (const { player: p, tournament } of list) {
    hands += p.played;
    wins += p.wins;
    net += p.net;
    bet += p.bet;
    bb += p.bb;
    chart.push(net);
    best = Math.max(best, p.best);
    worst = Math.min(worst, p.worst);
    streak = Math.max(streak, p.streak);
    if (p.place === 1 && tournament) champions++;
    if (p.short) badges.add('Short Stack Survivor');
    if (p.hero) badges.add('Comeback King');
    if (p.allWon) badges.add('Fearless');
    if (p.streak >= 3) badges.add('Hat Trick');
    if (p.place === 1) badges.add('Last Standing');
  }
  if (hands >= 100) badges.add('Centurion');
  return { hands, wins, net, bet, best, worst, streak, bb, champions, chart, badges: [...badges] };
}
export function honors(report: Report) {
  const awards = [
    ['Biggest Pot', 'biggest'],
    ['Comeback King', 'hero'],
    ['Short Stack Survivor', 'short'],
    ['Longest Streak', 'streak'],
  ] as const;
  const items: { label: string; names: string; value: string }[] = awards.flatMap(([label, k]) => {
    const top = Math.max(...report.players.map((p) => p[k]));
    return top
      ? [
          {
            label,
            names: report.players
              .filter((p) => p[k] === top)
              .map((p) => p.name)
              .join(' & '),
            value: String(top),
          },
        ]
      : [];
  });
  const ratio = (p: PlayerStats) => p.raises / Math.max(1, p.played);
  const high = Math.max(...report.players.map(ratio));
  if (high)
    items.push({
      label: 'Most Aggressive Player',
      names: report.players
        .filter((p) => ratio(p) === high)
        .map((p) => p.name)
        .join(' & '),
      value: high.toFixed(2) + ' / hand',
    });
  return items;
}
// Compare balances between hands. During a live hand a blind or an unmatched
// wager must not affect the standings shown in history.
export function standings(r: Report) {
  const order = r.players
    .map((p) => {
      const seat = r.state.players[p.id];
      return { ...p, chips: seat.stack + (r.state.result ? 0 : seat.total) };
    })
    .sort((a, b) => b.chips - a.chips || a.place - b.place || a.id - b.id);
  const leaders = order.filter((p) => p.chips === order[0].chips);
  const heading =
    leaders[0].place === 1
      ? 'Champion'
      : leaders.length === order.length
        ? 'Even stacks'
        : leaders.length > 1
          ? 'Joint chip leaders'
          : 'Chip leader';
  const title =
    leaders.length === order.length ? 'All players tied' : leaders.map((p) => p.name).join(' & ');
  return { order, leaders, heading, title };
}
export function scorecard(r: Report, awards: boolean) {
  const { order, heading, title } = standings(r);
  return [
    '♠ FELTLINE   ·   ' + r.name,
    (r.state.rules.variant ?? 'Hold’em') +
      '   ·   ' +
      r.hands +
      (r.hands === 1 ? ' hand' : ' hands') +
      '   ·   fictional chips',
    heading + '   ·   ' + title + '   ·   ' + order[0].chips + ' chips',
    '',
    ...order.map(
      (p) =>
        (p.place ? '#' + p.place + '   ' : '') +
        p.name +
        '   ·   ' +
        p.chips +
        ' chips   ·   ' +
        signed(p.net) +
        ' net   ·   ' +
        p.wins +
        (p.wins === 1 ? ' win   ' : ' wins   ') +
        percent(p.wins, p.played),
    ),
    ...(awards
      ? ['', ...honors(r).map((q) => '★ ' + q.label + '   ·   ' + q.names + '   ' + q.value)]
      : []),
  ].join('\n');
}
