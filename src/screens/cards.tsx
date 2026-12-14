import { useEffect, useState } from 'react';
import { Eye, EyeOff } from '@/components/icons';
import { Scanner } from './scanner';
import type { ScanMode } from '@/engine/recognize';
import { AppState, View, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { Button, Tag, T, Panel, Overlay } from '@/components/ui';
import { row, grow, useDesign, center } from '@/theme';
import { deck, suits, holeCount, communityCount, type Show } from '@/engine/cards';
import { ranks } from '@/engine/model';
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
}: {
  room: Snapshot;
  send: (cmd: CardCommand) => void;
  cancel: () => void;
}) {
  const s = room.board!.state,
    e = room.entry,
    v = s.rules.variant;
  const { t } = useDesign(),
    { width } = useWindowDimensions();
  const host = room.me === room.host;
  const [mode, changeMode] = useState<ScanMode>('corner'),
    [scan, camera] = useState(false),
    [candidate, suggest] = useState('');
  const [editing, edit] = useState(false),
    [selected, set] = useState<string[]>([]),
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
  const count = e ? holeCount(v) : communityCount(v);
  const input = !e || e.waiting.includes(room.me) || editing;
  const names = s.players.map((q) => q.name);
  const list = pots(s).list;
  const manual = () => {
    if (e) send({ kind: 'manual' });
    cancel();
  };
  const ready = e?.preview;
  const compact = width < 700;
  const hint = selected.length
    ? 'Tap a selected card to remove it.'
    : 'Only the board and winning five are saved.';
  const submit = () => {
    if (!e) send({ kind: 'board', cards: selected });
    else send({ kind: 'hand', cards: selected, generation: e.generation });
    edit(false);
  };
  return (
    <View style={[row, grow, { alignItems: 'stretch' }]}>
      <Panel style={{ flex: input ? 0.76 : 1, padding: 10 }}>
        <ScrollView contentContainerStyle={{ gap: 8 }}>
          <Tag>
            {!e
              ? count
                ? 'Community cards'
                : 'Draw showdown'
              : e.board.length
                ? 'Board'
                : 'Five-card draw'}
          </Tag>
          {!!e?.board.length && <Faces list={e.board} />}
          {!e && (
            <T size="small">
              {count
                ? 'Enter the five cards on the table. Each live player will confirm their own cards.'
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
        {host && <Button label="Manual showdown" small on={manual} />}
      </Panel>
      <Panel style={{ flex: 1.55, padding: 9, gap: 6 }}>
        {input ? (
          <>
            <View style={row}>
              <Tag>
                {e ? 'Your hand' : 'Board'} · {selected.length}/{count}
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
                          blocked = e?.board.includes(c);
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
            <View style={row}>
              {selected.length < count && <Button small label="Scan" on={() => camera(true)} />}
              {!!count && (
                <Button small label="Clear" disabled={!selected.length} on={() => set([])} />
              )}
              <Button
                small
                style={grow}
                primary
                disabled={selected.length !== count}
                label={e ? 'Confirm my cards' : count ? 'Confirm board' : 'Request hands'}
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
          select={(c) => {
            camera(false);
            suggest(c);
          }}
        />
      )}
      {!!candidate && (
        <Overlay>
          <Tag>Check card · {nameOf(candidate)}</Tag>
          <Faces list={[candidate]} />
          <T>
            {selected.includes(candidate) || e?.board.includes(candidate)
              ? 'Already in play. Choose a different card.'
              : !deck(v).includes(candidate)
                ? 'This card is not in this deck.'
                : 'Check the rank and suit before adding. The photo stays on this device.'}
          </T>
          <View style={row}>
            <Button small label="Enter manually" on={() => suggest('')} />
            <Button
              small
              label="Scan again"
              on={() => {
                suggest('');
                camera(true);
              }}
            />
            <Button
              small
              label="Add card"
              primary
              disabled={
                selected.includes(candidate) ||
                e?.board.includes(candidate) ||
                !deck(v).includes(candidate)
              }
              on={() => {
                set([...selected, candidate]);
                suggest('');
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
