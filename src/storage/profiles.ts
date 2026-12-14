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
    linked: (id: string, seat: number) => db.get(link(id, seat)),
    bind(game: string, seat: number, id: string) {
      db.set(link(game, seat), id);
    },
    remember(game: string, seat: number, entry: Personal) {
      const id = db.get(link(game, seat));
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
export function scorecard(r: Report, awards: boolean) {
  const order = [...r.players].sort((a, b) => b.net - a.net);
  return [
    '♠ FELTLINE   ·   ' + r.name,
    r.hands + (r.hands === 1 ? ' hand' : ' hands') + '   ·   fictional chips',
    '',
    ...order.map(
      (p) =>
        p.name +
        '   ' +
        signed(p.net) +
        '   ·   ' +
        p.wins +
        (p.wins === 1 ? ' win   ' : ' wins   ') +
        percent(p.wins, p.played),
    ),
    ...(awards
      ? ['', ...honors(r).map((q) => '★ ' + q.label + '   ·   ' + q.names + '   ' + q.value)]
      : []),
  ].join('\n');
}
