import { useCallback, useEffect, useState } from 'react';
import { View, ScrollView, Pressable, BackHandler } from 'react-native';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Menu, Undo2, Redo2 } from '@/components/icons';
import { selectionAsync } from 'expo-haptics';
import { useAudioPlayer } from 'expo-audio';
import Animated from 'react-native-reanimated';
import { Surface, T, Overlay, Button, Page, Tag } from '@/components/ui';
import { useDesign, row, grow, wrap, center } from '@/theme';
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
  const { t, p, move, arcade } = useDesign();
  const [g, set] = useState(initial);
  const { state: s, record: r } = g;
  const [panel, show] = useState<'menu' | 'key' | 'handoff' | number | null>(
    s.actor >= 0 && p.handoff ? 'handoff' : null,
  );
  const [pending, ask] = useState<Action>();
  const [error, fail] = useState('');
  const [flight, fly] = useState<Flight>();
  const [notice, announce] = useState('');
  const sound = useAudioPlayer(require('../../assets/chip.wav'));
  useEffect(() => {
    if (!flight) return;
    const timer = setTimeout(() => fly(undefined), 300 * p.intensity);
    return () => clearTimeout(timer);
  }, [flight, p.intensity]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => announce(''), p.duration);
    return () => clearTimeout(timer);
  }, [notice, p.duration]);
  useFocusEffect(
    useCallback(() => {
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        if (error) fail('');
        else if (pending) ask(undefined);
        else if (panel === null) show('menu');
        else if (panel === 'menu') return false;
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
      announce('');
      const ns = next.state;
      if (typeof item === 'number') return;
      if (p.haptics) selectionAsync().catch(() => {});
      if (ns.actor >= 0 && item.type !== 'Seat' && (p.handoff || !p.auto)) show('handoff');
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
      if (win)
        announce(
          ns.players.some((q) => !q.stack && !q.out)
            ? 'ELIMINATED!'
            : ns.result?.uncontested
              ? 'WINNER!'
              : 'HAND COMPLETE!',
        );
      else if (ns.level > s.level) announce('NEW BLINDS!');
      else if (item.type === 'Next') announce('AGAIN!');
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
  const review = (s.result || s.stage === 4) && !flight?.out;
  const who = s.players[s.actor];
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
            s={s}
            flight={flight}
            inspect={() => show(-1)}
            open={show}
            drop={(id, slot) => perform({ type: 'Seat', id, slot })}
          />
          {!s.result && <Bar s={s} act={perform} keypad={() => show('key')} />}
        </>
      )}
      {panel === 'key' && <Keypad s={s} close={close} act={perform} />}
      {typeof panel === 'number' && <Details s={s} id={panel} close={close} />}
      {panel === 'menu' && (
        <Overlay>
          <Tag>Table menu · Autosaved</Tag>
          <ScrollView contentContainerStyle={wrap}>
            <Button label="Resume" primary on={close} />
            <Button label="Undo" disabled={!r.cursor} on={undo} />
            <Button label="Redo" disabled={r.cursor === r.events.length} on={redo} />
            <Button
              label="Settings"
              on={() => {
                close();
                router.push({ pathname: '/settings', params: { inGame: 'yes' } });
              }}
            />
            {p.rules && (
              <Button
                label="Rulebook"
                on={() => {
                  close();
                  router.push('/rulebook');
                }}
              />
            )}
            <Button
              label="History"
              on={() => {
                close();
                router.push({ pathname: '/history', params: { id: r.id } });
              }}
            />
            <Button label="Save and exit" on={home} />
            <Button label="Main menu" on={home} />
          </ScrollView>
        </Overlay>
      )}
      {panel === 'handoff' && who && (
        <Overlay>
          <Tag>{p.handoff ? 'Pass to' : 'Next turn'}</Tag>
          <T bold size="title">
            {who.name}
          </T>
          <Button label="Ready" primary on={close} />
        </Overlay>
      )}
      {pending && (
        <Overlay>
          <Tag>
            {pending.type === 'Award'
              ? 'Confirm distribution'
              : pending.type + ' · ' + (who?.name ?? 'Hand ' + s.hand)}
          </Tag>
          <ScrollView contentContainerStyle={{ gap: 8 }}>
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
              label={pending.type === 'Award' ? 'Distribute' : 'Proceed'}
              on={() => perform(pending, true)}
            />
          </View>
        </Overlay>
      )}
      {!!notice && (
        <View pointerEvents="none" style={{ position: 'absolute', inset: 0, ...center }}>
          <Animated.View
            style={{
              ...center,
              paddingHorizontal: 22,
              paddingVertical: 9,
              borderRadius: t.radius,
              backgroundColor: t.gold,
              boxShadow: t.shadow,
              animationDuration: 260 * p.intensity,
              animationName: move
                ? {
                    from: {
                      opacity: 0.2,
                      transform: [{ scale: 0.8 }, { rotate: arcade ? '-12deg' : '0deg' }],
                    },
                    to: { opacity: 1, transform: [{ scale: 1 }, { rotate: '0deg' }] },
                  }
                : undefined,
            }}
          >
            <T bold title size={arcade ? 32 : 22} color={t.dark}>
              {notice}
            </T>
            {arcade &&
              p.particles &&
              move &&
              Array.from({ length: 12 }, (_, i) => (
                <Animated.View
                  key={i}
                  style={{
                    position: 'absolute',
                    backgroundColor: i % 2 ? t.big : t.small,
                    width: 7,
                    height: 7,
                    animationDuration: 600 * p.intensity,
                    animationFillMode: 'forwards',
                    animationName: {
                      from: { opacity: 1 },
                      to: {
                        opacity: 0,
                        transform: [
                          { translateX: 200 * Math.cos((i * Math.PI) / 6) },
                          { translateY: 120 * Math.sin((i * Math.PI) / 6) },
                          { rotate: '90deg' },
                        ],
                      },
                    },
                  }}
                />
              ))}
          </Animated.View>
        </View>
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
