import { useCallback, useEffect, useState } from 'react';
import { View, ScrollView, Pressable, BackHandler } from 'react-native';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Menu, Undo2, Redo2, Check, ListChecks, Coins } from '@/components/icons';
import { selectionAsync } from 'expo-haptics';
import { useAudioPlayer } from 'expo-audio';
import { seatAngle } from '@/components/table-layout';
import { TableMenu } from '@/screens/table-menu';
import type { Moment } from '@/screens/table-moment';
import { Surface, T, Overlay, Button, Page, Tag } from '@/components/ui';
import { useDesign, row, grow } from '@/theme';
import { type Action, streets } from '@/engine/model';
import { engine } from '@/engine/game';
import { allocation } from '@/engine/pots';
import { replay, advance, type Game } from '@/storage/history';
import { disk } from '@/storage/preferences';
import { TableBoard, type Flight } from '@/screens/table-board';
import { Keypad, Bar, Details } from '@/screens/actions';
import { Showdown } from '@/screens/showdown';
import { potName } from '@/storage/journal';

function home() {
  router.dismissTo('/');
}
function load(id: string) {
  try {
    return replay(engine, disk.load(id));
  } catch (e) {
    return String(e);
  }
}
export default function Table() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [initial] = useState(() => load(id));
  if (typeof initial === 'string')
    return (
      <Page title="Cannot open table" back={home}>
        <T>{initial}</T>
      </Page>
    );
  return <Session initial={initial} />;
}
function Session({ initial }: { initial: Game }) {
  const { t, p, move } = useDesign();
  const [g, set] = useState(initial);
  const { state: s, record: r } = g;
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
    const duration =
      moment.kind === 'win'
        ? Math.max(2600, p.duration + 1200)
        : moment.kind === 'deal'
          ? Math.min(1150, p.duration)
          : p.duration;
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
        r.cursor < r.events.length)
    ) {
      ask(item);
      return;
    }
    try {
      const next = typeof item === 'number' ? replay(engine, r, item) : advance(engine, g, item);
      if (disk.load(r.id).edited !== r.edited)
        throw new Error('Save changed. Reopen this table from Saved Games.');
      next.record.edited = Math.max(Date.now(), r.edited + 1);
      disk.save(next.record);
      set(next);
      ask(undefined);
      show(null);
      fly(undefined);
      announce(undefined);
      const ns = next.state;
      if (typeof item === 'number') return;
      if (p.haptics) selectionAsync().catch(() => {});
      const win = ns.result && !s.result;
      const wager = ['Bet', 'Raise', 'Call', 'All-in'].includes(item.type);
      if (win || wager) {
        if (move)
          fly({
            key: next.record.edited,
            out: !!win,
            ids: win ? ns.result!.won.flatMap((v, i) => (v ? [i] : [])) : [s.actor],
          });
        if (p.sound)
          sound
            .seekTo(0)
            .then(() => sound.play())
            .catch(() => {});
      }
      if (win) announce({ kind: 'win' });
      else if (wager && (item.type === 'All-in' || ns.players[s.actor].stack === 0)) {
        announce({
          kind: 'all-in',
          name: s.players[s.actor].name,
          chips: ns.players[s.actor].total,
        });
      } else if (ns.level > s.level) announce({ kind: 'blinds' });
      else if (item.type === 'Next') announce({ kind: 'deal' });
    } catch (e) {
      fail(String(e));
    }
  }
  const undo = () => perform(r.cursor - 1),
    redo = () => perform(r.cursor + 1);
  const close = () => show(null);
  const history = (
    <>
      <Button only small icon={Undo2} label="Undo" disabled={!r.cursor} on={undo} />
      <Button
        only
        small
        icon={Redo2}
        label="Redo"
        disabled={r.cursor === r.events.length}
        on={redo}
      />
    </>
  );
  const celebrating = moment?.kind === 'win';
  const review = (s.result || s.stage === 4) && !celebrating;
  const who = s.players[s.actor];
  const angle = p.facePlayer && who ? seatAngle(s.seats, s.actor) : undefined;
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
            #{s.hand} · {s.result ? 'Results' : streets[s.stage]}
          </T>
          <T one size="micro">
            {r.name} · Menu
          </T>
        </Pressable>
        <T one size="small" style={{ flexShrink: 1 }}>
          Lv {s.level}　 SB {s.small}　 BB {s.big}
        </T>
        {history}
      </View>
      {review ? (
        <Showdown s={s} act={perform} home={home} />
      ) : (
        <>
          <TableBoard
            angle={angle ?? 0}
            s={s}
            flight={flight}
            moment={moment}
            momentKey={r.edited}
            inspect={() => show(-1)}
            open={show}
            drop={(id, slot) => {
              if (!s.result) perform({ type: 'Seat', id, slot });
            }}
          />
          {celebrating ? (
            <Button
              icon={ListChecks}
              label="View summary"
              on={() => {
                announce(undefined);
                fly(undefined);
              }}
            />
          ) : (
            !s.result && <Bar s={s} angle={angle} act={perform} keypad={() => show('key')} />
          )}
        </>
      )}
      {panel === 'key' && <Keypad s={s} angle={angle} close={close} act={perform} />}
      {typeof panel === 'number' && (
        <Details
          s={s}
          id={panel}
          close={close}
          stats={() => {
            close();
            router.push({ pathname: '/statistics', params: { id: r.id, player: String(panel) } });
          }}
        />
      )}
      {panel === 'menu' && (
        <TableMenu
          id={r.id}
          home={home}
          close={close}
          undo={r.cursor ? undo : undefined}
          redo={r.cursor < r.events.length ? redo : undefined}
        />
      )}
      {pending && (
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
            {r.cursor < r.events.length && (
              <T color={t.danger}>This replaces {r.events.length - r.cursor} undone actions.</T>
            )}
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
