import { useState } from 'react';
import { View } from 'react-native';
import { Button, Input, Panel, T, Tag } from './ui';
import { validRules, type Rules } from '@/engine/model';
import { variants } from '@/engine/cards';
import { device } from '@/storage/device';
import { grow, row, wrap, useDesign } from '@/theme';
type Preset = { label: string; rules: Rules };
export function Options({ r, set }: { r: Rules; set: (r: Rules) => void }) {
  const { t } = useDesign(),
    [label, name] = useState(''),
    [error, fail] = useState(''),
    key = 'feltline.presets.v1';
  const [all, list] = useState<Preset[]>(() => JSON.parse(device.get(key) ?? '[]'));
  const [panel, show] = useState('');
  const tour = r.tournament;
  const change = (x: Partial<Rules>) => set({ ...r, ...x });
  function field(title: string, n: number, fn: (v: number) => void) {
    return (
      <Input
        label={title}
        numeric
        value={n ? String(n) : ''}
        max={7}
        placeholder="0"
        set={(v) => {
          if (/^\d*$/.test(v)) fn(Number(v));
        }}
        style={{ flex: 1, minWidth: 90 }}
      />
    );
  }
  function save(items: Preset[]) {
    try {
      validRules(r);
      device.set(key, JSON.stringify(items));
      list(items);
      name('');
      fail('');
    } catch (e) {
      fail(String(e));
    }
  }
  return (
    <Panel style={{ padding: 11 }}>
      <Tag>
        Game · {r.variant ?? 'Hold’em'} {tour ? ' · Tournament' : ''}
      </Tag>
      <View style={wrap}>
        {variants.map((v) => (
          <Button
            small
            key={v}
            label={v}
            primary={(r.variant ?? variants[0]) === v}
            on={() => change({ variant: v })}
          />
        ))}
      </View>
      {r.variant && r.variant !== variants[0] && (
        <T size="small">
          {r.variant === 'Omaha'
            ? 'Pot limit · four hole cards · use exactly two.'
            : r.variant === 'Short Deck'
              ? '36 cards · 6 to ace · flush beats full house.'
              : '2–5 players · exchange once · two betting rounds.'}
        </T>
      )}
      <View style={wrap}>
        {['Tournament', 'Turn timer', 'Presets'].map((v) => (
          <Button
            key={v}
            label={v}
            small
            primary={v === panel}
            on={() => show(v === panel ? '' : v)}
          />
        ))}
      </View>
      {panel === 'Tournament' && (
        <>
          <Button
            small
            label={tour ? 'Disable tournament' : 'Enable timed levels'}
            primary={!!tour}
            on={() =>
              change({
                mode: 'Off',
                tournament: tour
                  ? undefined
                  : {
                      rebuy: 0,
                      late: 0,
                      addon: 0,
                      levels: [
                        { small: r.small, big: r.big, minutes: 15, ante: 0, rest: 0 },
                        { small: r.small * 2, big: r.big * 2, minutes: 15, ante: 0, rest: 0 },
                      ],
                    },
              })
            }
          />
          {tour && (
            <>
              <T size="small">
                Levels change on the next deal. Breaks follow a level. The final blinds stay in
                play. Use zero to disable extras.
              </T>
              <View style={wrap}>
                {field('Rebuy chips', tour.rebuy, (rebuy) =>
                  change({ tournament: { ...tour, rebuy } }),
                )}
                {field('Add-on chips', tour.addon, (addon) =>
                  change({ tournament: { ...tour, addon } }),
                )}
                {field('Late until level', tour.late, (late) =>
                  change({ tournament: { ...tour, late } }),
                )}
              </View>
              {tour.levels.map((l, i) => {
                const patch = (values: Partial<typeof l>) =>
                  change({
                    tournament: {
                      ...tour,
                      levels: tour.levels.map((v, k) => (i === k ? { ...v, ...values } : v)),
                    },
                  });
                return (
                  <View
                    style={{ backgroundColor: t.bg, padding: 10, borderRadius: t.radius, gap: 6 }}
                    key={i}
                  >
                    <View style={row}>
                      <Tag>
                        Level {i + 1} {i === 0 ? ' · Starting blinds' : ''}
                      </Tag>
                      <View style={grow} />
                      {i > 0 && (
                        <Button
                          small
                          label="Remove level"
                          on={() =>
                            change({
                              tournament: {
                                ...tour,
                                levels: tour.levels.filter((_, k) => k !== i),
                              },
                            })
                          }
                        />
                      )}
                    </View>
                    <View style={wrap}>
                      {i > 0 && field('SB', l.small, (small) => patch({ small }))}
                      {i > 0 && field('BB', l.big, (big) => patch({ big }))}
                      {field('Minutes', l.minutes, (minutes) => patch({ minutes }))}
                      {field('Ante', l.ante, (ante) => patch({ ante }))}
                      {i < tour.levels.length - 1 &&
                        field('Break min', l.rest, (rest) => patch({ rest }))}
                    </View>
                  </View>
                );
              })}
              <Button
                small
                label="Add level"
                disabled={tour.levels.length >= 24}
                on={() => {
                  const l = tour.levels.at(-1)!;
                  change({
                    tournament: {
                      ...tour,
                      levels: [...tour.levels, { ...l, small: 2 * l.small, big: 2 * l.big }],
                    },
                  });
                }}
              />
            </>
          )}
        </>
      )}
      {panel === 'Turn timer' && (
        <>
          <View style={wrap}>
            {field('Turn seconds', r.turnSeconds ?? 0, (turnSeconds) => change({ turnSeconds }))}
            {field('Bank per player · sec', r.bank ?? 0, (bank) => change({ bank }))}
          </View>
          <T size="small">
            Zero disables the timer. Each seat uses its bank automatically after time runs out. The
            host resolves timeouts.
          </T>
        </>
      )}
      {panel === 'Presets' && (
        <>
          <View style={row}>
            <Input label="Preset name" value={label} set={name} style={grow} />
            <Button
              small
              label="Save preset"
              disabled={!label.trim() || all.some((q) => q.label === label.trim())}
              on={() => save([...all, { label: label.trim(), rules: r }])}
            />
          </View>
          {all.map((q) => (
            <View key={q.label} style={row}>
              <Button style={grow} label={'Load ' + q.label} on={() => set(q.rules)} />
              <Button small label="Remove" danger on={() => save(all.filter((a) => a !== q))} />
            </View>
          ))}
          {!!error && <T color={t.danger}>{error}</T>}
        </>
      )}
    </Panel>
  );
}
