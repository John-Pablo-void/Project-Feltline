import { Options } from './competition';
import { useState } from 'react';
import { View, Pressable, ScrollView } from 'react-native';
import { Check } from '@/components/icons';
import { Host, Switch } from '@expo/ui';
import { type Rules, validRules, levelAt, suggestedBets } from '@/engine/model';
import { accessible, palette, useDesign, row, wrap, grow, center } from '@/theme';
import { T, Tag, Input, Button, Panel, Overlay } from './ui';
export function Toggle({
  label,
  value,
  set,
}: {
  label: string;
  value: boolean;
  set: (b: boolean) => void;
}) {
  const { t, p } = useDesign();
  return (
    <View style={[row, { justifyContent: 'space-between', minHeight: 48 }]}>
      <T style={{ flexShrink: 1 }}>{label}</T>
      <Host matchContents colorScheme={p.theme === 'Light' ? 'light' : 'dark'} seedColor={t.gold}>
        <Switch value={value} onValueChange={set} testID={label} />
      </Host>
    </View>
  );
}
export function Choices<V extends string | number>({
  options,
  value,
  set,
}: {
  options: readonly V[];
  value: V;
  set: (v: V) => void;
}) {
  return (
    <View style={wrap}>
      {options.map((v) => (
        <Button small key={v} label={String(v)} primary={v === value} on={() => set(v)} />
      ))}
    </View>
  );
}
export function Colour({
  current,
  set,
  close,
}: {
  current: string;
  set: (color: string) => void;
  close: () => void;
}) {
  const [color, pick] = useState(current);
  const { t } = useDesign();
  const valid = /^#[0-9a-f]{6}$/i.test(color);
  return (
    <Overlay>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
        {[palette, accessible].map((list, i) => (
          <View key={i} style={{ gap: 4 }}>
            <Tag>{i ? 'Colour-blind friendly' : 'House colours'}</Tag>
            <View style={wrap}>
              {list.map((c) => (
                <Pressable
                  key={c}
                  accessibilityRole="button"
                  accessibilityLabel={c}
                  hitSlop={4}
                  onPress={() => pick(c)}
                  style={[
                    center,
                    {
                      width: 38,
                      height: 38,
                      borderRadius: 22,
                      backgroundColor: c,
                      borderColor: t.ink,
                      borderWidth: color === c ? 3 : 0,
                    },
                  ]}
                >
                  {color === c && <Check color={t.bg} />}
                </Pressable>
              ))}
            </View>
          </View>
        ))}
        <View style={row}>
          <Input label="Hex colour" max={7} value={color} set={pick} style={grow} />
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: valid ? color : t.bg,
            }}
          />
        </View>
      </ScrollView>
      <View style={row}>
        <Button label="Cancel" on={close} />
        <Button
          label="Use colour"
          primary
          disabled={!valid}
          on={() => {
            set(color.toLowerCase());
            close();
          }}
        />
      </View>
    </Overlay>
  );
}
export function ruleError(r: Rules) {
  try {
    validRules(r);
    return '';
  } catch (e) {
    return (e as Error).message;
  }
}
export function RulesForm({
  r,
  set: update,
  n,
  suggest = false,
}: {
  r: Rules;
  set: (r: Rules) => void;
  n: number;
  suggest?: boolean;
}) {
  const { t } = useDesign();
  function set(x: Rules) {
    const tour = x.tournament;
    update(
      tour
        ? {
            ...x,
            tournament: {
              ...tour,
              levels: tour.levels.map((v, i) =>
                i === 0 ? { ...v, small: x.small, big: x.big } : v,
              ),
            },
          }
        : x,
    );
  }
  const [page, go] = useState(0);
  const err = ruleError(r);
  const values = suggestedBets(r.stack);
  const automatic = r.big === values.big && r.small === values.small && r.open === values.open;
  function field(k: Exclude<keyof Rules, 'mode' | 'rotate'>, label: string, top = false) {
    return (
      <Input
        label={label}
        value={r[k] ? String(r[k]) : ''}
        set={(s) => {
          if (/^\d*$/.test(s)) {
            go(0);
            const value = Number(s);
            if (suggest && k === 'stack' && value >= 2 && value <= 1000000) {
              set({ ...r, stack: value, ...suggestedBets(value) });
            } else {
              set({ ...r, [k]: value });
            }
          }
        }}
        max={7}
        numeric
        style={top ? { flex: 1, minWidth: 106 } : { flexGrow: 1, minWidth: 132 }}
      />
    );
  }
  const last = err ? 0 : levelAt(r, n, Number.MAX_SAFE_INTEGER).level;
  const offset = Math.min(page, Math.max(0, Math.floor((last - 1) / 8) * 8));
  return (
    <>
      <Panel style={{ borderColor: t.gold, borderWidth: 2, padding: 12, gap: 8 }}>
        <Tag>Starting chips & blinds</Tag>
        <View style={wrap}>
          {field('stack', 'Starting chips', true)}
          {field('small', 'Small blind', true)}
          {field('big', 'Big blind', true)}
          {field('open', 'Min bet', true)}
        </View>
        {suggest && r.stack >= 2 && r.stack <= 1000000 && (
          <View style={row}>
            <T size="small" color={t.muted} style={grow}>
              Suggested · SB {values.small} BB {values.big} Min {values.open}
              {automatic ? '    ·    Applied' : ''}
            </T>
            {!automatic && (
              <Button
                small
                label="Use suggested"
                on={() => {
                  go(0);
                  set({ ...r, ...values });
                }}
              />
            )}
          </View>
        )}
        {!!err && <T color={t.danger}>{err}</T>}
      </Panel>
      <Options r={r} set={set} />
      <Panel>
        <Toggle label="Rotate dealer" value={r.rotate} set={(rotate) => set({ ...r, rotate })} />
        {!r.tournament && (
          <>
            <Tag>Blind progression</Tag>
            <Choices
              options={['Off', 'Fixed', 'Multiplier'] as const}
              value={r.mode}
              set={(mode) => {
                go(0);
                set({
                  ...r,
                  mode,
                  step: r.step || 5,
                  every: r.every || 10,
                  percent: r.percent >= 101 && r.percent <= 1000 ? r.percent : 200,
                });
              }}
            />
            {r.mode !== 'Off' && (
              <View style={wrap}>
                {field('every', 'Hands per level')}
                {r.mode === 'Fixed'
                  ? field('step', 'Add to SB (BB adds twice this)')
                  : field('percent', 'Next level % (150 = ×1.5)')}
              </View>
            )}
            {!err && (
              <>
                <Tag>
                  Blind schedule · {last} {last === 1 ? 'level' : 'levels'}
                </Tag>
                <View style={wrap}>
                  {Array.from({ length: Math.min(8, last - offset) }, (_, j) => {
                    const hand = (offset + j) * r.every + 1;
                    const l = levelAt(r, n, hand);
                    return (
                      <View
                        key={hand}
                        style={{
                          padding: 10,
                          backgroundColor: t.bg,
                          borderRadius: t.radius,
                          minWidth: 112,
                          flexGrow: 1,
                        }}
                      >
                        <T color={t.muted} size="small">
                          Hand {hand}
                        </T>
                        <T bold>
                          {l.small} / {l.big}
                        </T>
                      </View>
                    );
                  })}
                </View>
                {last > 8 && (
                  <View style={row}>
                    <Button label="Earlier" disabled={!offset} on={() => go(offset - 8)} />
                    <Button label="Later" disabled={offset + 8 >= last} on={() => go(offset + 8)} />
                  </View>
                )}
                <T size="small" color={t.muted}>
                  Final level repeats. Post-flop minimum rises with the big blind.
                </T>
              </>
            )}
          </>
        )}
      </Panel>
    </>
  );
}
