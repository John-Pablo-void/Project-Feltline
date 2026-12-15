import { indexCandidates, type CardImage } from './recognize';
import model from './overlap-model.json';

type Index = ReturnType<typeof indexCandidates>[number];
const distance = (a: Index, b: Index) => Math.hypot(a.x - b.x, a.y - b.y);
const direction = (a: Index, b: Index) => Math.cos(a.angle - b.angle);
function score({ features }: Index) {
  return features.reduce((n, x, i) => n + x * model.weights[i], model.bias);
}

// A covered corner can be absent, but it cannot count as a second card.
// Count a matching pair of diagonally opposite indices only once.
export function readFan(image: CardImage) {
  const candidates = indexCandidates(image)
    .filter((c) => {
      const [rankCost, suitCost, rankMargin, suitMargin] = c.features;
      return (
        rankCost < 44 && suitCost < 35 && rankMargin >= 3 && suitMargin >= 2 && score(c) > 0.65
      );
    })
    .sort((a, b) => score(b) - score(a));
  const indices: Index[] = [];
  for (const c of candidates) {
    // Merged digits and individual strokes of a ten may yield competing reads.
    if (indices.some((i) => distance(i, c) < 0.65 * Math.max(c.gap, i.gap))) continue;
    indices.push(c);
  }
  const extra = 'More than two cards or conflicting corners. Show only your pair and try again.';
  if (indices.length > 4) throw Error(extra);
  if (indices.length < 2) return;
  const groups = new Map<string, Index[]>();
  for (const i of indices) {
    const same = groups.get(i.card) ?? [];
    if (
      same.length &&
      (same.length > 1 || direction(same[0], i) > -0.85 || distance(same[0], i) < 4 * i.gap)
    )
      throw Error('Two cards look identical. Check the photo or enter by hand.');
    groups.set(i.card, [...same, i]);
  }
  if (groups.size > 2) throw Error(extra);
  if (groups.size !== 2) return;
  const [a, b] = [...groups.values()];
  // Both cards should have comparable print sizes and at least one pair
  // of corners facing roughly the same way. Disagreeing opposite corners
  // on a single card are never evidence of two separate cards.
  if (
    !a.some((i) =>
      b.some(
        (j) =>
          direction(i, j) > 0.25 &&
          Math.max(i.gap, j.gap) < 1.55 * Math.min(i.gap, j.gap) &&
          distance(i, j) > 1.1 * Math.min(i.gap, j.gap),
      ),
    )
  )
    return;
  // List the partly hidden card first. A single index always gets an
  // explicit warning in review, even for an excellent template match.
  const cards = [a, b].sort((a, b) => a.length - b.length || a[0].x - b[0].x);
  return {
    cards: cards.map((g) => g[0].card),
    single: cards.flatMap((g, i) => (g.length === 1 ? [i] : [])),
  };
}
