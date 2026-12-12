import { useState } from 'react';
import { FlatList } from 'react-native';
import { ranks } from '@/engine/model';
import { Page, Panel, T, Input } from '@/components/ui';
const rules = [
  [
    'Texas Hold’em basics',
    'Each player receives two private hole cards. Combine them with five shared cards to make the best five-card hand. You can play both, one or neither hole card. Win the pot by having the best hand at showdown or by getting every opponent to fold. Use real cards. Feltline only tracks fictional chips.',
    'deck goal board community',
  ],
  [
    'Button and blinds',
    'The dealer button D sets the order. The next two live players in logical order post the small blind (SB) and big blind (BB) before the deal. A short stack posts what it has. With automatic rotation the button moves after each hand. Heads-up, the button posts SB and acts first before the flop, last afterwards. Moving a marker changes physical seating only.',
    'dealer heads up positions rotation',
  ],
  [
    'Pre-flop',
    'Deal two cards face down to each player. Start left of the BB (under the gun). Match the full BB, raise or fold. If nobody raises, the BB still has the option to check or raise. Each street ends when all players who can act have responded and matched the wager or folded.',
    'utg preflop limp option',
  ],
  [
    'Flop, turn and river',
    'Burn a card and reveal three cards for the flop. Burn and turn a fourth card on the turn and a fifth on the river. Each street has a new betting round starting with the first live stack after the button. When only all-in opponents remain, settle outstanding calls and reveal the remaining board without more betting.',
    'burn postflop runout community',
  ],
  [
    'Check, call and fold',
    'Check to pass without betting when nothing is owed. Call to match the current wager, crediting what you already put in on this street. Fold to give up your claim to all pots. Chips already committed stay in play. A folded hand cannot return on the next street.',
    'checking calling folding muck',
  ],
  [
    'Betting and raising',
    'Bet to open for at least the table minimum. In no-limit you can wager up to your entire stack. A full raise adds at least the previous full increment. With blinds 5/10, raising to 30 is a raise by 20. The next minimum is 50. If you already posted 5, reaching 50 costs you 45 more.',
    'raise by raise to opening minimum no limit',
  ],
  [
    'All-in and reopening',
    'A player without enough to call commits their remaining chips and stays eligible up to that amount. A short all-in can increase the wager without changing the last full increment. Prior actors may raise again only when increases since their last action total at least that increment. Example: at 100 with an increment of 50, all-ins to 120 and 150 reopen action to 100, but not to a caller at 120.',
    'short raise cumulative all in',
  ],
  [
    'Main pot and side pots',
    'Return any unmatched excess. Contributions of 20, 50 and 80 leave 30 uncalled. The main pot holds 60 for all three and the side pot holds 60 for the two deeper stacks. Folded contributions count toward the amount but folded hands cannot win. Resolve each pot independently.',
    'layers uncalled refund eligibility',
  ],
  [
    'Showdown and ties',
    'After river betting, reveal hands. Typically the last aggressor shows first, or the first active seat left of the button if checked through. Compare five cards only. Break ties with relevant kickers in descending order. Suits are equal. Select every tied winner per pot and review awards. A split pot gives each winner an equal share. Odd chips go one each to winners in logical order starting after the dealer.',
    'split pots remainder kicker winners odd chip',
  ],
  [
    'Hand rankings',
    'Strongest to weakest. Compare the combination ranks first (trips before the pair in a full house, higher pair first for two pair), then kickers. An ace can be high or low in a straight but cannot wrap around. A royal flush is the highest straight flush.',
    'strength order',
  ],
  ...ranks.map(([name, text], i) => [i + 1 + '. ' + name, text, 'rankings poker hands']),
];
const index = rules.map(([title, text, keys]) => ({
  title,
  text,
  search: [title, text, keys].join(' ').toLowerCase().replaceAll('-', ' '),
}));
export default function Rulebook() {
  const [query, set] = useState('');
  const words = query.trim().toLowerCase().replaceAll('-', ' ').split(/\s+/);
  return (
    <Page title="Rulebook" scroll={false}>
      <Input
        label="Search rules and rankings"
        max={80}
        value={query}
        set={set}
        placeholder="Try side pots, all-in or kicker"
      />
      <FlatList
        key={query}
        keyboardShouldPersistTaps="handled"
        data={index.filter((v) => words.every((w) => v.search.includes(w)))}
        keyExtractor={(v) => v.title}
        ListEmptyComponent={<T>No matches. Try a shorter term.</T>}
        renderItem={({ item }) => (
          <Panel style={{ marginBottom: 8 }}>
            <T size="lead" bold>
              {item.title}
            </T>
            <T>{item.text}</T>
          </Panel>
        )}
      />
    </Page>
  );
}
