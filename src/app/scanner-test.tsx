import { useState } from 'react';
import { Modal, ScrollView, View, useWindowDimensions } from 'react-native';
import { Button, Page, Panel, T, Tag } from '@/components/ui';
import { Check, CircleX, Eye, Layers } from '@/components/icons';
import { Scanner } from '@/screens/scanner';
import { face, nameOf } from '@/screens/cards';
import type { Reading } from '@/engine/card-photo';
import type { ScanMode } from '@/engine/recognize';
import { center, grow, row, useDesign } from '@/theme';

const labels = ['Corner', 'Whole card', 'Hole cards', 'Flop', 'Turn', 'River'];

export default function ScannerTest() {
  const { t } = useDesign();
  const { width, height } = useWindowDimensions();
  const compact = width < 700 || height < 365;
  const [mode, change] = useState<ScanMode>('whole');
  const [count, size] = useState(2);
  const [open, scan] = useState(false);
  const [last, result] = useState<Reading>();
  const [rated, mark] = useState<boolean>();
  const [hits, good] = useState(0);
  const [misses, bad] = useState(0);
  const total = hits + misses;
  function show(reading: Reading) {
    result(reading);
    const partial = reading.cards.includes(null);
    if (partial) bad((n) => n + 1);
    mark(partial ? false : undefined);
    scan(false);
  }
  function rate(correct: boolean) {
    if (rated === correct) return;
    good(hits + Number(correct) - Number(rated === true));
    bad(misses + Number(!correct) - Number(rated === false));
    mark(correct);
  }
  return (
    <Page
      title="Scanner test"
      scroll={false}
      tools={
        <View style={row}>
          <T size="small" bold color={t.gold}>
            {hits} correct · {misses} missed
          </T>
          <Button
            small
            label="Reset"
            disabled={!total && !last}
            on={() => {
              good(0);
              bad(0);
              mark(undefined);
              result(undefined);
            }}
          />
        </View>
      }
    >
      <View style={[row, grow, { alignItems: 'stretch' }]}>
        <Panel style={{ flex: 1, padding: compact ? 9 : 14 }}>
          <Tag>Test a photo</Tag>
          <ScrollView contentContainerStyle={{ gap: 8 }}>
            {[0, 2, 4].map((start) => (
              <View key={start} style={row}>
                {[start, start + 1].map((n) => (
                  <Button
                    small
                    key={n}
                    style={{ ...grow, paddingHorizontal: 3 }}
                    label={labels[n] + (n > 1 ? ' · ' + n : '')}
                    primary={n === (count === 1 && mode === 'corner' ? 0 : count)}
                    on={() => {
                      size(Math.max(1, n));
                      change(n === 0 ? 'corner' : 'whole');
                      scan(true);
                    }}
                  />
                ))}
              </View>
            ))}
            <T size="small" color={t.muted}>
              Choose a mode to use the camera or a saved photo. Tests stay on this device and reset
              when you leave.
            </T>
          </ScrollView>
        </Panel>
        <Panel style={{ flex: 1.13, padding: compact ? 9 : 14 }}>
          {!last ? (
            <View style={[grow, center, { gap: 9 }]}>
              <Layers color={t.gold} size={38} />
              <T bold size="lead">
                Check your deck
              </T>
              <T size="small" color={t.muted} style={{ textAlign: 'center' }}>
                Compare each reading with your cards. Unreadable photos count as misses.
              </T>
            </View>
          ) : (
            <>
              <ScrollView contentContainerStyle={{ gap: 7 }}>
                <Tag>
                  Latest scan · {last.cards.filter(Boolean).length}/{last.cards.length} read
                </Tag>
                <View
                  style={[
                    row,
                    {
                      gap: compact ? 5 : 9,
                      justifyContent: 'center',
                      paddingVertical: compact ? 0 : 5,
                    },
                  ]}
                >
                  {last.cards.map((c, i) => {
                    const value = c ? face(c) : '?';
                    const ink = c && 'hd'.includes(c[1]) ? '#b12335' : '#18232b';
                    return (
                      <View
                        key={i}
                        accessible
                        accessibilityRole="text"
                        accessibilityLabel={c ? nameOf(c) : 'Unreadable card'}
                        style={[
                          center,
                          {
                            flexShrink: 1,
                            borderRadius: 7,
                            backgroundColor: '#fff9e9',
                            borderWidth: 1,
                            borderColor: '#d5c6a9',
                            width: compact ? 42 : 60,
                            height: compact ? 59 : 80,
                            boxShadow: t.shadow,
                          },
                        ]}
                      >
                        <T one bold size={compact ? 17 : 23} color={ink}>
                          {c ? value.slice(0, -1) : '?'}
                        </T>
                        {c && (
                          <T one size={compact ? 20 : 26} color={ink}>
                            {value.slice(-1)}
                          </T>
                        )}
                      </View>
                    );
                  })}
                </View>
                <T size="small" style={{ textAlign: 'center' }}>
                  {last.cards.map((c) => (c ? nameOf(c) : 'Unreadable')).join(' · ')}
                </T>
                {!!last.single.length && (
                  <T color={t.gold} size="small" style={{ textAlign: 'center' }}>
                    One corner read on {last.single.map((i) => '#' + (i + 1)).join(', ')}.
                  </T>
                )}
              </ScrollView>
              <View style={row}>
                <Button
                  small
                  style={grow}
                  icon={Check}
                  label="Correct"
                  disabled={last.cards.includes(null)}
                  primary={rated === true}
                  on={() => rate(true)}
                />
                <Button
                  small
                  style={grow}
                  icon={CircleX}
                  label="Incorrect"
                  primary={rated === false}
                  on={() => rate(false)}
                />
              </View>
              <Button small primary icon={Eye} label="Scan again" on={() => scan(true)} />
            </>
          )}
        </Panel>
      </View>
      {open && (
        <Modal transparent supportedOrientations={['landscape']} onRequestClose={() => scan(false)}>
          <Scanner
            mode={mode}
            changeMode={change}
            close={() => scan(false)}
            missed={() => bad((n) => n + 1)}
            batch={{ count, options: [2, 3, 4, 5], board: false, set: size, review: show }}
            select={(card) => show({ cards: [card], single: [] })}
          />
        </Modal>
      )}
    </Page>
  );
}
