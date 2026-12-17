import { GameComplete } from './game-complete';
import { Timer, Changes, NextDeal, ScheduleDetails } from './competition';
import { holeCount } from '@/engine/cards';
import { isDraw, stageName } from '@/engine/schedule';
import { people, disk } from '@/storage/preferences';
import { tableReport } from '@/storage/statistics';
import { CardTable, Winners } from './cards';
import { ProfilePicker } from './profile-picker';
import { Invite } from './invite';

import { useCallback, useEffect, useState, useRef } from 'react';
import { View, ScrollView, Pressable, BackHandler, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Menu, Undo2, Redo2, Check, Coins, ChartColumn, PlusCircle } from '@/components/icons';
import { selectionAsync, notificationAsync, NotificationFeedbackType } from 'expo-haptics';
import { useAudioPlayer } from 'expo-audio';
import { seatAngle } from '@/components/table-layout';
import { TableMenu } from '@/screens/table-menu';
import type { Moment } from '@/screens/table-moment';
import { Surface, T, Overlay, Button, Tag } from '@/components/ui';
import { useDesign, row, grow } from '@/theme';
import { type Action } from '@/engine/model';
import type { Board } from '@/storage/play';
import type { Snapshot, CardCommand } from '@/room/host';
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
  offer?: (seat: number) => void;
  profile?: string;
  sending?: boolean;
  display?: string;
  cards?: (cmd: CardCommand, revision: number) => void;
};
export function Session({
  board: r,
  submit,
  home,
  room,
  code,
  solo,
  sending,
  display,
  cards,
  profile,
  offer,
}: SessionProps) {
  const { t, p, move } = useDesign();
  const s = r.state;
  const [auto, choose] = useState<number>(),
    [boardHand, openBoard] = useState<number>(),
    [dialog, modal] = useState<'winners' | 'invite' | 'adjust' | 'schedule' | 'results'>();
  const guest = !!room && room.me !== room.host;
  const multiplayer = !!room;
  const { width } = useWindowDimensions();
  // Never attach early hole cards to the table, action history, or room messages.
  // Scope them to this seat and hand even if a navigation screen is reused.
  const player = room && s.players[room.me];
  const handKey =
    player && !player.fold && !player.out && !player.away && !s.result
      ? JSON.stringify([r.id, room?.me, s.hand])
      : undefined;
  const [privateHand, remember] = useState<{ key: string; cards: string[] }>();
  const [openHand, viewHand] = useState<string>();
  const localCards = privateHand?.key === handKey ? privateHand?.cards : undefined;
  const editingHand = !!handKey && handKey === openHand;
  useEffect(() => {
    if (privateHand && privateHand.key !== handKey) remember(undefined);
    if (openHand && !editingHand) viewHand(undefined);
  }, [privateHand, handKey, openHand, editingHand]);
  useEffect(() => {
    if (!guest) disk.rememberTable(r.id, multiplayer);
  }, [guest, r.id, multiplayer]);
  const mine = !room || room.me === s.actor;
  const before = useRef(r);
  const localAction = useRef<Action | undefined>(undefined);
  const [dialogRevision, setDialogRevision] = useState(r.edited);
  const ready = dialogRevision === r.edited;
  const [panel, show] = useState<'menu' | 'key' | number | null>(null);
  const [pending, ask] = useState<Action>();
  const [error, fail] = useState('');
  const [flight, fly] = useState<Flight>();
  const [linked, refreshLinks] = useState(0);
  const [moment, announce] = useState<Moment>();
  useEffect(() => {
    try {
      const source = r.lineage ?? r.id;
      if (room && room.personal && profile) people.bind(source, room.me, profile);
      const ids = room ? [room.me] : s.players.map((_, i) => i);
      const bound = ids.filter((i) => people.linked(source, i, s.players[i].name));
      if (!bound.length) return;
      const report = room ? undefined : tableReport(disk.load(r.id));
      for (const i of bound) {
        const player = room?.personal ?? report?.players[i];
        if (player)
          people.remember(source, i, {
            source: source + '-' + i,
            table: r.name,
            player,
            at: r.edited,
            tournament: !!s.rules.tournament || s.rules.mode !== 'Off',
          });
      }
    } catch (e) {
      const timer = setTimeout(() => fail('Profile results could not be saved. ' + String(e)), 0);
      return () => clearTimeout(timer);
    }
  }, [
    room,
    linked,
    profile,
    r.lineage,
    r.edited,
    r.name,
    r.id,
    s.players,
    s.rules.mode,
    s.rules.tournament,
  ]);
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
        else if (dialog) modal(undefined);
        else if (pending) ask(undefined);
        else if (panel === null && editingHand) viewHand(undefined);
        else if (panel === null) show('menu');
        else show(null);
        return true;
      });
      return () => back.remove();
    }, [error, pending, panel, dialog, editingHand]),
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
    modal(undefined);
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
  const moveSeat =
    guest || s.result
      ? undefined
      : (id: number, slot: number, side?: number) => perform({ type: 'Seat', id, slot, side });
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
  const liveBoard = room && !guest && !s.result && !isDraw(s) && s.stage > 0 && s.stage < 4;
  const editingBoard = boardHand === s.hand && !!room && !guest && !s.result && s.stage > 0;
  useEffect(() => {
    if (boardHand !== undefined && !editingBoard) openBoard(undefined);
  }, [boardHand, editingBoard]);
  const showHand = !!handKey && !room?.entry && !editingBoard && (!review || auto !== r.edited);
  const openMyCards = () => viewHand(handKey);
  const source = r.lineage ?? r.id;
  const details = typeof panel === 'number' && panel >= 0 && !room ? panel : undefined;
  const used =
    details === undefined
      ? []
      : s.players.map((m, i) => people.linked(source, i, m.name) ?? undefined);
  const identity =
    details === undefined ? undefined : people.all().find((q) => q.id === used[details]);
  const champion = !!s.result && s.players.filter((q) => q.stack).length === 1;
  const who = s.players[s.actor];
  const suggestCards =
    showHand &&
    !mine &&
    !sending &&
    who &&
    room?.connected[s.actor] &&
    (localCards?.length ?? 0) < holeCount(s.rules.variant);
  const angle = !room && p.facePlayer && who ? seatAngle(s.seats, s.actor, s.sides) : undefined;
  if (champion && dialog === 'results')
    return <GameComplete board={r} room={room} home={home} back={() => modal(undefined)} />;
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
            #{s.hand} · {s.result ? (champion ? 'Champion' : 'Hand complete') : stageName(s)}
            {room ? ' · ' + room.players[room.me].name + (myTurn ? ' · Your turn' : '') : ''}
          </T>
          <T one size="micro">
            {room
              ? (guest ? 'Guest' : 'Host') + ' · ' + (dialog === 'invite' ? '••••' : code)
              : r.name}{' '}
            · {missing ? missing + ' offline' : 'Menu'}
          </T>
        </Pressable>
        {(!showHand || width >= 760) && (
          <T one size="small" style={{ flexShrink: 1 }}>
            Lv {s.level}　 SB {s.small}　 BB {s.big}
          </T>
        )}
        {showHand && !editingHand && (
          <Button
            small
            primary
            icon={localCards?.length ? Check : undefined}
            label="My cards"
            on={openMyCards}
          />
        )}
        {display && <Button small label="Invite" on={() => modal('invite')} />}
        {liveBoard && !editingHand && !editingBoard && (
          <Button small label="Board" on={() => openBoard(s.hand)} />
        )}
        {room && review && !editingHand && !room.entry && !editingBoard && auto !== r.edited && (
          <Button small primary label="Enter cards" on={() => choose(r.edited)} />
        )}
        {s.show && <Button small label="Winning five" on={() => modal('winners')} />}
        {!guest && history}
      </View>
      {!!r.clock && <Timer b={r} open={() => modal('schedule')} />}
      {room &&
      cards &&
      !s.result &&
      (editingHand || editingBoard || (s.stage === 4 && (room.entry || auto === r.edited))) ? (
        <CardTable
          key={
            editingHand
              ? handKey
              : editingBoard && !room.entry
                ? 'street-' + s.hand
                : r.edited + '-' + room.entry?.generation
          }
          room={room}
          localCards={localCards}
          savePrivate={
            editingHand && handKey
              ? (cards) => {
                  remember(cards.length ? { key: handKey, cards } : undefined);
                  viewHand(undefined);
                }
              : undefined
          }
          send={(cmd) => {
            cards(cmd, r.edited);
            if (cmd.kind === 'street' || cmd.kind === 'board') openBoard(undefined);
          }}
          cancel={() => {
            viewHand(undefined);
            choose(undefined);
            openBoard(undefined);
          }}
        />
      ) : review ? (
        <Showdown s={s} act={perform} />
      ) : (
        <>
          <TableBoard
            known={room?.community}
            angle={angle ?? 0}
            s={s}
            flight={flight}
            moment={s.result ? { kind: 'win' } : moment}
            momentKey={r.edited}
            inspect={() => show(-1)}
            open={show}
            drop={moveSeat}
          />
          {s.result && !guest ? (
            <View style={row}>
              <Button
                icon={ChartColumn}
                label="Player stats"
                on={() => router.push({ pathname: '/statistics', params: { id: r.id } })}
              />
              <Button small label="Seats" on={() => modal('adjust')} />
              <Button
                small
                label="Awards"
                on={() => router.push({ pathname: '/awards', params: { id: r.id } })}
              />
              <NextDeal
                b={r}
                champion={champion}
                offline={!!missing}
                adjust={() => modal('adjust')}
                on={() => (champion ? modal('results') : perform({ type: 'Next' }))}
              />
            </View>
          ) : room && (s.result || sending || (who ? !mine : guest)) ? (
            <View style={[row, { minHeight: 46, justifyContent: 'center' }]}>
              <T
                one
                bold
                style={{ flexShrink: 1 }}
                color={who && !room.connected[s.actor] ? t.danger : t.gold}
              >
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
              {champion && guest && (
                <Button primary small label="View results" on={() => modal('results')} />
              )}
              {suggestCards && (
                <>
                  <View style={{ width: 1, height: 16, backgroundColor: t.edge }} />
                  <Button
                    small
                    plain
                    icon={PlusCircle}
                    label={localCards?.length ? 'Finish adding cards' : 'Add my cards'}
                    on={openMyCards}
                  />
                </>
              )}
            </View>
          ) : (
            <Bar s={s} angle={angle} act={perform} keypad={() => show('key')} />
          )}
        </>
      )}
      {dialog === 'schedule' && <ScheduleDetails b={r} close={() => modal(undefined)} />}
      {dialog === 'adjust' && s.result && !guest && (
        <Changes
          offer={offer}
          info={room}
          b={r}
          close={() => modal(undefined)}
          perform={(a) => {
            modal(undefined);
            perform(a);
          }}
        />
      )}
      {dialog === 'invite' && display && code && (
        <Invite code={code} display={display} close={() => modal(undefined)} />
      )}
      {dialog === 'winners' && s.show && (
        <Overlay>
          <ScrollView contentContainerStyle={{ gap: 10 }}>
            <Winners show={s.show} names={s.players.map((p) => p.name)} />
          </ScrollView>
          <Button label="Done" on={() => modal(undefined)} />
        </Overlay>
      )}
      {ready && panel === 'key' && mine && who && (
        <Keypad s={s} angle={angle} close={close} act={perform} />
      )}
      {typeof panel === 'number' && (
        <Details
          s={s}
          id={panel}
          profile={
            details !== undefined &&
            s.players[details] &&
            (identity ? (
              <T color={t.gold} bold>
                {identity.avatar} Linked profile · {identity.name}
              </T>
            ) : (
              <View style={row}>
                <ProfilePicker
                  local={{ player: s.players[details], used }}
                  pick={(q) => {
                    try {
                      people.bind(source, details, q.id, s.players[details].name);
                      refreshLinks((n) => n + 1);
                    } catch (e) {
                      fail(String(e));
                    }
                  }}
                />
              </View>
            ))
          }
          moveSeat={moveSeat}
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
