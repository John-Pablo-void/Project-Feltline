import { useState } from 'react';
import { FlatList, ScrollView, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { ranks } from '@/engine/model';
import { Page, Panel, T, Input, Button } from '@/components/ui';
import { BookOpen, Users, Coins, Layers, Crown, Spade } from '@/components/icons';
import { grow, row, wrap, useDesign } from '@/theme';

const topics = [
  ['basics', 'Getting started', Users],
  ['streets', 'Hand stages', Layers],
  ['betting', 'Betting', Coins],
  ['pots', 'Pots & ties', Spade],
  ['hands', 'Hand rankings', Crown],
  ['variants', 'Poker variants', Spade],
  ['terms', 'Glossary', BookOpen],
] as const;
type Topic = (typeof topics)[number][0];
const rules: [Topic, string, string, string][] = [
  [
    'variants',
    'Pot-limit Omaha',
    'Deal four private cards. Combine exactly two with exactly three community cards. A pot-sized raise calls first and then raises by the resulting pot. All-in wagers are subject to this limit.',
    'PLO limits',
  ],
  [
    'variants',
    'Short Deck Hold’em',
    'Remove ranks 2 through 5. This table uses the standard small and big blinds, with optional tournament antes. A flush beats a full house and a straight beats three of a kind. A, 6, 7, 8, 9 is the low straight.',
    'six plus',
  ],
  [
    'variants',
    'Five-Card Draw',
    'Use 2–5 players and blinds. Deal five private cards. After the first betting round each live player exchanges zero to five cards clockwise from the left of the button. Stand pat to keep all five. Bet once more, then compare the final five. No community cards.',
    'discard exchange',
  ],
  [
    'basics',
    'Automatic showdown',
    'In a room, the host taps Enter cards and confirms the board. Each live seat submits its own cards. Verify the winning five before distributing. Switching to manual clears drafts. One phone uses manual showdown.',
    'multiplayer',
  ],
  [
    'basics',
    'Tournament and clocks',
    'Antes post before blinds. Changes to blinds and breaks apply between hands. Sit out, register or buy chips using Seats after a hand. A time bank counts down after turn time expires. The host resolves timeouts. Pause and save to suspend the clock.',
    'rebuy add-on',
  ],
  [
    'basics',
    'Texas Hold’em basics',
    'Each player receives two private hole cards. Combine them with five shared cards to make the best five-card hand. You can play both, one or neither hole card. Win the pot by having the best hand at showdown or by getting every opponent to fold. Use real cards. Feltline only tracks fictional chips.',
    'deck goal board community',
  ],
  [
    'basics',
    'Button and blinds',
    'The dealer button D sets the order. The next two live players in logical order post the small blind (SB) and big blind (BB) before the deal. A short stack posts what it has. With automatic rotation the button moves after each hand. Heads-up, the button posts SB and acts first before the flop, last afterwards. In setup, numbered seats set clockwise turn order. During play you can move a marker without changing that order.',
    'dealer heads up positions rotation',
  ],
  [
    'streets',
    'Pre-flop',
    'Deal two cards face down to each player. Start left of the BB (under the gun). Match the full BB, raise or fold. If nobody raises, the BB still has the option to check or raise. Each street ends when all players who can act have responded and matched the wager or folded.',
    'utg preflop limp option',
  ],
  [
    'streets',
    'Flop, turn and river',
    'Burn a card and reveal three cards for the flop. Burn and turn a fourth card on the turn and a fifth on the river. Each street has a new betting round starting with the first live stack after the button. When only all-in opponents remain, settle outstanding calls and reveal the remaining board without more betting.',
    'burn postflop runout community',
  ],
  [
    'betting',
    'Check, call and fold',
    'Check to pass without betting when nothing is owed. Call to match the current wager, crediting what you already put in on this street. Fold to give up your claim to all pots. Chips already committed stay in play. A folded hand cannot return on the next street.',
    'checking calling folding muck',
  ],
  [
    'betting',
    'Betting and raising',
    'Bet to open for at least the table minimum. In no-limit you can wager up to your entire stack. A full raise adds at least the previous full increment. With blinds 5/10, raising to 30 is a raise by 20. The next minimum is 50. If you already posted 5, reaching 50 costs you 45 more.',
    'raise by raise to opening minimum no limit',
  ],
  [
    'betting',
    'All-in and reopening',
    'A player without enough to call commits their remaining chips and stays eligible up to that amount. A short all-in can increase the wager without changing the last full increment. Prior actors may raise again only when increases since their last action total at least that increment. With a 50 increment, all-ins to 120 and 150 reopen action for a player who bet 100. Someone who called 120 faces just 30 more and cannot raise again.',
    'short raise cumulative all in',
  ],
  [
    'pots',
    'Main pot and side pots',
    'Return any unmatched excess. Contributions of 20, 50 and 80 leave 30 uncalled. The main pot holds 60 for all three and the side pot holds 60 for the two deeper stacks. Folded contributions count toward the amount but folded hands cannot win. Resolve each pot independently.',
    'layers uncalled refund eligibility',
  ],
  [
    'pots',
    'Showdown and ties',
    'After river betting, reveal hands. Typically the last aggressor shows first, or the first active seat left of the button if checked through. Compare five cards only. Break ties with relevant kickers in descending order. Suits are equal. Select contenders per pot. Enter every selected hand category to compare them, or leave all ranks blank and select just the winners. Remove weaker hands in the same category after comparing your actual cards. A split pot gives each winner an equal share. Odd chips go one each to winners in logical order starting after the dealer.',
    'split pots remainder kicker winners odd chip',
  ],
  [
    'hands',
    'Comparing hands',
    'Strongest to weakest. Compare the combination ranks first (trips before the pair in a full house, higher pair first for two pair), then kickers. An ace can be high or low in a straight but cannot wrap around. A royal flush is the highest straight flush.',
    'strength order',
  ],
  ...ranks.map(([name, text], i): [Topic, string, string, string] => [
    'hands',
    i + 1 + '. ' + name,
    text,
    'rankings poker hands',
  ]),
  [
    'terms',
    'Board and hole cards',
    'The board is the set of shared cards in the middle. Your two private cards are called hole cards.',
    'cards community',
  ],
  [
    'terms',
    'Stack and pot',
    'Your stack is the chips you have left to bet. The pot is the chips already committed by the table.',
    'chips',
  ],
  [
    'terms',
    'Button and position',
    'The button marks the dealer. Your position determines when you act. Under the gun is the first player to act pre-flop.',
    'dealer utg',
  ],
  [
    'terms',
    'Kicker',
    'A card outside the main combination that can break a tie. With equal pairs, compare the highest remaining card first, then the second and third.',
    'ties',
  ],
  [
    'terms',
    'Street and runout',
    'A street is one round of betting. The runout is the rest of the board dealt after betting is complete.',
    'flop turn river',
  ],
];
const index = rules.map(([section, title, text, keys]) => ({
  section,
  title,
  text,
  search: [title, text, keys].join(' ').toLowerCase().replaceAll('-', ' '),
}));
export default function Rulebook() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  const current = topics.find(([key]) => key === section);
  const { t, p } = useDesign();
  const { width, height } = useWindowDimensions();
  const [query, set] = useState('');
  const words = query.trim().toLowerCase().replaceAll('-', ' ').split(/\s+/);
  const results = index.filter(
    (v) => (!current || current[0] === v.section) && words.every((word) => v.search.includes(word)),
  );
  return (
    <Page title={current?.[1] ?? 'Rulebook'} scroll={false}>
      <Input
        label="Search rules and rankings"
        max={80}
        value={query}
        set={set}
        placeholder={current ? 'Search this category' : 'Try side pots, all-in or kicker'}
      />
      {!query.trim() && !current ? (
        <ScrollView
          contentContainerStyle={[wrap, { justifyContent: 'center', gap: 12, paddingVertical: 4 }]}
        >
          {topics.map(([key, title, Icon]) => (
            <Button
              key={key}
              big
              label={title}
              icon={Icon}
              style={{
                width: width < 715 ? '47%' : '31%',
                minHeight: Math.max(58, Math.min(96, (height - 180) / 2)),
              }}
              on={() => router.push({ pathname: '/rulebook', params: { section: key } })}
            />
          ))}
        </ScrollView>
      ) : (
        <FlatList
          style={grow}
          keyboardShouldPersistTaps="handled"
          data={results}
          keyExtractor={(v) => v.title}
          ListEmptyComponent={<T>No matches. Try a shorter term.</T>}
          renderItem={({ item }) => (
            <Panel style={{ marginBottom: 8, gap: 6 }}>
              <View style={row}>
                <T size="lead" color={t.gold} bold>
                  {item.title}
                </T>
              </View>
              <T
                style={{
                  lineHeight: Math.round(23 * p.font * (p.large ? 1.18 : 1)),
                  maxWidth: 820,
                }}
              >
                {item.text}
              </T>
            </Panel>
          )}
        />
      )}
    </Page>
  );
}
