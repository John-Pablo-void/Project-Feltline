import { useState, useCallback } from 'react';
import {
  BackHandler,
  View,
  Pressable,
  ScrollView,
  useWindowDimensions,
  Keyboard,
} from 'react-native';
import Animated, { FadeInRight } from 'react-native-reanimated';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ArrowUp, ArrowDown, Minus, Plus, Trash2, ChevronRight, Check } from '@/components/icons';
import { Button, Page, Panel, T, Tag, Input, Overlay } from '@/components/ui';
import { Colour, RulesForm, ruleError } from '@/components/forms';
import { Seating, SideChoices } from '@/components/seating';
import { row, grow, wrap, accessible, useDesign, center } from '@/theme';
import { swap, first, validate, placeSide, clockwise, addSide, removeSide } from '@/engine/model';
import { start } from '@/engine/game';
import { ProfilePicker } from '@/screens/profile-picker';
import { people, disk, useSettings } from '@/storage/preferences';

const steps = ['Players', 'Seats', 'Blinds'];
// Build a fresh editable setup. Do not copy events, clock state or remote
// identifiers. Profile links live separately on this phone.
function previous(id?: string) {
  if (!id) return;
  try {
    const record = disk.load(id);
    const source = record.lineage ?? id;
    const profiles = people.all();
    const { setup } = record;
    const players = setup.players.map(({ name, color }, i) => {
      const profile = profiles.find((q) => q.id === people.linked(source, i, name));
      return { name: profile?.name ?? name, color, profile: profile?.id };
    });
    return {
      players,
      rules: setup.rules,
      dealer: setup.dealer,
      sides: setup.sides,
      name: record.name,
    };
  } catch {
    return;
  }
}

export default function NewGame() {
  const { again } = useLocalSearchParams<{ again?: string }>();
  const [last] = useState(() => previous(again));
  const { t, move } = useDesign();
  const { prefs: p } = useSettings();
  const { width } = useWindowDimensions();
  const colors = p.accessible ? accessible : p.colors;
  const make = (i: number): { name: string; color: string; profile?: string } => ({
    name: 'Player ' + (i + 1),
    color: colors[i],
  });
  const [players, list] = useState<ReturnType<typeof make>[]>(
    () => last?.players ?? [0, 1].map(make),
  );
  const [dealer, button] = useState(last?.dealer ?? 0),
    [rules, setRules] = useState(last?.rules ?? p.ruleset);
  const [name, rename] = useState(last?.name ?? 'Home game'),
    [step, show] = useState(0),
    [picker, pick] = useState(-1),
    [error, fail] = useState('');
  const n = players.length;
  // Setup is clockwise. Freeze this roster at deal time, then track display swaps separately.
  const seats = players.map((_, i) => i);
  const [sides, setSides] = useState<number[] | undefined>(last?.sides);
  const [moving, movePlayer] = useState(-1);
  const setup = { players, seats, rules, dealer, sides };
  function arrange(items: typeof players, edges: number[]) {
    const next = clockwise(items, edges);
    list(next.items);
    setSides(next.sides);
    button(next.items.indexOf(players[dealer]));
  }
  let issue = '';
  try {
    validate({ ...setup, rules: p.ruleset });
    const ids = players.flatMap((q) => (q.profile ? [q.profile] : []));
    if (new Set(ids).size !== ids.length) issue = 'Each profile can play only once.';
    if (!name.trim()) issue = 'Name this table.';
  } catch (e) {
    issue = (e as Error).message;
  }
  function remove(i: number) {
    list(players.filter((_, k) => k !== i));
    setSides(removeSide(n, sides, i));
    button(dealer === i ? 0 : dealer > i ? dealer - 1 : dealer);
  }
  function rearrange(id: number, slot: number, side?: number) {
    movePlayer(-1);
    if (side !== undefined) return arrange(players, placeSide(n, sides, slot, side));
    list(swap(seats, id, slot).map((i) => players[i]));
  }
  function add() {
    const player = make(n);
    for (let i = n + 1; players.some((q) => q.name === player.name); i++)
      player.name = 'Player ' + i;
    player.color = colors.find((color) => !players.some((q) => q.color === color)) ?? colors[n];
    if (sides) arrange([...players, player], addSide(sides));
    else list([...players, player]);
  }
  function changeStep(next: number) {
    Keyboard.dismiss();
    fail('');
    show(next);
  }
  useFocusEffect(
    useCallback(() => {
      const listener = BackHandler.addEventListener('hardwareBackPress', () => {
        if (moving >= 0) movePlayer(-1);
        else if (picker >= 0) pick(-1);
        else if (step > 0) changeStep(step - 1);
        else return false;
        return true;
      });
      return () => listener.remove();
    }, [picker, step, moving]),
  );
  function create() {
    try {
      start(setup);
      const edited = Date.now(),
        id = edited.toString(36);
      players.forEach((q, i) => {
        if (q.profile) people.bind(id, i, q.profile);
      });
      disk.save({
        id,
        name: name.trim(),
        version: 1,
        edited,
        setup: { ...setup, players: players.map(({ name, color }) => ({ name, color })) },
        events: [],
        cursor: 0,
      });
      router.replace({ pathname: '/table', params: { id } });
    } catch (e) {
      fail(String(e));
    }
  }
  return (
    <Page
      title={width >= 700 ? 'New Game' : steps[step]}
      scroll={false}
      back={step ? () => changeStep(step - 1) : undefined}
      tools={
        <View style={row}>
          {steps.map((label, i) => (
            <View key={label} style={[row, { gap: 5 }]}>
              <View
                style={[
                  center,
                  {
                    width: 25,
                    height: 25,
                    borderRadius: 14,
                    backgroundColor: i <= step ? t.gold : t.surface,
                    borderWidth: 1,
                    borderColor: i <= step ? t.gold : t.edge,
                  },
                ]}
              >
                {i < step ? (
                  <Check size={15} color={t.dark} />
                ) : (
                  <T bold size="small" color={i === step ? t.dark : t.muted}>
                    {i + 1}
                  </T>
                )}
              </View>
              {width >= 700 && (
                <T size="small" bold color={step === i ? t.gold : t.muted}>
                  {label}
                </T>
              )}
              {i < 2 && (
                <View
                  style={{
                    width: width >= 800 ? 22 : 8,
                    height: 2,
                    backgroundColor: i < step ? t.gold : t.edge,
                  }}
                />
              )}
            </View>
          ))}
          <Button
            label={step === 2 ? 'Start game' : 'Next · ' + steps[step + 1]}
            primary
            icon={step === 2 ? Check : ChevronRight}
            disabled={!!issue || (step === 2 && !!ruleError(rules))}
            on={() => (step === 2 ? create() : changeStep(step + 1))}
          />
        </View>
      }
    >
      {!!(issue || error) && <T color={t.danger}>{error || issue}</T>}
      <Animated.View
        key={step}
        entering={move ? FadeInRight.duration(210) : undefined}
        style={{ flex: 1, gap: 8 }}
      >
        {step === 0 ? (
          <>
            <View style={row}>
              <Input style={grow} label="Table name" max={32} value={name} set={rename} />
              <Button
                small
                label="Remove last"
                only
                icon={Minus}
                disabled={n === 2}
                on={() => remove(n - 1)}
              />
              <T bold>{n} / 10</T>
              <Button small label="Add player" icon={Plus} disabled={n === 10} on={add} />
            </View>
            {last && (
              <T size="small" color={t.muted}>
                Rematch · Original players and rules. Your previous game is saved.
              </T>
            )}
            {new Set(players.map((q) => q.color.toLowerCase())).size < n && (
              <T color={t.danger}>
                Some players share a colour. Choose distinct colours or enable numbered indicators.
              </T>
            )}
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 8, paddingBottom: 16 }}
            >
              {players.map((q, i) => (
                <Panel key={i} style={{ padding: 8 }}>
                  <View style={row}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={'Colour ' + (i + 1)}
                      onPress={() => pick(i)}
                      style={[
                        center,
                        { width: 40, height: 40, backgroundColor: q.color, borderRadius: 24 },
                      ]}
                    >
                      <T bold color="#111825">
                        {i + 1}
                      </T>
                    </Pressable>
                    <ProfilePicker
                      current={q.profile}
                      local={{
                        player: q,
                        used: players.map((player) => player.profile),
                        guest: () =>
                          list(
                            players.map((v, k) => (k === i ? { name: v.name, color: v.color } : v)),
                          ),
                      }}
                      pick={(p) =>
                        list(
                          players.map((v, k) =>
                            k === i ? { name: p.name, color: p.color, profile: p.id } : v,
                          ),
                        )
                      }
                    />
                    {!q.profile && (
                      <Input
                        style={grow}
                        label={'Name ' + (i + 1)}
                        value={q.name}
                        set={(name) =>
                          list(
                            players.map((v, k) =>
                              i === k ? { ...v, name, profile: undefined } : v,
                            ),
                          )
                        }
                      />
                    )}
                    <Button
                      label={'Up ' + (i + 1)}
                      only
                      icon={ArrowUp}
                      disabled={!i}
                      on={() => rearrange(i, i - 1)}
                    />
                    <Button
                      label={'Down ' + (i + 1)}
                      only
                      icon={ArrowDown}
                      disabled={i === n - 1}
                      on={() => rearrange(i, i + 1)}
                    />
                    <Button
                      only
                      danger
                      label={'Remove ' + (i + 1)}
                      icon={Trash2}
                      disabled={n === 2}
                      on={() => remove(i)}
                    />
                  </View>
                </Panel>
              ))}
            </ScrollView>
          </>
        ) : step === 1 ? (
          <Seating
            seats={seats}
            sides={sides}
            players={players}
            open={n < 4 ? movePlayer : pick}
            drop={rearrange}
            dealer={dealer}
          >
            <View style={[center, { width: '46%', gap: 3 }]}>
              <T bold one>
                {n < 4 ? 'Drag or tap a player' : 'Drag to set clockwise order'}
              </T>
              <T size="small" one>
                Dealer · {players[dealer].name}
              </T>
              <T size="small" one>
                First to act · {players[first(dealer, n)].name}
              </T>
            </View>
          </Seating>
        ) : (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 10, paddingBottom: 24 }}
          >
            <RulesForm r={rules} set={setRules} n={n} suggest />
            <Panel>
              <Tag>Dealer</Tag>
              <View style={wrap}>
                {players.map((q, i) => (
                  <Button key={i} label={q.name} primary={dealer === i} on={() => button(i)} />
                ))}
              </View>
              <Tag>First to act · sets the corresponding dealer</Tag>
              <View style={wrap}>
                {players.map((q, i) => (
                  <Button
                    key={i}
                    label={q.name}
                    primary={first(dealer, n) === i}
                    on={() => button((i + n - first(0, n)) % n)}
                  />
                ))}
              </View>
            </Panel>
          </ScrollView>
        )}
      </Animated.View>
      {moving >= 0 && (
        <Overlay>
          <T bold size="lead">
            {players[moving].name}
          </T>
          <SideChoices id={moving} seats={seats} sides={sides} drop={rearrange} />
          <View style={row}>
            <Button
              style={grow}
              label="Change colour"
              on={() => {
                pick(moving);
                movePlayer(-1);
              }}
            />
            <Button primary style={grow} label="Done" on={() => movePlayer(-1)} />
          </View>
        </Overlay>
      )}
      {picker >= 0 && (
        <Colour
          current={players[picker].color}
          set={(color) => list(players.map((q, k) => (k === picker ? { ...q, color } : q)))}
          close={() => pick(-1)}
        />
      )}
    </Page>
  );
}
