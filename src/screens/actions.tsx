import { View, ScrollView, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useState } from 'react';
import {
  ChartColumn,
  Delete,
  Layers,
  Trophy,
  CircleX,
  Check,
  HandCoins,
  ChevronsUp,
  Coins,
  Zap,
} from '@/components/icons';
import { SideChoices, type DropSeat } from '@/components/seating';
import { drawing } from '@/engine/schedule';
import { useSettings } from '@/storage/preferences';
import { Facing } from '@/components/facing';
import { legal, quote } from '@/engine/betting';
import { board, streets, type State, type Move, type Action } from '@/engine/model';
import { committed, pots } from '@/engine/pots';
import { status } from '@/engine/game';
import { T, Tag, Button, Overlay, dialogEdge } from '@/components/ui';
import { row, grow, useDesign } from '@/theme';

type Ops = { s: State; angle?: number; act: (a: Action) => void };
export function Bar({ s, act, keypad, angle }: { keypad: () => void } & Ops) {
  const { t, p } = useDesign();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const compact = width - insets.left - insets.right < 710 * p.font * (p.large ? 1.18 : 1);
  if (drawing(s))
    return (
      <View style={[row, { gap: 4 }]}>
        <T one bold style={grow}>
          {s.players[s.actor].name} · Draw
        </T>
        {[0, 1, 2, 3, 4, 5].map((count) => (
          <Button
            small
            key={count}
            label={count ? String(count) : 'Stand pat'}
            angle={angle}
            on={() => act({ type: 'Draw', count })}
          />
        ))}
      </View>
    );
  if (s.actor < 0)
    return (
      <Button
        compact={compact}
        angle={angle}
        primary
        icon={s.stage === 3 ? Trophy : Layers}
        label={
          s.stage === 3
            ? 'Showdown'
            : 'Reveal ' + streets[s.stage + 1] + ' · ' + board[s.stage + 1] + ' on board'
        }
        on={() => act({ type: 'Reveal' })}
      />
    );
  const l = legal(s);
  const tilted = angle !== undefined && angle % 180 !== 0;
  const turn = (
    <>
      <T one bold color={t.gold} size={tilted ? 'small' : 'body'} style={{ maxWidth: '100%' }}>
        {s.players[s.actor].name}
      </T>
      <T one size="micro" style={{ maxWidth: '100%' }}>
        To call {l.call}
      </T>
    </>
  );
  return (
    <View style={row}>
      <View style={{ flex: compact ? 1.1 : 1.35 }}>
        {angle === undefined ? (
          turn
        ) : (
          <Facing
            angle={angle}
            testID="actor-label"
            fitHeight={60}
            style={{ alignSelf: 'center', maxWidth: tilted ? 82 : '100%' }}
          >
            {turn}
          </Facing>
        )}
      </View>
      <Button
        compact={compact}
        angle={angle}
        label="Fold"
        icon={CircleX}
        danger
        style={grow}
        on={() => act({ type: 'Fold' })}
      />
      <Button
        compact={compact}
        angle={angle}
        icon={l.call ? HandCoins : Check}
        label={l.call ? 'Call ' + l.call : 'Check'}
        primary
        style={{ flex: 1.5 }}
        on={() => act({ type: l.call ? 'Call' : 'Check' })}
      />
      {l.raise && (
        <Button
          compact={compact}
          angle={angle}
          icon={l.kind === 'Raise' ? ChevronsUp : Coins}
          label={l.kind}
          style={grow}
          on={keypad}
        />
      )}
      {l.all && (
        <Button
          compact={compact}
          angle={angle}
          icon={Zap}
          label="All-in"
          style={grow}
          on={() => act({ type: 'All-in' })}
        />
      )}
    </View>
  );
}
export function Keypad({
  s,
  act,
  close,
  angle,
}: {
  s: State;
  angle?: number;
  act: (a: Move) => void;
  close: () => void;
}) {
  const { p, t } = useDesign(),
    [value, set] = useState(''),
    [by, mode] = useState(p.by && !!s.highest);
  const { prefs } = useSettings();
  const q = quote(s, Number(value), by);
  const send = () => act({ type: q.kind, to: q.to });
  const across = Math.abs(dialogEdge(angle)) === 90;
  return (
    <Overlay
      angle={angle}
      style={
        across
          ? { maxWidth: 420, height: '100%', maxHeight: 620, gap: 8, padding: 10 }
          : { maxWidth: 730, ...row, alignItems: 'stretch' }
      }
    >
      <ScrollView style={grow} contentContainerStyle={{ gap: 7 }}>
        <T bold one>
          {s.players[s.actor].name} · Pot {committed(s)}
        </T>
        <View style={row}>
          <Button
            small
            label={s.highest ? 'Raise to' : 'Bet'}
            primary={!by}
            on={() => {
              mode(false);
              set('');
            }}
          />
          {!!s.highest && (
            <Button
              small
              primary={by}
              label="Raise by"
              on={() => {
                mode(true);
                set('');
              }}
            />
          )}
        </View>
        <T size="display" one bold color={q.valid ? t.gold : t.ink}>
          {value || '0'}
        </T>
        <T size="small">
          Min {q.lower} · Max {q.upper}
        </T>
        <T bold one color={q.valid ? t.gold : t.danger}>
          {q.valid
            ? 'Legal · total ' + q.to
            : !value
              ? 'Enter amount'
              : q.to < q.min
                ? 'Below minimum'
                : q.max < s.players[s.actor].stack + s.players[s.actor].street
                  ? 'Above pot limit'
                  : 'Above stack'}
        </T>
        <T size="small">
          Stack {s.players[s.actor].stack} · Left {q.valid ? q.remaining : '—'}
        </T>
        <View style={[row, { flexWrap: 'wrap', gap: 4 }]}>
          <Button
            small
            label="Min"
            accessibilityLabel="Minimum bet"
            on={() => set(String(q.lower))}
          />
          {!q.all && (
            <Button
              small
              label="Max"
              accessibilityLabel="Maximum bet"
              on={() => set(String(q.upper))}
            />
          )}
          {prefs.quick.map((x) => {
            const to = x.endsWith('%')
              ? s.highest + Math.round(((committed(s) + q.call) * parseInt(x)) / 100)
              : s.big * parseInt(x);
            return (
              <Button
                small
                key={x}
                label={x}
                disabled={to < q.min || to > q.max}
                on={() => {
                  mode(false);
                  set(String(to));
                }}
              />
            );
          })}
        </View>
        {q.all && <Button icon={Zap} label="All-in" on={() => act({ type: 'All-in' })} />}
      </ScrollView>
      <View style={{ flex: across ? undefined : 1.45, gap: 5, justifyContent: 'center' }}>
        {[
          [1, 2, 3],
          [4, 5, 6],
          [7, 8, 9],
          ['Clear', 0, 'Backspace'],
        ].map((line, i) => (
          <View key={i} style={row}>
            {line.map((v) => (
              <Button
                key={v}
                label={String(v)}
                icon={v === 'Backspace' ? Delete : undefined}
                only={v === 'Backspace'}
                style={grow}
                on={() =>
                  set(
                    v === 'Clear'
                      ? ''
                      : v === 'Backspace'
                        ? value.slice(0, -1)
                        : (value + v).slice(0, 9),
                  )
                }
              />
            ))}
          </View>
        ))}
        <View style={row}>
          <Button style={grow} label="Cancel" on={close} />
          <Button style={grow} primary icon={Check} label="Confirm" disabled={!q.valid} on={send} />
        </View>
      </View>
    </Overlay>
  );
}
export function Details({
  s,
  id,
  close,
  stats,
  profile,
  moveSeat,
}: {
  s: State;
  id: number;
  close: () => void;
  stats?: () => void;
  profile?: React.ReactNode;
  moveSeat?: DropSeat;
}) {
  const q = s.players[id],
    { list, excess } = pots(s);
  return (
    <Overlay>
      <ScrollView contentContainerStyle={{ gap: 10 }}>
        {q ? (
          <>
            <Tag>{status(s, id)}</Tag>
            {s.result && (
              <T bold>
                Received {s.result.won[id]} · Net {s.result.delta[id] > 0 ? '+' : ''}
                {s.result.delta[id]}
              </T>
            )}
            <T bold size="title">
              {q.name}
            </T>
            <T>
              Balance {q.stack} · Street {q.street} · Hand {q.total}
            </T>
            <T>
              Turn order {id + 1} · Physical seat {s.seats.indexOf(id) + 1}
            </T>
            {profile}
            {moveSeat && <SideChoices id={id} seats={s.seats} sides={s.sides} drop={moveSeat} />}
          </>
        ) : (
          <>
            <Tag>
              Hand {s.hand} · {committed(s)} committed
            </Tag>
            {list.map((pot, i) => (
              <View key={i}>
                <T bold>
                  {i ? 'Side ' + i : 'Main'} · {pot.amount}
                </T>
                <T>{pot.eligible.map((k) => s.players[k].name).join(', ')}</T>
              </View>
            ))}
            {excess && (
              <T>
                Unmatched · {s.players[excess.id].name} {excess.amount}
              </T>
            )}
            {s.refund && (
              <T>
                Returned · {s.players[s.refund.id].name} {s.refund.amount}
              </T>
            )}
            {s.players.map((v, i) => (
              <T key={i}>
                {v.name} · street {v.street} · hand {v.total}
              </T>
            ))}
          </>
        )}
      </ScrollView>
      <View style={row}>
        {q && stats && <Button style={grow} icon={ChartColumn} label="Statistics" on={stats} />}
        <Button primary style={grow} label="Close" on={close} />
      </View>
    </Overlay>
  );
}
