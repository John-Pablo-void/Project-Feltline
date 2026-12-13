import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import {
  BackHandler,
  Keyboard,
  Platform,
  ScrollView,
  View,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { Button, Input, Overlay, Page, T, Panel, Tag } from '@/components/ui';
import { Users, Wifi, LogIn, Palette } from '@/components/icons';
import { Colour, RulesForm, ruleError } from '@/components/forms';
import { Visual, accessible, useDesign, row, grow, center } from '@/theme';
import { disk, useSettings } from '@/storage/preferences';
import { Room, message, type Options } from '@/room/room';
import { network } from '@/room/network';
import { displayCode, parseCode } from '@/room/protocol';
import { Session } from '@/screens/session';
import { Lobby } from '@/screens/lobby';

function leave() {
  router.dismissTo('/');
}
function Live({ room, back, retry }: { room: Room; back: () => void; retry: () => void }) {
  const { p, t } = useDesign();
  const {
    snapshot: s,
    requests,
    status,
    code,
    closed,
    canRetry,
    error,
    sending,
  } = useSyncExternalStore(room.subscribe, room.view);
  const [switching, confirm] = useState(false);
  const request = requests[0];
  const stop = async () => {
    await room.end(false);
    leave();
  };
  const solo = async () => {
    if (!s?.board || s.me !== s.host) return;
    await room.end(true);
    router.replace({ pathname: '/table', params: { id: s.board.id } });
  };
  useKeepAwake('feltline-room', { suppressDeactivateWarnings: true });
  useFocusEffect(
    useCallback(() => {
      if (!switching && !request && s?.board && !closed) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (switching) confirm(false);
        else if (request) room.decide(request.peer, false);
        else back();
        return true;
      });
      return () => sub.remove();
    }, [room, request, switching, s?.board, closed, back]),
  );
  if (!s || closed)
    return (
      <Page title={closed ? 'Room disconnected' : 'Multi-phone'} back={back}>
        <Panel>
          <Tag>{closed ? 'Connection ended' : 'Local Wi-Fi'}</Tag>
          <T>{status}</T>
          <View style={row}>
            <Button style={grow} label={closed ? 'Go back' : 'Cancel'} on={back} />
            {canRetry && s && s.me !== s.host && (
              <Button style={grow} primary label="Try same code" on={retry} />
            )}
          </View>
        </Panel>
      </Page>
    );
  return (
    <Visual.Provider value={{ ...p, facePlayer: false }}>
      <View style={grow}>
        {s.board ? (
          <Session
            board={s.board}
            room={s}
            code={displayCode(code)}
            submit={room.act}
            sending={sending}
            home={stop}
            solo={s.me === s.host ? () => confirm(true) : undefined}
          />
        ) : (
          <Lobby info={s} room={room} code={displayCode(code)} leave={back} />
        )}
        {request && (
          <Overlay>
            <Tag>Return to seat {s.seats.indexOf(request.seat) + 1}</Tag>
            <T bold>{request.name} wants to reconnect.</T>
            <T size="small">
              Check that this is the right player before giving them control of the saved seat.
            </T>
            <View style={row}>
              <Button style={grow} label="Decline" on={() => room.decide(request.peer, false)} />
              <Button
                style={grow}
                label="Approve"
                primary
                on={() => room.decide(request.peer, true)}
              />
            </View>
          </Overlay>
        )}
        {switching && (
          <Overlay>
            <Tag>Continue on one phone?</Tag>
            <T>
              This closes the room for everyone. The game continues here with the same stacks and
              turn.
            </T>
            <View style={row}>
              <Button style={grow} label="Cancel" on={() => confirm(false)} />
              <Button style={grow} label="Continue here" primary on={solo} />
            </View>
          </Overlay>
        )}
        {!!error && (
          <Overlay>
            <T color={t.danger}>{error}</T>
            <Button label="Dismiss" on={room.dismiss} />
          </Overlay>
        )}
      </View>
    </Visual.Provider>
  );
}

function prepare(options: Options) {
  return { room: new Room(network(), disk), options };
}

function reopen(id?: string) {
  if (!id) return;
  try {
    return prepare({ saved: disk.load(id) });
  } catch (e) {
    return message(e);
  }
}

export default function Rooms() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { prefs } = useSettings();
  const { t } = useDesign();
  const { width } = useWindowDimensions();
  const [mode, choose] = useState<'host' | 'join'>();
  const [connection, show] = useState(() => reopen(id));
  const room = typeof connection === 'object' ? connection.room : undefined;
  const [name, rename] = useState('');
  const [table, label] = useState('Home game');
  const [code, enter] = useState('');
  const palette = prefs.accessible ? accessible : prefs.colors;
  const [color, tint] = useState(palette[0]);
  const [picker, pick] = useState(false);
  const [rules, setRules] = useState(prefs.ruleset);
  const [error, fail] = useState(typeof connection === 'string' ? connection : '');
  const host = mode === 'host';
  const compact = width < 700;
  const connect = useCallback((options: Options) => {
    Keyboard.dismiss();
    fail('');
    try {
      show(prepare(options));
    } catch (e) {
      fail(message(e));
    }
  }, []);
  useEffect(() => {
    if (typeof connection !== 'object') return;
    const { room, options } = connection;
    // Open only once the route has mounted. Cancel if the screen is immediately left.
    let active = false;
    const timer = setTimeout(() => {
      active = true;
      void room.start(options);
    }, 0);
    return () => {
      clearTimeout(timer);
      if (active) room.stop();
    };
  }, [connection]);
  const back = useCallback(() => {
    if (picker) pick(false);
    else if (room) {
      room.stop();
      show(undefined);
      if (id) router.back();
    } else if (mode) {
      choose(undefined);
      fail('');
    } else router.back();
  }, [room, id, picker, mode]);
  useFocusEffect(
    useCallback(() => {
      if (room) return;
      const listener = BackHandler.addEventListener('hardwareBackPress', () => {
        back();
        return true;
      });
      return () => listener.remove();
    }, [back, room]),
  );
  if (typeof connection === 'object')
    return <Live room={connection.room} back={back} retry={() => connect(connection.options)} />;
  if (!mode)
    return (
      <Page title="Multi-phone" back={back}>
        <Panel style={{ gap: 14 }}>
          <View style={row}>
            <Wifi size={24} color={t.gold} />
            <Tag>
              {Platform.OS === 'web'
                ? 'Browser preview · same browser tabs'
                : 'Local Wi-Fi · no internet needed'}
            </Tag>
          </View>
          <T size="small">
            {Platform.OS === 'web'
              ? 'Open a second tab in this browser to try a room. Install the app on each phone for Wi-Fi play.'
              : 'Connect every phone to the same trusted Wi-Fi or hotspot. Keep the host app open while you play.'}
          </T>
          <View style={row}>
            <Button
              label="Host room"
              style={grow}
              primary
              icon={Users}
              on={() => {
                tint(palette[0]);
                choose('host');
              }}
            />
            <Button
              label="Join room"
              style={grow}
              icon={LogIn}
              on={() => {
                tint(palette[1]);
                choose('join');
              }}
            />
          </View>
          <T size="small" color={t.muted}>
            The host plays too and keeps the save. Reopen a room or switch to one phone in Saved
            Games.
          </T>
        </Panel>
        {!!error && <T color={t.danger}>{error}</T>}
      </Page>
    );
  const start = () => {
    const player = { name: name.trim(), color };
    if (host) connect({ name: table, rules, player });
    else
      try {
        parseCode(code);
        connect({ join: code, player });
      } catch (e) {
        fail(message(e));
      }
  };
  return (
    <Page
      title={host ? 'Host room' : 'Join room'}
      scroll={false}
      back={back}
      tools={
        <Button
          label={host ? 'Open room' : 'Connect'}
          disabled={!name.trim() || (host ? !!ruleError(rules) || !table.trim() : !code.trim())}
          icon={host ? Wifi : LogIn}
          primary
          on={start}
        />
      }
    >
      {!!error && <T color={t.danger}>{error}</T>}
      <View style={{ ...row, ...grow, alignItems: 'stretch' }}>
        <ScrollView
          style={{ flex: host ? 0.65 : 1 }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 10 }}
        >
          <Panel style={{ padding: compact ? 9 : 14 }}>
            <Tag>{host ? 'Host · your seat' : 'Your seat'}</Tag>
            <Input label="Your name" value={name} set={rename} placeholder="Player name" />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Your colour"
              style={[row, { backgroundColor: t.bg, padding: 8, borderRadius: t.radius }]}
              onPress={() => {
                Keyboard.dismiss();
                pick(true);
              }}
            >
              <View
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: color,
                  ...center,
                }}
              >
                <Palette color="#141822" size={18} />
              </View>
              <T size="small" bold>
                Choose colour
              </T>
            </Pressable>
            {host && <Input label="Table name" max={32} value={table} set={label} />}
          </Panel>
        </ScrollView>
        <ScrollView
          style={grow}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 10, paddingBottom: 16 }}
        >
          {host ? (
            <RulesForm r={rules} set={setRules} n={10} suggest />
          ) : (
            <Panel>
              <Tag>Local room</Tag>
              <Input
                label="Room code"
                placeholder="XXXX XXXX XXXX"
                value={code}
                set={(v) => {
                  enter(v.toUpperCase());
                  fail('');
                }}
              />
              <T size="small" color={t.muted}>
                Use the code on the host’s screen. To return to a game, use your original name. Your
                colour and stack are restored.
              </T>
            </Panel>
          )}
        </ScrollView>
      </View>
      {picker && <Colour current={color} set={tint} close={() => pick(false)} />}
    </Page>
  );
}
