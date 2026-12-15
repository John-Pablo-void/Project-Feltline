import { useState } from 'react';
import { FlatList, ScrollView, Pressable, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { ranks } from '@/engine/model';
import { Page, T, Tag } from '@/components/ui';
import { RoyalFan } from '@/components/menu-art';
import { SearchBox } from '@/components/search';
import { handExamples } from '@/components/hand-examples';
import { Faces } from '@/screens/cards';
import { searchKey } from '@/storage/search';
import {
  ChevronRight,
  BookOpen,
  Users,
  Coins,
  Layers,
  Crown,
  Spade,
  LayoutGrid,
} from '@/components/icons';
import { grow, row, center, useDesign } from '@/theme';

const topics = [
  ['basics', 'Getting started', Users],
  ['streets', 'Hand stages', Layers],
  ['betting', 'Betting', Coins],
  ['pots', 'Pots & ties', Spade],
  ['hands', 'Hand rankings', Crown],
  ['variants', 'Poker variants', LayoutGrid],
  ['terms', 'Glossary', BookOpen],
] as const;
type Topic = (typeof topics)[number][0];
type Article = [Topic, string, string, string, string[]?];
const rules: Article[] = [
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
    'Texas Hold’em basics',
    'Each player receives two private hole cards. Combine them with five shared cards to make the best five-card hand. You can play both, one or neither hole card. Win the pot by having the best hand at showdown or by getting every opponent to fold. Use real cards. Feltline only tracks fictional chips.',
    'deck goal board community',
  ],
  [
    'basics',
    'Button and blinds',
    'The dealer button D sets the order. The next two live players in logical order post the small blind (SB) and big blind (BB) before the deal. A short stack posts what it has. With automatic rotation the button moves after each hand. Heads-up, the button posts SB and acts first before the flop, last afterwards. With two or three players, drag a player to any side or tap their name to choose a side. In setup, seat numbers set clockwise turn order. Moving a marker during play keeps that order.',
    'dealer heads up positions rotation',
  ],
  [
    'basics',
    'Automatic showdown',
    'Tap My cards as soon as you’re dealt in. Scan your hand or pick cards by suit and rank. Save my cards keeps them on your phone for this hand. At showdown, wait for the host to confirm the board. Hold the eye to check your cards and release to hide them. Use Edit cards to fix a mistake. Tap Confirm cards to send them to the host.',
    'multiplayer private hole cards',
  ],
  [
    'basics',
    'Community cards',
    'In a room the host uses Board for the flop, turn and river. Scan all 3, 4 or 5 cards, or add the next one by hand. Save to share them. At showdown choose Enter cards and confirm the board. Check the winning five before paying out. One phone uses manual showdown.',
    'multiplayer showdown',
  ],
  [
    'basics',
    'Taking a card photo',
    'Tap Scan, then Use camera and Take photo, or Choose photo. For two hole cards, fan them out with a rank and suit visible on each. For longer rows, include all edges and leave a small gap on a darker surface. You can turn the phone either way. Check each suggestion. A question mark means you need to fill in a card by hand.',
    'multiplayer scanner camera',
  ],
  [
    'basics',
    'Tournament and clocks',
    'Antes post before blinds. Changes to blinds and breaks apply between hands. Sit out, register or buy chips using Seats after a hand. A time bank counts down after turn time expires. The host resolves timeouts. Pause and save to suspend the clock.',
    'rebuy add-on',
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
    'Read from strongest to weakest. Compare the best five cards only. In Short Deck, a flush beats a full house.',
    'strength order',
  ],
  ...ranks.map(([name, text], i): Article => [
    'hands',
    i + 1 + '. ' + name,
    text,
    'rankings poker hands',
    handExamples[i],
  ]),
  [
    'hands',
    'Breaking ties',
    'Compare the ranks that make up the hand, then any kickers from high to low. For a full house, compare the three of a kind before the pair. For two pair, compare the higher pair first, then the lower pair, then the kicker. If all five ranks match, split the pot. Suits never break a tie.',
    'tiebreakers split',
  ],
  [
    'hands',
    'Aces in straights',
    'An ace can be high or low. A–2–3–4–5 is a five-high straight. A straight cannot wrap around, so Q–K–A–2–3 does not count. A royal flush is the highest straight flush.',
    'wheel ace high',
  ],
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
const index = rules.map(([section, title, text, keys, example]) => ({
  section,
  title,
  text,
  example,
  search: searchKey([title, text, keys].join(' ')),
}));
const chapters = topics.filter(([key]) => key !== 'hands');
function show(section: Topic) {
  router.push({ pathname: '/rulebook', params: { section } });
}
export default function Rulebook() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  const current = topics.find(([id]) => id === section);
  const { t, p } = useDesign();
  const { width, height } = useWindowDimensions();
  const compact = width < 715 || height < 365;
  const [query, set] = useState('');
  const key = searchKey(query);
  const words = key.split(/\s+/);
  const results = index.filter(
    (v) => (!current || current[0] === v.section) && words.every((word) => v.search.includes(word)),
  );
  return (
    <Page
      title={current?.[1] ?? 'Rulebook'}
      scroll={false}
      tools={
        <View style={{ width: compact ? '43%' : '40%', maxWidth: 425 }}>
          <SearchBox label="Search rules and rankings" value={query} set={set} />
        </View>
      }
    >
      {!key && !current ? (
        <View style={[row, grow, { alignItems: 'stretch', gap: compact ? 12 : 26 }]}>
          <Pressable
            onPress={() => show('hands')}
            accessibilityRole="button"
            accessibilityLabel="Hand rankings"
            accessibilityHint="See the ten hands with examples"
            style={({ pressed }) => ({
              width: compact ? '41%' : '42%',
              backgroundColor: pressed ? t.button : t.surface,
              borderWidth: 1,
              borderColor: t.edge,
              borderRadius: t.radius,
              padding: 7,
              paddingLeft: 14,
              boxShadow: t.shadow,
            })}
          >
            <View
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: 8,
                borderLeftWidth: 1,
                borderColor: t.edge,
              }}
            />
            <View
              style={[
                center,
                grow,
                {
                  padding: compact ? 7 : 12,
                  gap: compact ? 6 : 9,
                  borderColor: t.gold,
                  borderWidth: 1,
                  borderRadius: Math.min(t.radius, 10),
                },
              ]}
            >
              <Tag>Quick guide</Tag>
              <View style={{ ...grow, width: '95%', maxHeight: 230 }}>
                <RoyalFan />
              </View>
              <T title bold color={t.gold} size={compact ? 18 : 25} style={{ textAlign: 'center' }}>
                Hand rankings
              </T>
              <View style={[row, center, { gap: 3 }]}>
                <T size="small" color={t.muted}>
                  10 examples
                </T>
                <ChevronRight size={16} color={t.gold} />
              </View>
            </View>
          </Pressable>
          <ScrollView style={grow} contentContainerStyle={{ flexGrow: 1 }}>
            {chapters.map(([id, label, Icon], i) => (
              <Pressable
                key={id}
                onPress={() => show(id)}
                accessibilityRole="button"
                accessibilityLabel={label}
                style={({ pressed }) => [
                  row,
                  {
                    flexGrow: 1,
                    minHeight: compact ? 40 : 48,
                    gap: compact ? 8 : 14,
                    paddingHorizontal: compact ? 3 : 12,
                    borderBottomWidth: 1,
                    borderColor: t.edge,
                    backgroundColor: pressed ? t.button : 'transparent',
                  },
                ]}
              >
                <T title color={t.gold} size={compact ? 17 : 21}>
                  0{i + 1}
                </T>
                <T bold size={compact ? 'body' : 'lead'} style={{ flexShrink: 1 }}>
                  {label}
                </T>
                <View
                  style={{
                    ...grow,
                    borderBottomColor: t.edge,
                    borderBottomWidth: 1,
                    borderStyle: 'dotted',
                  }}
                />
                <Icon color={t.gold} size={compact ? 17 : 20} />
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : (
        <FlatList
          key={section}
          style={{ ...grow, backgroundColor: t.surface, borderRadius: t.radius }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: compact ? 12 : 20, paddingBottom: 16 }}
          data={results}
          keyExtractor={(v) => v.title}
          ListEmptyComponent={
            <T style={{ paddingVertical: 16 }}>No matches. Try a shorter term.</T>
          }
          renderItem={({ item }) => (
            <View
              style={[
                row,
                {
                  gap: compact ? 12 : 24,
                  paddingVertical: compact ? 10 : 14,
                  borderBottomColor: t.edge,
                  borderBottomWidth: 1,
                },
              ]}
            >
              <View style={{ ...grow, gap: 4 }}>
                {!current && <Tag>{topics.find(([id]) => id === item.section)?.[1]}</Tag>}
                <T size={compact ? 'body' : 'lead'} color={t.gold} bold>
                  {item.title}
                </T>
                <T
                  size={compact ? 'small' : 'body'}
                  style={{
                    lineHeight: Math.round((compact ? 19 : 22) * p.font * (p.large ? 1.18 : 1)),
                    maxWidth: 840,
                  }}
                >
                  {item.text}
                </T>
              </View>
              {item.example && (
                <View>
                  <Faces list={item.example} />
                </View>
              )}
            </View>
          )}
        />
      )}
    </Page>
  );
}
