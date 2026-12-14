import { useState, useEffect } from 'react';
import { ScrollView, View, Pressable } from 'react-native';
import { Clock, Layers, Trophy, Users } from '@/components/icons';
import { clockText, schedule, capacity } from '@/engine/schedule';
import type { Board } from '@/storage/play';
import type { Action } from '@/engine/model';
import { Button, T, Input, Tag, Overlay } from '@/components/ui';
import { useDesign, grow, row, wrap, palette } from '@/theme';
function useClock(b: Board) {
  const [now, time] = useState(Date.now);
  const s = b.state,
    c = b.clock,
    tour = s.rules.tournament;
  const ticking = !!c;
  useEffect(() => {
    if (!ticking) return;
    const n = setInterval(() => time(Date.now()), 500);
    return () => clearInterval(n);
  }, [ticking]);
  const dt = Math.max(0, now - (b.since ?? now));
  return { dt, l: tour ? schedule(tour.levels, (c?.ms ?? 0) + dt) : undefined };
}

export function NextDeal({
  b,
  champion,
  offline,
  adjust,
  on,
}: {
  b: Board;
  champion: boolean;
  offline: boolean;
  adjust: () => void;
  on: () => void;
}) {
  const { l } = useClock(b);
  const seats = b.state.players.filter((p) => p.stack && !p.away).length;
  if (champion) return <Button primary style={grow} icon={Trophy} label="Finish game" on={on} />;
  if (l?.break)
    return (
      <Button style={grow} icon={Clock} label={'Break · ' + clockText(l.left)} disabled on={on} />
    );
  if (offline || seats < 2)
    return (
      <Button
        primary
        style={grow}
        icon={Users}
        label={offline ? 'Check offline seats' : 'Return players'}
        on={adjust}
      />
    );
  return <Button primary style={grow} icon={Layers} label="Next hand" on={on} />;
}

export function ScheduleDetails({ b, close }: { b: Board; close: () => void }) {
  const { t } = useDesign(),
    { l } = useClock(b),
    tour = b.state.rules.tournament;
  if (!l || !tour) return null;
  return (
    <Overlay>
      <View style={row}>
        <Clock color={t.gold} size={22} />
        <Tag>Blind schedule</Tag>
        <View style={grow} />
        <T bold color={t.gold}>
          {l.break ? 'Break' : 'Level ' + l.level} · {l.left ? clockText(l.left) : 'Final'}
        </T>
      </View>
      <ScrollView contentContainerStyle={{ gap: 6 }}>
        <T size="small">
          This hand · {b.state.small} / {b.state.big} · Ante {b.state.ante ?? 0}. New blinds apply
          on the next deal.
        </T>
        {tour.levels.map((v, i) => {
          const current = l.level === i + 1;
          return (
            <View key={i} style={{ gap: 4 }}>
              <View
                style={[
                  row,
                  {
                    padding: 9,
                    backgroundColor: current && !l.break ? t.button : t.bg,
                    borderRadius: t.radius,
                  },
                ]}
              >
                <T bold color={current ? t.gold : t.muted} style={{ minWidth: 40 }}>
                  L{i + 1}
                </T>
                <T bold style={grow}>
                  {v.small} / {v.big}
                </T>
                <T size="small" style={grow}>
                  Ante {v.ante}
                </T>
                <T size="small">{v.minutes} min</T>
              </View>
              {!!v.rest && i < tour.levels.length - 1 && (
                <T color={current && l.break ? t.gold : t.muted} size="small">
                  Break · {v.rest} min
                </T>
              )}
            </View>
          );
        })}
        {!!tour.late && (
          <T size="small">
            {l.level > tour.late
              ? 'Registration closed'
              : 'Registration through level ' + tour.late}
          </T>
        )}
      </ScrollView>
      <Button label="Done" on={close} small />
    </Overlay>
  );
}

export function Timer({ b, open }: { b: Board; open?: () => void }) {
  const { t } = useDesign(),
    { l, dt } = useClock(b);
  const s = b.state,
    c = b.clock!;
  const pending = l && l.level !== s.level && !l.break;
  const upcoming = pending ? l.current : l?.next;
  const left = (s.rules.turnSeconds ?? 0) * 1000 - c.turn - dt,
    bank = c.banks[s.actor] ?? 0;
  if (!l && (!s.rules.turnSeconds || s.actor < 0)) return null;
  return (
    <View style={[row, { justifyContent: 'center', height: 21 }]}>
      {l && (
        <Pressable
          disabled={!open}
          onPress={open}
          accessibilityRole={open ? 'button' : undefined}
          accessibilityLabel={open ? 'Blind schedule' : undefined}
          hitSlop={6}
          style={[row, { gap: 5, flexShrink: 1 }]}
        >
          {open && <Clock size={14} color={t.gold} />}
          <T one bold size="small" style={{ flexShrink: 1 }} color={l.break ? t.danger : t.gold}>
            {l.break ? 'Break' : 'L' + l.level} {l.left ? clockText(l.left) : 'Final'} · Ante{' '}
            {s.ante ?? 0}　
            {upcoming
              ? (pending ? 'Next deal ' : 'Next ') + upcoming.small + ' / ' + upcoming.big
              : ''}
            　{s.players.filter((p) => p.stack || (!s.result && !p.out)).length}/{s.players.length}{' '}
            live
          </T>
        </Pressable>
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
  const { l } = useClock(b);
  const canJoin = t && s.players.length < capacity(s.rules) && l && l.level <= t.late;
  return (
    <Overlay>
      <Tag>Between hands · {s.players.filter((q) => q.stack && !q.away).length} playing</Tag>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
        {s.players.map((q, id) => (
          <View key={id} style={wrap}>
            <T one style={grow}>
              {q.name} · {q.stack}
              {info && !info.connected[id] ? ' · Offline' : ''}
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
