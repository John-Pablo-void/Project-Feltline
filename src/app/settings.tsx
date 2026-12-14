import { useState } from 'react';
import { View, Pressable, ScrollView } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Palette,
  SlidersHorizontal,
  Users,
  LayoutGrid,
  Database,
  Accessibility,
} from '@/components/icons';
import { T, Tag, Panel, Page, Button, Overlay } from '@/components/ui';
import { Choices, RulesForm, ruleError, Toggle, Colour } from '@/components/forms';
import { useSettings, defaults } from '@/storage/preferences';
import { row, grow, wrap, themes, type Theme, center } from '@/theme';
const categories = [
  ['Appearance', Palette],
  ['Gameplay', SlidersHorizontal],
  ['Players', Users],
  ['Interface', LayoutGrid],
  ['Accessibility', Accessibility],
  ['Data', Database],
] as const;
const switches = {
  Appearance: { ambient: 'Moving background', particles: 'Particle effects' },
  Gameplay: { by: 'Default to raise by' },
  Players: {
    confirm: 'Confirm betting actions',
    names: 'Always display names',
    counts: 'Exact chip counts',
    folded: 'Show folded cards',
    out: 'Show eliminated players',
  },
  Interface: {
    rules: 'Rulebook button',
    stacks: 'Chip stacks',
    hands: 'Player cards',
    motion: 'Animations',
    sound: 'Sound effects',
    haptics: 'Haptic feedback',
    menu: 'Menu icon',
  },
  Accessibility: {
    contrast: 'High contrast',
    large: 'Larger text',
    reduced: 'Reduced motion',
    accessible: 'Numbered indicators and accessible palette',
  },
  Data: {},
};
export default function Settings() {
  const { prefs: p, update } = useSettings();
  const { inGame } = useLocalSearchParams();
  const [cat, open] = useState<keyof typeof switches>();
  const [picker, pick] = useState(-1),
    [reset, confirm] = useState(false);
  const [r, set] = useState(p.ruleset);
  const changed = JSON.stringify(r) !== JSON.stringify(p.ruleset);
  return (
    <Page
      title={cat ?? 'Settings'}
      scroll={false}
      back={
        cat
          ? () => {
              open(undefined);
              set(p.ruleset);
            }
          : undefined
      }
      tools={
        cat === 'Gameplay' && changed ? (
          <Button
            primary
            label="Apply defaults"
            disabled={!!ruleError(r)}
            on={() => update({ ruleset: r })}
          />
        ) : undefined
      }
    >
      <ScrollView
        key={cat}
        contentContainerStyle={{ gap: 10, paddingBottom: 16 }}
        keyboardShouldPersistTaps="handled"
      >
        {!cat ? (
          <View style={[wrap, { justifyContent: 'center', gap: 12 }]}>
            {categories.map(([name, Icon]) => (
              <Button
                key={name}
                icon={Icon}
                label={name}
                big
                style={{ width: '31%', minWidth: 210, minHeight: 86 }}
                on={() => open(name)}
              />
            ))}
          </View>
        ) : (
          <>
            {cat === 'Appearance' && (
              <Panel>
                <Tag>Theme</Tag>
                <Choices
                  options={Object.keys(themes) as Theme[]}
                  value={p.theme}
                  set={(theme) => update({ theme })}
                />
                <View style={wrap}>
                  {(['table', 'cards', 'chips'] as const).map((k, i) => (
                    <View key={k} style={{ gap: 6, flexGrow: 1 }}>
                      <Tag>{['Table', 'Card backs', 'Chips'][i]}</Tag>
                      <Choices
                        options={
                          [
                            ['Classic', 'Studio', 'Minimal'],
                            ['Diamond', 'Club', 'Spade'],
                            ['Striped', 'Solid'],
                          ][i]
                        }
                        value={p[k]}
                        set={(v) => update({ [k]: v })}
                      />
                    </View>
                  ))}
                </View>
                <View style={wrap}>
                  {(['scale', 'font', 'intensity'] as const).map((k, i) => (
                    <View key={k} style={{ gap: 6, flexGrow: 1 }}>
                      <Tag>{['UI scale', 'Font size', 'Motion intensity'][i]}</Tag>
                      <Choices
                        options={k === 'intensity' ? [0.7, 1, 1.3] : [0.9, 1, 1.1]}
                        value={p[k]}
                        set={(v) => update({ [k]: v })}
                      />
                    </View>
                  ))}
                </View>
                <Tag>Player colours · new tables</Tag>
                <View style={wrap}>
                  {p.colors.map((c, i) => (
                    <Pressable
                      key={i}
                      accessibilityRole="button"
                      accessibilityLabel={'Default colour ' + (i + 1)}
                      onPress={() => pick(i)}
                      style={[
                        center,
                        { width: 44, height: 44, borderRadius: 24, backgroundColor: c },
                      ]}
                    >
                      <T bold color="#101820">
                        {i + 1}
                      </T>
                    </Pressable>
                  ))}
                </View>
              </Panel>
            )}
            {cat === 'Players' && (
              <Toggle
                label="Achievements and awards"
                value={p.awards}
                set={(awards) => update({ awards })}
              />
            )}
            {cat === 'Gameplay' && (
              <>
                <T>Chip and blind defaults apply to new tables only. Preview for four players.</T>
                <Panel>
                  <Tag>Quick bets · up to four</Tag>
                  <View style={wrap}>
                    {[
                      '25%',
                      '33%',
                      '50%',
                      '67%',
                      '75%',
                      '100%',
                      '2 BB',
                      '3 BB',
                      '4 BB',
                      '5 BB',
                    ].map((q) => (
                      <Button
                        small
                        key={q}
                        label={q}
                        primary={p.quick.includes(q)}
                        disabled={!p.quick.includes(q) && p.quick.length >= 4}
                        on={() =>
                          update({
                            quick: p.quick.includes(q)
                              ? p.quick.filter((x) => x !== q)
                              : [...p.quick, q],
                          })
                        }
                      />
                    ))}
                  </View>
                  <T size="small">
                    Pot raises use the pot after calling. BB shortcuts set the total bet.
                  </T>
                </Panel>
                <RulesForm r={r} n={4} set={set} />
              </>
            )}
            {cat === 'Interface' && (
              <>
                <Panel>
                  <Toggle
                    label="Face the active player"
                    value={p.facePlayer}
                    set={(facePlayer) => update({ facePlayer })}
                  />
                  <T size="small">
                    Turn table labels and betting actions toward the active player. Seats and button
                    positions stay in place. Multi-phone games stay upright on each phone.
                  </T>
                </Panel>
                <Panel>
                  <Tag>Notification duration · ms</Tag>
                  <Choices
                    options={[800, 1500, 2500]}
                    value={p.duration}
                    set={(duration) => update({ duration })}
                  />
                  <T size="small">
                    Tap the hand title to open the menu even when the icon is hidden.
                  </T>
                </Panel>
              </>
            )}
            {cat === 'Data' ? (
              <Panel>
                {inGame ? (
                  <T>
                    Use History in the table menu to export. Exit to the main menu to manage saved
                    games.
                  </T>
                ) : (
                  <Button label="Saved games · History · Export" on={() => router.push('/saved')} />
                )}
                <Button label="Reset settings" danger on={() => confirm(true)} />
              </Panel>
            ) : (
              <Panel style={wrap}>
                {Object.entries(switches[cat]).map(([k, label]) => (
                  <View key={k} style={{ width: '48%', minWidth: 210, flexGrow: 1 }}>
                    <Toggle
                      label={label}
                      value={!!p[k as keyof typeof p]}
                      set={(v) => update({ [k]: v })}
                    />
                  </View>
                ))}
              </Panel>
            )}
          </>
        )}
      </ScrollView>
      {picker >= 0 && (
        <Colour
          current={p.colors[picker]}
          set={(color) => update({ colors: p.colors.map((c, i) => (i === picker ? color : c)) })}
          close={() => pick(-1)}
        />
      )}
      {reset && (
        <Overlay>
          <T>Restore all defaults? Saved games stay on this device.</T>
          <View style={row}>
            <Button style={grow} label="Cancel" on={() => confirm(false)} />
            <Button
              style={grow}
              danger
              label="Reset"
              on={() => {
                update(defaults);
                set(defaults.ruleset);
                confirm(false);
              }}
            />
          </View>
        </Overlay>
      )}
    </Page>
  );
}
