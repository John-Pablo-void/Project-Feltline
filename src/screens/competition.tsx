import { useState, useEffect } from 'react';
import { ScrollView, View } from 'react-native';
import { clockText, schedule, capacity } from '@/engine/schedule';
import type { Board } from '@/storage/play';
import type { Action } from '@/engine/model';
import { Button, T, Input, Tag, Overlay } from '@/components/ui';
import { useDesign, grow, row, wrap, palette } from '@/theme';
export function Timer({ b }: { b: Board }) {
  const { t } = useDesign(),
    [now, time] = useState(Date.now);
  useEffect(() => {
    const n = setInterval(() => time(Date.now()), 500);
    return () => clearInterval(n);
  }, []);
  const s = b.state,
    c = b.clock!,
    dt = Math.max(0, now - (b.since ?? now)),
    tour = s.rules.tournament;
  const l = tour ? schedule(tour.levels, c.ms + dt) : null;
  const left = (s.rules.turnSeconds ?? 0) * 1000 - c.turn - dt,
    bank = c.banks[s.actor] ?? 0;
  if (!l && (!s.rules.turnSeconds || s.actor < 0)) return null;
  return (
    <View style={[row, { justifyContent: 'center', height: 21 }]}>
      {l && (
        <T one bold size="small" style={{ flexShrink: 1 }} color={l.break ? t.danger : t.gold}>
          {l.break ? 'Break' : 'L' + l.level} {l.left ? clockText(l.left) : 'Final'} · Ante{' '}
          {s.ante ?? 0}　{l.next ? 'Next ' + l.next.small + ' / ' + l.next.big : ''}　
          {s.players.filter((p) => p.stack || (!s.result && !p.out)).length}/{s.players.length} live
        </T>
      )}
      {!!s.rules.turnSeconds && s.actor >= 0 && (
        <T bold size="small" color={left <= 0 ? t.danger : t.ink}>
          {left > 0 ? 'Turn ' + clockText(left) : bank + left > 0 ? 'Bank active' : 'Time up'} ·
          Bank {clockText(bank + Math.min(0, left))}
        </T>
      )}
    </View>
  );
}
export function Changes({
  b,
  perform,
  close,
  offer,
  info,
}: {
  offer?: (seat: number) => void;
  info?: import('@/room/host').Snapshot;
  b: Board;
  perform: (a: Action) => void;
  close: () => void;
}) {
  const s = b.state,
    t = s.rules.tournament,
    [name, rename] = useState('');
  const [now] = useState(Date.now);
  const canJoin =
    t &&
    s.players.length < capacity(s.rules) &&
    schedule(t.levels, (b.clock?.ms ?? 0) + now - (b.since ?? now)).level <= t.late;
  return (
    <Overlay>
      <Tag>Between hands · {s.players.filter((q) => q.stack && !q.away).length} playing</Tag>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
        {s.players.map((q, id) => (
          <View key={id} style={wrap}>
            <T one style={grow}>
              {q.name} · {q.stack}
            </T>
            {offer && info && info.connected[id] && id !== info.host && (
              <Button
                small
                label="Make host"
                on={() => {
                  close();
                  offer(id);
                }}
              />
            )}
            {!!q.stack && (
              <Button
                small
                label={q.away ? 'Return' : 'Sit out'}
                on={() => perform({ type: 'Break', id, away: !q.away })}
              />
            )}
            {!!t?.rebuy && !q.stack && (
              <Button
                small
                label={'Rebuy +' + t.rebuy}
                on={() => perform({ type: 'Buy', kind: 'rebuy', id })}
              />
            )}
            {!!t?.addon && !!q.stack && !q.addon && (
              <Button
                small
                label={'Add-on +' + t.addon}
                on={() => perform({ type: 'Buy', kind: 'addon', id })}
              />
            )}
          </View>
        ))}
        {canJoin && (
          <>
            <Tag>Late registration · until level {t.late}</Tag>
            <View style={row}>
              <Input style={grow} label="Player name" value={name} set={rename} />
              <Button
                small
                label="Register"
                disabled={!name.trim()}
                on={() =>
                  perform({
                    type: 'Register',
                    player: { name: name.trim(), color: palette[s.players.length] },
                    elapsed: 0,
                  })
                }
              />
            </View>
            <T size="small">
              In a room, register first. The new player joins with this name and the player code.
            </T>
          </>
        )}
      </ScrollView>
      <Button label="Done" primary on={close} />
    </Overlay>
  );
}
