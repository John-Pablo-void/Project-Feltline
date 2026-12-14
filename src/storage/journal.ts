import { searchKey } from './search';
import { stageName } from '../engine/schedule';
import { sideNames, ranks, type State, type Action } from '../engine/model';
import { tableReport, statsText } from './statistics';
import type { RecordV1 } from './history';
export const potName = (i: number) => (i ? 'Side ' + i : 'Main');
export const category = (s: State, id: number) => ranks[s.categories[id]]?.[0];
export function summary(s: State) {
  const r = s.result;
  if (!r) return '';
  return [
    'Hand ' + s.hand + (r.uncontested ? ' · Uncontested' : ' · Showdown'),
    ...r.pots.map(
      (pot, i) =>
        potName(i) +
        (pot.length > 1 ? ' split' : '') +
        ' · ' +
        pot.map((v) => s.players[v.id].name + ' +' + v.amount).join(', '),
    ),
    ...s.players.map(
      (p, i) =>
        p.name +
        ' · won ' +
        r.won[i] +
        ' · net ' +
        (r.delta[i] > 0 ? '+' : '') +
        r.delta[i] +
        ' · stack ' +
        p.stack +
        (category(s, i) ? ' · ' + category(s, i) : ''),
    ),
    ...(s.refund ? ['Returned ' + s.refund.amount + ' to ' + s.players[s.refund.id].name] : []),
  ].join('\n');
}
export function describe(s: State, a: Action, next: State) {
  const q = s.players[s.actor];
  switch (a.type) {
    case 'Draw':
      return q.name + ' · exchanged ' + a.count;
    case 'Register':
      return 'Late entry · ' + a.player.name;
    case 'Break':
      return s.players[a.id].name + (a.away ? ' sat out' : ' returned');
    case 'Buy':
      return s.players[a.id].name + ' · ' + a.kind + ' +' + s.rules.tournament![a.kind];
    case 'Seat':
      return (
        s.players[a.id].name +
        ' → ' +
        (a.side === undefined ? 'seat ' + (a.slot + 1) : sideNames[a.side])
      );
    case 'Pick':
      return (
        (next.picks[a.pot].includes(a.id) ? 'Selected ' : 'Removed ') +
        s.players[a.id].name +
        ' · pot ' +
        (a.pot + 1)
      );
    case 'Rank':
      return s.players[a.id].name + ' · ' + (ranks[a.rank]?.[0] ?? 'Category cleared');
    case 'Next':
      return 'New hand · blinds ' + next.small + ' / ' + next.big;
    case 'Reveal':
      return 'Reveal · ' + stageName(next);
    case 'Resolve':
      return (
        'Showdown · ' +
        a.show.board.join(' ') +
        ' · ' +
        a.show.winners
          .flat()
          .map((h) => s.players[h.id].name + ' ' + h.five.join(' '))
          .join(' / ')
      );
    case 'Award':
      return 'Distribution confirmed';
    default:
      return (
        q.name +
        ' · ' +
        a.type +
        ('to' in a
          ? ' to ' + a.to
          : a.type === 'Call' || a.type === 'All-in'
            ? ' ' + (a.type === 'All-in' ? q.stack : next.players[s.actor].total - q.total)
            : '')
      );
  }
}
export type HandLog = {
  hand: number;
  small: number;
  big: number;
  ante: number;
  stage: string;
  amount: number;
  actions: { stage: string; text: string }[];
  result?: {
    split: boolean;
    showdown: boolean;
    payouts: { name: string; amount: number; rank?: string }[];
    summary: string;
    show?: State['show'];
    names: string[];
  };
};
export type HandFilter = 'All' | 'Showdowns' | 'Splits';
export function findHands(hands: HandLog[], filter: HandFilter, query: string) {
  const key = searchKey(query);
  return hands.filter((h) => {
    if (filter === 'Showdowns' && !h.result?.showdown) return false;
    if (filter === 'Splits' && !h.result?.split) return false;
    if (!key) return true;
    if (/^#?\d+$/.test(key) && h.hand === Number(key.replace('#', ''))) return true;
    return !!h.result?.payouts.some((p) => searchKey(p.name).includes(key));
  });
}
export function journal(r: RecordV1) {
  const { rules, players } = r.setup;
  const rows = [
    {
      hand: 1,
      title: 'Hand 1 · Level 1',
      text:
        'Blinds ' + rules.small + ' / ' + rules.big + ' · ' + players.map((q) => q.name).join(', '),
      result: '',
    },
  ];
  // The text export stays chronological. Index each hand during the same
  // replay, capturing the payout before any between-hand purchases or entries.
  const hands: HandLog[] = [];
  function entry(s: State) {
    let h = hands.at(-1);
    if (!h || s.hand !== h.hand) {
      h = {
        hand: s.hand,
        small: s.small,
        big: s.big,
        ante: s.ante ?? 0,
        stage: stageName(s),
        actions: [],
        amount: 0,
      };
      hands.push(h);
    }
    if (!h.result) {
      h.stage = stageName(s);
      h.amount = s.players.reduce((sum, p) => sum + p.total, 0);
    }
    return h;
  }
  const report = tableReport(r, (s, a, next) => {
    const h = entry(next);
    const description = describe(s, a, next);
    const stage = s.result ? 'Between hands' : stageName(s);
    if (a.type !== 'Next')
      h.actions.push({
        stage,
        text: a.type === 'Resolve' ? 'Winning hands confirmed' : description,
      });
    if (next.result && !s.result) {
      h.result = {
        split: next.result.pots.some((p) => p.length > 1),
        showdown: !next.result.uncontested,
        payouts: next.result.won.flatMap((amount, id) =>
          amount ? [{ name: next.players[id].name, amount, rank: category(next, id) }] : [],
        ),
        summary: summary(next),
        show: next.show,
        names: next.players.map((p) => p.name),
      };
    }
    rows.push({
      hand: next.hand,
      title:
        'Hand ' +
        (a.type === 'Next' ? next.hand : s.hand) +
        ' · ' +
        stageName(a.type === 'Next' ? next : s),
      text: description,
      result: next.result && !s.result ? summary(next) : '',
    });
  });
  const text = [
    r.name,
    'FELTLINE · fictional chips',
    ...rows.map((v) => [v.title, v.text, v.result].filter(Boolean).join('\n')),
    statsText(report.players),
    'Balances at last save',
    ...report.state.players.map((p) => p.name + ' ' + p.stack),
  ].join('\n\n');
  entry(report.state);
  return { rows: rows.reverse(), hands: hands.reverse(), text };
}
