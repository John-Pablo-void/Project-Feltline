import { useEffect, useState } from 'react';
import { Eye, EyeOff } from '@/components/icons';
import { Scanner } from './scanner';
import type { Reading } from '@/engine/card-photo';
import type { ScanMode } from '@/engine/recognize';
import { AppState, View, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { Button, Tag, T, Panel, Overlay } from '@/components/ui';
import { row, grow, useDesign, center } from '@/theme';
import { deck, suits, holeCount, communityCount, type Show } from '@/engine/cards';
import { scanAdditions } from '@/engine/card-row';
import { board as boardSize, streets, ranks } from '@/engine/model';
import { pots, split } from '@/engine/pots';
import { potName } from '@/storage/journal';
import type { Snapshot, CardCommand } from '@/room/host';

export const face = (c: string) => c[0].replace('T', '10') + '♣♦♥♠'[suits.indexOf(c[1])];
export const nameOf = (c: string) =>
  c[0].replace('T', '10') + ' of ' + ['clubs', 'diamonds', 'hearts', 'spades'][suits.indexOf(c[1])];
export function Faces({
  list,
  bright = false,
  remove,
}: {
  list: string[];
  bright?: boolean;
  remove?: (c: string) => void;
}) {
  const compact = useWindowDimensions().width < 700;
  return (
    <View style={[row, { gap: compact ? 3 : 4, flexWrap: 'wrap', flexShrink: 1 }]}>
      {list.map((c) => (
        <Pressable
          key={c}
          accessible
          disabled={!remove}
          accessibilityRole={remove ? 'button' : 'text'}
          onPress={remove ? () => remove(c) : undefined}
          accessibilityLabel={(remove ? 'Remove ' : '') + nameOf(c)}
          style={{
            ...center,
            borderRadius: 6,
            minWidth: compact ? 27 : 34,
            paddingHorizontal: compact ? 1 : 3,
            height: remove ? 40 : compact ? 34 : 39,
            backgroundColor: bright ? '#ffdc90' : '#fff9e9',
            borderWidth: 1,
            borderColor: bright ? '#c59028' : '#d5c6a9',
          }}
        >
          <T size={compact ? 14 : 16} color={'hd'.includes(c[1]) ? '#b12335' : '#18232b'} bold>
            {face(c)}
          </T>
        </Pressable>
      ))}
    </View>
  );
}
export function Winners({ show, names }: { show: Show; names: string[] }) {
  return (
    <>
      {show.winners.map((pot, i) => (
        <View key={i} style={{ gap: 6 }}>
          {pot.map((h) => (
            <View key={h.id} style={{ gap: 4 }}>
              <Tag>
                {potName(i)} · {names[h.id]} · {ranks[h.rank][0]}
              </Tag>
              <Faces list={h.five} bright />
            </View>
          ))}
        </View>
      ))}
    </>
  );
}
export function CardTable({
  room,
  send,
  cancel,
  localCards,
  savePrivate,
}: {
  localCards?: string[];
  savePrivate?: (cards: string[]) => void;
  room: Snapshot;
  send: (cmd: CardCommand) => void;
  cancel: () => void;
}) {
  const s = room.board!.state,
    e = savePrivate ? undefined : room.entry,
    v = s.rules.variant;
  const { t } = useDesign(),
    { width } = useWindowDimensions();
  const host = room.me === room.host;
  const hand = !!e || !!savePrivate;
  const board = hand ? (room.entry?.board ?? room.community ?? []) : undefined;
  const [mode, changeMode] = useState<ScanMode>('whole'),
    [scan, camera] = useState(false),
    [scanCount, setScanCount] = useState(0),
    [reading, suggest] = useState<Reading>();
  const candidate = reading?.cards.filter((c): c is string => !!c) ?? [];
  const [editing, edit] = useState(false),
    [selected, set] = useState<string[]>(() =>
      hand ? (localCards ?? []) : (room.community ?? []),
    ),
    [suit, pick] = useState('s');
  const [visible, reveal] = useState(false);
  useEffect(() => {
    if (!visible) return;
    const timeout = setTimeout(() => reveal(false), 5000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') reveal(false);
    });
    return () => {
      clearTimeout(timeout);
      sub.remove();
    };
  }, [visible]);
  const remove = (card: string) => {
    set(selected.filter((c) => c !== card));
    pick(card[1]);
  };
  const [confirm, review] = useState<number>();
  // Opening a showdown on other phones must never reveal an earlier draft automatically.
  const [revealed, showHand] = useState(!e || !localCards?.length);
  const conflict = selected.some((c) => board?.includes(c));
  const live = !hand && s.stage < 4;
  const count = hand ? holeCount(v) : live ? boardSize[s.stage] : communityCount(v);
  const clearing = live && !!room.community?.length && !selected.length;
  const rowSizes = hand
    ? [2, 3, 4, 5].filter((n) => n <= count - selected.length)
    : [3, 4, 5].filter((n) => n <= count && n > selected.length);
  const rowCount =
    scanCount === 1
      ? 1
      : rowSizes.includes(scanCount)
        ? scanCount
        : live && rowSizes.includes(count)
          ? count
          : (rowSizes[0] ?? 1);
  let additions: string[] = [];
  let problem = '';
  if (reading && candidate.length) {
    try {
      additions = scanAdditions(candidate, selected, count, v, board, reading.cards.length);
    } catch (error) {
      problem = error instanceof Error ? error.message : 'Check these cards.';
    }
  }
  const input = !e || e.waiting.includes(room.me) || editing;
  const names = s.players.map((q) => q.name);
  const list = pots(s).list;
  const manual = () => {
    if (e) send({ kind: 'manual' });
    cancel();
  };
  const ready = e?.preview;
  const compact = width < 700;
  const hint =
    !hand && selected.length >= 3 && selected.length < count
      ? 'Pick the next card below or scan the full row again.'
      : selected.length
        ? 'Tap a selected card to remove it.'
        : hand
          ? 'Review your cards before confirming.'
          : 'Scan a row or pick cards by suit.';
  const submit = () => {
    if (savePrivate) return savePrivate(selected);
    if (live) send({ kind: 'street', cards: selected });
    else if (!e) send({ kind: 'board', cards: selected });
    else send({ kind: 'hand', cards: selected, generation: e.generation });
    edit(false);
  };
  return (
    <View style={[row, grow, { alignItems: 'stretch' }]}>
      <Panel style={{ flex: input ? 0.76 : 1, padding: 10 }}>
        <ScrollView contentContainerStyle={{ gap: 8 }}>
          <Tag>
            {savePrivate
              ? 'My cards · Private'
              : !e
                ? count
                  ? live
                    ? streets[s.stage] + ' · ' + count + ' cards'
                    : 'Community cards'
                  : 'Draw showdown'
                : e.board.length
                  ? 'Board'
                  : 'Five-card draw'}
          </Tag>
          {savePrivate && (
            <T size="small">
              Only on this phone for this hand. Review and confirm at showdown to send your cards to
              the host.
            </T>
          )}
          {!!board?.length && <Faces list={board} />}
          {!hand && (
            <T size="small">
              {count
                ? live
                  ? 'Scan the full row or pick cards by hand. Saving shows the board to everyone.'
                  : 'Confirm all five cards to request private hands. Scan 3, 4 or 5 cards, or pick them by hand.'
                : 'Ask each remaining player to enter their final five cards.'}
            </T>
          )}
          {e && (
            <>
              <Tag>{e.waiting.length ? 'Waiting for' : 'All hands in'}</Tag>
              {e.waiting.map((i) => (
                <T key={i} size="small">
                  {names[i]}
                  {room.connected[i] ? '' : ' · offline'}
                </T>
              ))}
            </>
          )}
          {compact && input && (
            <T size="micro" color={t.muted}>
              {hint}
            </T>
          )}
          {e?.own && !input && (
            <>
              {visible && <Faces list={e.own} />}
              <View style={[row, { flexWrap: 'wrap', gap: 4 }]}>
                <Button
                  small
                  icon={visible ? EyeOff : Eye}
                  label={visible ? 'Hide cards' : 'Show my cards'}
                  on={() => reveal(!visible)}
                />
                <Button
                  small
                  label="Correct cards"
                  on={() => {
                    reveal(false);
                    set(e.own!);
                    edit(true);
                  }}
                />
              </View>
            </>
          )}
          {host && e && (
            <Button small label="Reset board and hands" on={() => send({ kind: 'manual' })} />
          )}
        </ScrollView>
        {(host || savePrivate) && (
          <Button
            label={savePrivate || live ? 'Back to table' : 'Manual showdown'}
            small
            on={manual}
          />
        )}
      </Panel>
      <Panel style={{ flex: 1.55, padding: 9, gap: 6 }}>
        {input && !revealed ? (
          <View style={[grow, center, { gap: 10 }]}>
            <Tag>Private hand saved</Tag>
            <Button icon={Eye} primary label="Review my cards" on={() => showHand(true)} />
            <T size="small">Confirm your hand to send it to the host.</T>
          </View>
        ) : input ? (
          <>
            <View style={row}>
              <Tag>
                {hand ? 'Your hand' : 'Board'} · {selected.length}/{count}
              </Tag>
              <View style={grow} />
              {!!selected.length && <Faces list={selected} remove={remove} />}
            </View>
            <ScrollView contentContainerStyle={{ gap: 6 }}>
              {!!count && (
                <>
                  <View style={[row, { gap: 4 }]}>
                    {[...suits].map((c, i) => (
                      <Button
                        small
                        style={{ ...grow, paddingHorizontal: 2 }}
                        key={c}
                        accessibilityLabel={['♣ Clubs', '♦ Diamonds', '♥ Hearts', '♠ Spades'][i]}
                        primary={suit === c}
                        label={
                          compact ? '♣♦♥♠'[i] : ['♣ Clubs', '♦ Diamonds', '♥ Hearts', '♠ Spades'][i]
                        }
                        on={() => pick(c)}
                      />
                    ))}
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                    {deck(v)
                      .filter((c) => c[1] === suit)
                      .map((c) => {
                        const picked = selected.includes(c),
                          blocked = !picked && board?.includes(c);
                        return (
                          <Pressable
                            key={c}
                            accessibilityLabel={nameOf(c)}
                            accessibilityRole="button"
                            accessibilityState={{
                              selected: picked,
                              disabled: !!blocked || (!picked && selected.length === count),
                            }}
                            disabled={blocked || (!picked && selected.length === count)}
                            onPress={() =>
                              set(picked ? selected.filter((x) => x !== c) : [...selected, c])
                            }
                            style={{
                              ...center,
                              width: '13%',
                              height: 44,
                              borderRadius: 6,
                              backgroundColor: picked ? '#ffd880' : '#fff9eb',
                              opacity: blocked ? 0.22 : 1,
                            }}
                          >
                            <T size={17} bold color={'hd'.includes(suit) ? '#b12335' : '#14222b'}>
                              {face(c)}
                            </T>
                          </Pressable>
                        );
                      })}
                  </View>
                </>
              )}
              {!compact && (
                <T size="micro" color={t.muted}>
                  {hint}
                </T>
              )}
            </ScrollView>
            {conflict && (
              <T color={t.danger} size="small">
                A card is on the board. Tap it above to replace it.
              </T>
            )}
            <View style={row}>
              {selected.length < count && <Button small label="Scan" on={() => camera(true)} />}
              {!!count && (
                <Button small label="Clear" disabled={!selected.length} on={() => set([])} />
              )}
              <Button
                small
                style={grow}
                primary
                disabled={
                  conflict ||
                  (savePrivate
                    ? !selected.length && !localCards?.length
                    : !clearing && selected.length !== count)
                }
                label={
                  savePrivate
                    ? selected.length || !localCards?.length
                      ? 'Save my cards'
                      : 'Forget my cards'
                    : live
                      ? clearing
                        ? 'Clear board'
                        : 'Save ' + streets[s.stage].toLowerCase()
                      : e
                        ? 'Confirm my cards'
                        : count
                          ? 'Confirm board'
                          : 'Request hands'
                }
                on={submit}
              />
            </View>
          </>
        ) : ready ? (
          <>
            <ScrollView contentContainerStyle={{ gap: 10 }}>
              <Winners show={ready} names={names} />
            </ScrollView>
            <Button primary label="Review awards" on={() => review(e.review)} />
          </>
        ) : (
          <View style={[grow, center]}>
            <Tag>{e.own ? 'Cards confirmed' : 'Watching showdown'}</Tag>
            <T size="small">Waiting for the host to award the pot.</T>
          </View>
        )}
      </Panel>
      {scan && (
        <Scanner
          mode={mode}
          changeMode={changeMode}
          close={() => camera(false)}
          batch={{
            options: rowSizes,
            board: !hand,
            count: rowCount,
            set: setScanCount,
            review: (list) => {
              camera(false);
              suggest(list);
            },
          }}
          select={(c) => {
            camera(false);
            suggest({ cards: [c], single: [] });
          }}
        />
      )}
      {reading && (
        <Overlay>
          <Tag>
            {reading.cards.length === 1
              ? 'Check card · ' + nameOf(candidate[0])
              : hand
                ? 'Check your cards'
                : 'Check the ' + ['', '', '', 'flop', 'turn', 'river'][reading.cards.length]}
          </Tag>
          <View style={[row, { gap: 6 }]}>
            {reading.cards.map((card, i) =>
              card ? (
                <Faces key={i} list={[card]} bright={additions.includes(card)} />
              ) : (
                <View
                  key={i}
                  style={{
                    ...center,
                    borderRadius: 6,
                    borderColor: t.edge,
                    borderWidth: 1,
                    width: 34,
                    height: 39,
                  }}
                >
                  <T bold>?</T>
                </View>
              ),
            )}
          </View>
          {!!reading.single.length && (
            <T size="small" color={t.gold}>
              {reading.cards.length === 1
                ? 'Only one corner was clear.'
                : 'Only one corner was clear on ' +
                  (reading.single.length > 1 ? 'cards ' : 'card ') +
                  reading.single.map((i) => i + 1).join(', ') +
                  '.'}
            </T>
          )}
          <T size="small" color={problem ? t.danger : t.ink}>
            {problem ||
              (candidate.length < reading.cards.length
                ? 'Add the recognised cards, then fill in the missing ones by hand.'
                : candidate.length > 1 && !hand && selected.length
                  ? 'Only the highlighted cards will be added.'
                  : 'Check each rank and suit. The photo stays on this device.')}
          </T>
          <View style={[row, { flexWrap: 'wrap', gap: 6 }]}>
            <Button small label="Enter manually" on={() => suggest(undefined)} />
            <Button
              small
              label="Scan again"
              on={() => {
                suggest(undefined);
                camera(true);
              }}
            />
            <Button
              small
              label={additions.length > 1 ? 'Add ' + additions.length + ' cards' : 'Add card'}
              primary
              disabled={!!problem}
              on={() => {
                set([...selected, ...additions]);
                if (reading.cards.length > 1) setScanCount(0);
                suggest(undefined);
              }}
            />
          </View>
        </Overlay>
      )}
      {ready && confirm === e.review && (
        <Overlay>
          <Tag>Confirm distribution</Tag>
          {!!room.board?.undone && (
            <T color={t.danger}>This replaces {room.board.undone} undone actions.</T>
          )}
          <ScrollView>
            {ready.winners.map((pot, i) => (
              <T key={i}>
                {potName(i)} ·{' '}
                {split(
                  list[i],
                  pot.map((h) => h.id),
                  s.dealer,
                  names.length,
                )
                  .map((p) => names[p.id] + ' +' + p.amount)
                  .join(', ')}
              </T>
            ))}
          </ScrollView>
          <View style={row}>
            <Button label="Cancel" on={() => review(undefined)} />
            <Button
              primary
              label="Distribute"
              on={() => send({ kind: 'settle', generation: e.generation, review: confirm })}
            />
          </View>
        </Overlay>
      )}
    </View>
  );
}
