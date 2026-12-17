import { useState } from 'react';
import { View, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Check,
  ChevronRight,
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
import { SampleTable } from '@/components/menu-art';
import { row, grow, wrap, themes, type Theme, center, useDesign } from '@/theme';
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
      {!cat ? (
        <SettingsHome open={open} />
      ) : (
        <ScrollView
          key={cat}
          contentContainerStyle={{ gap: 10, paddingBottom: 16 }}
          keyboardShouldPersistTaps="handled"
        >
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
                  {['25%', '33%', '50%', '67%', '75%', '100%', '2 BB', '3 BB', '4 BB', '5 BB'].map(
                    (q) => (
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
                    ),
                  )}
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
              {!inGame && (
                <>
                  <Tag>Diagnostics</Tag>
                  <Button small label="Test card scanner" on={() => router.push('/scanner-test')} />
                </>
              )}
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
        </ScrollView>
      )}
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

function SettingsHome({ open }: { open: (name: keyof typeof switches) => void }) {
  const { t, p } = useDesign(),
    { update } = useSettings();
  const { height, width } = useWindowDimensions();
  const compact = height < 365 || width < 715;
  const hints = {
    Appearance: 'Table, cards & chips',
    Gameplay: 'Blinds & quick bets',
    Players: 'Colours, names & awards',
    Interface: 'Sound, haptics & controls',
    Accessibility: 'Text, contrast & motion',
    Data: 'Saves & defaults',
  };
  return (
    <View style={[row, grow, { alignItems: 'stretch', gap: compact ? 10 : 22 }]}>
      <ScrollView
        style={{ width: compact ? '39%' : '40%', flexGrow: 0 }}
        contentContainerStyle={{ flexGrow: 1 }}
      >
        {categories.map(([name, Icon], i) => (
          <Pressable
            key={name}
            onPress={() => open(name)}
            accessibilityLabel={name}
            accessibilityRole="button"
            accessibilityHint={hints[name]}
            style={({ pressed }) => [
              row,
              {
                flexGrow: 1,
                minHeight: compact ? 40 : 50,
                paddingHorizontal: compact ? 4 : 12,
                gap: compact ? 8 : 14,
                borderTopWidth: i ? 1 : 0,
                borderTopColor: t.edge,
                backgroundColor: pressed ? t.button : 'transparent',
              },
            ]}
          >
            <Icon color={t.gold} size={compact ? 20 : 23} />
            <View style={grow}>
              <T bold size={compact ? 'body' : 17}>
                {name}
              </T>
              {!compact && (
                <T size="small" color={t.muted}>
                  {hints[name]}
                </T>
              )}
            </View>
            <ChevronRight color={t.muted} size={16} />
          </Pressable>
        ))}
      </ScrollView>
      <View
        style={{
          ...grow,
          padding: compact ? 9 : 16,
          gap: 8,
          backgroundColor: t.surface,
          borderRadius: t.radius,
          borderWidth: 1,
          borderColor: t.edge,
        }}
      >
        <View style={row}>
          <Tag>Theme</Tag>
          <View style={grow} />
          <T size="small" one color={t.muted} style={{ flexShrink: 1 }}>
            {p.table} · {p.cards} · {p.chips}
          </T>
        </View>
        <View style={grow}>
          <SampleTable />
        </View>
        <View style={[row, { gap: compact ? 4 : 8 }]}>
          {(Object.keys(themes) as Theme[]).map((name) => {
            const theme = themes[name],
              selected = p.theme === name;
            return (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                aria-pressed={selected}
                accessibilityLabel={name}
                onPress={() => update({ theme: name })}
                style={({ pressed }) => [
                  center,
                  grow,
                  {
                    gap: 4,
                    paddingVertical: 6,
                    backgroundColor: selected ? t.button : t.bg,
                    borderColor: selected ? t.gold : t.edge,
                    borderRadius: Math.min(t.radius, 10),
                    borderWidth: 1,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <View
                  style={[
                    center,
                    {
                      width: compact ? 34 : 48,
                      height: compact ? 19 : 22,
                      overflow: 'hidden',
                      borderRadius: 15,
                      borderWidth: 1,
                      borderColor: t.edge,
                      backgroundColor: theme.surface,
                    },
                  ]}
                >
                  <View
                    style={{
                      position: 'absolute',
                      right: -4,
                      top: 0,
                      bottom: 0,
                      width: '54%',
                      transform: [{ skewX: '-25deg' }],
                      backgroundColor: theme.gold,
                    }}
                  />
                  {selected && (
                    <View style={{ backgroundColor: t.gold, borderRadius: 15, padding: 1 }}>
                      <Check size={14} color={t.dark} strokeWidth={3} />
                    </View>
                  )}
                </View>
                <T bold one color={selected ? t.gold : t.ink} size={compact ? 12 : 14}>
                  {name}
                </T>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}
