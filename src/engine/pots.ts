import { assert, type Payment, type Player, type Pot, type State } from './model';
export const alive = (p: Player) => !p.fold && !p.out;
export const canAct = (p: Player) => alive(p) && p.stack > 0;
export const handTotal = (s: State) => s.players.reduce((sum, p) => sum + p.total, 0);
export const committed = (s: State) => (s.result ? 0 : handTotal(s));

// A folded player's cap doesn't split a contested pot into separately rounded awards.
export function pots(s: Pick<State, 'players'>) {
  const list: Pot[] = [];
  let last = 0,
    excess: Payment | null = null;
  const levels = [...new Set(s.players.map((p) => p.total))].filter(Boolean).sort((a, b) => a - b);
  for (const level of levels) {
    const contributors = s.players.flatMap((p, i) => (p.total >= level ? [i] : []));
    const amount = contributors.length * (level - last);
    last = level;
    if (contributors.length === 1) {
      excess = { id: contributors[0], amount };
      continue;
    }
    const eligible = contributors.filter((i) => alive(s.players[i]));
    const prev = list[list.length - 1];
    if (prev && (!eligible.length || prev.eligible.join() === eligible.join()))
      prev.amount += amount;
    else list.push({ amount, eligible });
  }
  return { list, excess };
}
export function split(pot: Pot, ids: number[], dealer: number, n: number) {
  assert(
    ids.length && ids.length === new Set(ids).size && ids.every((i) => pot.eligible.includes(i)),
    'Select eligible winners for every pot.',
  );
  const position = (id: number) => (id + n - dealer - 1) % n;
  const odd = pot.amount % ids.length;
  const share = Number(BigInt(pot.amount) / BigInt(ids.length));
  return [...ids]
    .sort((a, b) => position(a) - position(b))
    .map((id, i) => ({ id, amount: share + (i < odd ? 1 : 0) }));
}
export function allocation(s: State) {
  return pots(s).list.map((p, i) => split(p, s.picks[i], s.dealer, s.players.length));
}
export function conserve(s: State) {
  let chips = committed(s);
  for (const p of s.players) {
    assert(
      [p.stack, p.street, p.total].every((v) => Number.isSafeInteger(v) && v >= 0) &&
        p.street <= p.total,
      'Invalid chip ledger.',
    );
    chips += p.stack;
  }
  assert(chips === s.rules.stack * s.players.length, 'Table chip count changed.');
  return s;
}
