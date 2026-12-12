import { useState } from 'react';
import { View, Pressable, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { ArrowUp, ArrowDown, Minus, Plus, Trash2 } from '@/components/icons';
import { Button, Page, Panel, T, Tag, Input } from '@/components/ui';
import { Colour, RulesForm } from '@/components/forms';
import { Seating } from '@/components/seating';
import { row, grow, wrap, accessible, useDesign, center } from '@/theme';
import { swap, first, validate } from '@/engine/model';
import { start } from '@/engine/game';
import { useSettings, disk } from '@/storage/preferences';
export default function NewGame() {
  const { prefs } = useSettings(),
    { p, t } = useDesign();
  const colors = p.accessible ? accessible : prefs.colors;
  const make = (i: number) => ({ name: 'Player ' + (i + 1), color: colors[i] });
  const [players, list] = useState(() => [0, 1, 2, 3].map(make));
  const [seats, arrange] = useState([0, 1, 2, 3]);
  const [dealer, button] = useState(0),
    [rules, setRules] = useState(prefs.ruleset);
  const [name, rename] = useState('Home game'),
    [tab, show] = useState('Players'),
    [picker, pick] = useState(-1),
    [error, fail] = useState('');
  const n = players.length;
  const c = { players, seats, rules, dealer };
  let issue = '';
  try {
    validate(c);
    if (!name.trim()) issue = 'Name this table.';
  } catch (e) {
    issue = (e as Error).message;
  }
  function remove(i: number) {
    list(players.filter((_, k) => k !== i));
    arrange(seats.filter((id) => id !== i).map((id) => (id > i ? id - 1 : id)));
    button(dealer === i ? 0 : dealer > i ? dealer - 1 : dealer);
  }
  function move(i: number, j: number) {
    const change = (k: number) => (k === i ? j : k === j ? i : k);
    list(players.map((_, k) => players[change(k)]));
    arrange(seats.map(change));
    button(change(dealer));
  }
  function create() {
    try {
      start(c);
      const edited = Date.now(),
        id = edited.toString(36);
      disk.save({ id, name: name.trim(), version: 1, edited, setup: c, events: [], cursor: 0 });
      router.replace({ pathname: '/table', params: { id } });
    } catch (e) {
      fail(String(e));
    }
  }
  return (
    <Page
      title="New Game"
      scroll={false}
      tools={<Button label="Start game" primary disabled={!!issue} on={create} />}
    >
      <View style={row}>
        {['Players', 'Blinds', 'Seating'].map((v) => (
          <Button key={v} label={v} small primary={tab === v} on={() => show(v)} />
        ))}
        <View style={grow} />
        {tab === 'Players' && (
          <>
            <Button
              small
              label="Remove last"
              only
              icon={Minus}
              disabled={n === 2}
              on={() => remove(n - 1)}
            />
            <T bold>{n}</T>
            <Button
              small
              only
              label="Add player"
              icon={Plus}
              disabled={n === 10}
              on={() => {
                const player = make(n);
                for (let i = n + 1; players.some((q) => q.name === player.name); i++)
                  player.name = 'Player ' + i;
                player.color =
                  colors.find((color) => !players.some((q) => q.color === color)) ?? colors[n];
                list([...players, player]);
                arrange([...seats, n]);
              }}
            />
          </>
        )}
      </View>
      {!!(issue || error) && <T color={t.danger}>{error || issue}</T>}
      {tab === 'Seating' ? (
        <Seating
          seats={seats}
          players={players}
          open={pick}
          drop={(i, j) => arrange(swap(seats, i, j))}
        >
          <View style={[center, { width: '45%' }]}>
            <T bold one>
              Drag to swap seats
            </T>
            <T size="small" one>
              Turn order stays fixed
            </T>
          </View>
        </Seating>
      ) : (
        <ScrollView
          key={tab}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 10, paddingBottom: 24 }}
        >
          {tab === 'Players' ? (
            <>
              <Input label="Table name" max={32} value={name} set={rename} />
              <Tag>Turn order · tap a colour to edit</Tag>
              {new Set(players.map((q) => q.color.toLowerCase())).size < n && (
                <T color={t.danger}>
                  Some players share a colour. Choose distinct colours or enable numbered
                  indicators.
                </T>
              )}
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
                    <Input
                      style={grow}
                      label={'Name ' + (i + 1)}
                      value={q.name}
                      set={(name) => list(players.map((v, k) => (i === k ? { ...v, name } : v)))}
                    />
                    <Button
                      label={'Up ' + (i + 1)}
                      only
                      icon={ArrowUp}
                      disabled={!i}
                      on={() => move(i, i - 1)}
                    />
                    <Button
                      label={'Down ' + (i + 1)}
                      only
                      icon={ArrowDown}
                      disabled={i === n - 1}
                      on={() => move(i, i + 1)}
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
            </>
          ) : (
            <>
              <Panel>
                <Tag>Dealer</Tag>
                <View style={wrap}>
                  {players.map((q, i) => (
                    <Button
                      key={i}
                      label={q.name || String(i + 1)}
                      primary={dealer === i}
                      on={() => button(i)}
                    />
                  ))}
                </View>
                <Tag>First to act · sets the corresponding dealer</Tag>
                <View style={wrap}>
                  {players.map((q, i) => (
                    <Button
                      key={i}
                      label={q.name || String(i + 1)}
                      primary={first(dealer, n) === i}
                      on={() => button((i + n - first(0, n)) % n)}
                    />
                  ))}
                </View>
              </Panel>
              <RulesForm r={rules} set={setRules} n={n} />
            </>
          )}
        </ScrollView>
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
