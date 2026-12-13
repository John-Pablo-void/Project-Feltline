import { useCallback, useEffect, useState, useRef } from 'react';
import { View, ScrollView, Pressable, BackHandler } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Menu, Undo2, Redo2, Check, Layers, Trophy, Coins, ChartColumn } from '@/components/icons';
import { selectionAsync, notificationAsync, NotificationFeedbackType } from 'expo-haptics';
import { useAudioPlayer } from 'expo-audio';
import { seatAngle } from '@/components/table-layout';
import { TableMenu } from '@/screens/table-menu';
import type { Moment } from '@/screens/table-moment';
import { Surface, T, Overlay, Button, Tag } from '@/components/ui';
import { useDesign, row, grow } from '@/theme';
import { type Action, streets } from '@/engine/model';
import type { Board } from '@/storage/play';
import type { Snapshot } from '@/room/host';
import { allocation } from '@/engine/pots';
import { TableBoard, type Flight } from '@/screens/table-board';
import { Keypad, Bar, Details } from '@/screens/actions';
import { Showdown } from '@/screens/showdown';
import { potName } from '@/storage/journal';

type SessionProps = {
  board: Board;
  submit: (item: Action | number, revision: number) => void;
  home: () => void;
  room?: Snapshot;
  code?: string;
  solo?: () => void;
  sending?: boolean;
};
export function Session({ board: r, submit, home, room, code, solo, sending }: SessionProps) {
  const { t, p, move } = useDesign();
  const s = r.state;
  const guest = !!room && room.me !== room.host;
  const mine = !room || room.me === s.actor;
  const before = useRef(r);
  const localAction = useRef<Action | undefined>(undefined);
  const [dialogRevision, setDialogRevision] = useState(r.edited);
  const ready = dialogRevision === r.edited;
  const [panel, show] = useState<'menu' | 'key' | number | null>(null);
  const [pending, ask] = useState<Action>();
  const [error, fail] = useState('');
  const [flight, fly] = useState<Flight>();
  const [moment, announce] = useState<Moment>();
  const sound = useAudioPlayer(require('../../assets/chip.wav'));
  useEffect(() => {
    if (!flight) return;
    const timer = setTimeout(() => fly(undefined), (flight.out ? 760 : 420) * p.intensity);
    return () => clearTimeout(timer);
  }, [flight, p.intensity]);
  useEffect(() => {
    if (!moment || panel !== null || pending) return;
    const duration = moment.kind === 'deal' ? Math.min(1150, p.duration) : p.duration;
    const timer = setTimeout(() => announce(undefined), duration);
    return () => clearTimeout(timer);
  }, [moment, p.duration, panel, pending]);
  useFocusEffect(
    useCallback(() => {
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        if (error) fail('');
        else if (pending) ask(undefined);
        else if (panel === null) show('menu');
        else show(null);
        return true;
      });
      return () => back.remove();
    }, [error, pending, panel]),
  );
  function perform(item: Action | number, confirmed = false) {
    if (
      typeof item !== 'number' &&
      !confirmed &&
      (item.type === 'Award' ||
        (p.confirm && ['Check', 'Fold', 'All-in', 'Raise', 'Bet', 'Call'].includes(item.type)) ||
        r.undone > 0)
    ) {
      ask(item);
      return;
    }
    try {
      if (!ready) return;
      if (!room) localAction.current = typeof item === 'number' ? undefined : item;
      submit(item, r.edited);
      ask(undefined);
      show(null);
    } catch (e) {
      fail(String(e));
    }
  }
  const myTurn = !!room && s.actor === room.me && !s.result;
  useEffect(() => {
    if (myTurn && p.haptics) {
      notificationAsync(NotificationFeedbackType.Success).catch(() => {});
    }
  }, [p.haptics, myTurn, s.hand, s.stage]);
  useEffect(() => {
    const prev = before.current;
    if (prev.edited === r.edited) return;
    before.current = r;
    setDialogRevision(r.edited);
    ask(undefined);
    show((old) => (old === 'key' ? null : old));
    fly(undefined);
    announce(undefined);
    const item = room ? r.last : localAction.current;
    if (!item) return;
    const old = prev.state;
    const ns = r.state;
    if (p.haptics && (!room || old.actor === room.me)) selectionAsync().catch(() => {});
    const win = ns.result && !old.result;
    const wager = ['Bet', 'Raise', 'Call', 'All-in'].includes(item.type) && old.actor >= 0;
    if (win || wager) {
      if (move)
        fly({
          key: r.edited,
          out: !!win,
          ids: win ? ns.result!.won.flatMap((v, i) => (v ? [i] : [])) : [old.actor],
        });
      if (p.sound)
        sound
          .seekTo(0)
          .then(() => sound.play())
          .catch(() => {});
    }
    if (!win && wager && (item.type === 'All-in' || ns.players[old.actor].stack === 0))
      announce({
        kind: 'all-in',
        name: old.players[old.actor].name,
        chips: ns.players[old.actor].total,
      });
    else if (ns.level > old.level) announce({ kind: 'blinds' });
    else if (item.type === 'Next') announce({ kind: 'deal' });
  }, [r, room, p.haptics, p.sound, sound, move]);
  const undo = () => perform(r.cursor - 1),
    redo = () => perform(r.cursor + 1);
  const close = () => show(null);
  const history = (
    <>
      <Button only small icon={Undo2} label="Undo" disabled={!r.cursor} on={undo} />
      <Button only small icon={Redo2} label="Redo" disabled={!r.undone} on={redo} />
    </>
  );
  const missing =
    room?.players.filter((_, i) => room.required[i] && !room.connected[i]).length ?? 0;
  const review = !guest && !s.result && s.stage === 4;
  const champion = !!s.result && s.players.filter((q) => q.stack).length === 1;
  const who = s.players[s.actor];
  const angle = !room && p.facePlayer && who ? seatAngle(s.seats, s.actor) : undefined;
  return (
    <Surface style={{ padding: 8, gap: 5 }}>
      <View style={row}>
        {p.menu && <Button label="Menu" only small icon={Menu} on={() => show('menu')} />}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Table menu"
          onPress={() => show('menu')}
          style={grow}
        >
          <T one bold color={t.gold}>
            #{s.hand} · {s.result ? (champion ? 'Champion' : 'Hand complete') : streets[s.stage]}
            {room ? ' · ' + room.players[room.me].name + (myTurn ? ' · Your turn' : '') : ''}
          </T>
          <T one size="micro">
            {room ? (guest ? 'Guest' : 'Host') + ' · ' + code : r.name} ·{' '}
            {missing ? missing + ' offline' : 'Menu'}
          </T>
        </Pressable>
        <T one size="small" style={{ flexShrink: 1 }}>
          Lv {s.level}　 SB {s.small}　 BB {s.big}
        </T>
        {!guest && history}
      </View>
      {review ? (
        <Showdown s={s} act={perform} />
      ) : (
        <>
          <TableBoard
            angle={angle ?? 0}
            s={s}
            flight={flight}
            moment={s.result ? { kind: 'win' } : moment}
            momentKey={r.edited}
            inspect={() => show(-1)}
            open={show}
            drop={guest || s.result ? undefined : (id, slot) => perform({ type: 'Seat', id, slot })}
          />
          {s.result && !guest ? (
            <View style={row}>
              <Button
                icon={ChartColumn}
                label="Player stats"
                on={() => router.push({ pathname: '/statistics', params: { id: r.id } })}
              />
              <Button
                primary
                style={grow}
                icon={champion ? Trophy : Layers}
                label={champion ? 'Finish game' : 'Next hand'}
                on={() => (champion ? home() : perform({ type: 'Next' }))}
              />
            </View>
          ) : room && (s.result || sending || (who ? !mine : guest)) ? (
            <View style={{ minHeight: 46, justifyContent: 'center', alignItems: 'center' }}>
              <T one bold color={who && !room.connected[s.actor] ? t.danger : t.gold}>
                {sending
                  ? 'Sending move…'
                  : s.result
                    ? champion
                      ? 'Game complete'
                      : 'Waiting for the host to deal'
                    : who
                      ? room.connected[s.actor]
                        ? who.name + ' to act'
                        : who.name + ' disconnected · Rejoin with the room code'
                      : s.stage === 4
                        ? 'Host is choosing winners'
                        : 'Waiting for the host to reveal'}
              </T>
            </View>
          ) : (
            <Bar s={s} angle={angle} act={perform} keypad={() => show('key')} />
          )}
        </>
      )}
      {ready && panel === 'key' && mine && who && (
        <Keypad s={s} angle={angle} close={close} act={perform} />
      )}
      {typeof panel === 'number' && (
        <Details
          s={s}
          id={panel}
          close={close}
          stats={
            guest
              ? undefined
              : () => {
                  close();
                  router.push({
                    pathname: '/statistics',
                    params: { id: r.id, player: String(panel) },
                  });
                }
          }
        />
      )}
      {panel === 'menu' && (
        <TableMenu
          guest={guest}
          solo={solo}
          id={r.id}
          home={home}
          close={close}
          undo={r.cursor ? undo : undefined}
          redo={r.undone > 0 ? redo : undefined}
        />
      )}
      {ready && pending && (
        <Overlay angle={angle}>
          <Tag>
            {pending.type === 'Award'
              ? 'Confirm distribution'
              : pending.type + ' · ' + (who?.name ?? 'Hand ' + s.hand)}
          </Tag>
          <ScrollView contentContainerStyle={{ gap: 8 }}>
            {pending.type === 'Award' && allocation(s).some((pot) => pot.length > 1) && (
              <T bold color={t.gold}>
                Confirm that split winners tie on all five cards.
              </T>
            )}
            {pending.type === 'Award' ? (
              allocation(s).map((awards, i) => (
                <T key={i}>
                  {potName(i)} ·{' '}
                  {awards.map((v) => s.players[v.id].name + ' +' + v.amount).join(', ')}
                </T>
              ))
            ) : (
              <T>
                {pending.type}
                {'to' in pending ? ' to ' + pending.to : ''}?
              </T>
            )}
            {r.undone > 0 && <T color={t.danger}>This replaces {r.undone} undone actions.</T>}
          </ScrollView>
          <View style={row}>
            <Button label="Cancel" on={() => ask(undefined)} />
            <Button
              primary
              icon={pending.type === 'Award' ? Coins : Check}
              label={pending.type === 'Award' ? 'Distribute' : 'Proceed'}
              on={() => perform(pending, true)}
            />
          </View>
        </Overlay>
      )}
      {!!error && (
        <Overlay>
          <T>{error}</T>
          <Button label="Dismiss" on={() => fail('')} />
        </Overlay>
      )}
    </Surface>
  );
}
