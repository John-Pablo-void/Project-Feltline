import { useEffect, useMemo, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { View, Pressable, ScrollView } from 'react-native';

import { Button, Page, T, Overlay } from '@/components/ui';
import { ChevronLeft, ChevronRight } from '@/components/icons';
import { frames } from '@/storage/frames';
import { disk } from '@/storage/preferences';
import { TableBoard } from '@/screens/table-board';
import { Winners, Faces } from '@/screens/cards';
import { grow, row, useDesign } from '@/theme';
import { stageName } from '@/engine/schedule';
export default function HandReplay() {
  const { id, hand } = useLocalSearchParams<{ id: string; hand: string }>(),
    { t } = useDesign();
  const [index, seek] = useState(0),
    [running, play] = useState(false),
    [speed, rate] = useState(1),
    [show, open] = useState(false);
  const list = useMemo(() => {
    try {
      return frames(disk.load(id), Number(hand));
    } catch (e) {
      return String(e);
    }
  }, [id, hand]);
  const [width, measure] = useState(1);
  const last = list.length - 1;
  useEffect(() => {
    if (!running || index >= last) return;
    const timer = setTimeout(() => {
      if (index + 1 >= last) play(false);
      seek(index + 1);
    }, 1400 / speed);
    return () => clearTimeout(timer);
  }, [running, index, last, speed]);
  if (typeof list === 'string')
    return (
      <Page title="Replay">
        <T>{list}</T>
      </Page>
    );
  const { s, label, action, actor } = list[index];
  const out = !!s.result,
    ids = out
      ? s.result!.won.flatMap((v, i) => (v ? [i] : []))
      : actor >= 0 && action && ['Raise', 'Call', 'Bet', 'All-in'].includes(action.type)
        ? [actor]
        : [];
  function go(x: number) {
    play(false);
    seek(Math.min(last, Math.max(0, x)));
  }
  return (
    <Page
      title={'Replay · #' + hand}
      scroll={false}
      tools={
        <>
          <T one bold style={{ maxWidth: '45%' }}>
            {label}
          </T>
          {s.show && <Button small label="Cards" on={() => open(true)} />}
        </>
      }
    >
      <View style={grow} pointerEvents="none">
        <TableBoard
          known={list.at(-1)?.s.show?.board}
          angle={0}
          open={() => {}}
          inspect={() => {}}
          s={s}
          moment={out ? { kind: 'win' } : undefined}
          momentKey={index}
          flight={ids.length ? { key: index, ids, out } : undefined}
        />
      </View>
      <View style={row}>
        <T size="small">
          {stageName(s)} · {index}/{last}
        </T>
        <Pressable
          style={{ ...grow, height: 28, justifyContent: 'center' }}
          accessibilityRole="adjustable"
          accessibilityLabel="Timeline"
          accessibilityValue={{ min: 0, max: last, now: index }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) =>
            go(index + (e.nativeEvent.actionName === 'increment' ? 1 : -1))
          }
          onLayout={(e) => measure(e.nativeEvent.layout.width)}
          onPress={(e) => go(Math.round((last * e.nativeEvent.locationX) / width))}
        >
          <View
            pointerEvents="none"
            style={{ backgroundColor: t.button, borderRadius: 6, height: 8 }}
          >
            <View
              style={{
                backgroundColor: t.gold,
                height: 8,
                width: `${(100 * index) / last}%`,
                borderRadius: 6,
              }}
            />
          </View>
        </Pressable>
      </View>
      <View style={row}>
        <Button small label="Start" on={() => go(0)} />
        <Button
          small
          only
          label="Previous step"
          icon={ChevronLeft}
          on={() => go(index - 1)}
          disabled={!index}
        />
        <Button
          primary
          small
          style={grow}
          label={running ? 'Pause' : last === index ? 'Replay' : 'Play'}
          on={() => {
            if (index === last) seek(0);
            play(!running);
          }}
        />
        <Button
          small
          only
          label="Next step"
          icon={ChevronRight}
          on={() => go(index + 1)}
          disabled={index === last}
        />
        <Button small label={speed + '×'} on={() => rate(speed === 4 ? 0.5 : speed * 2)} />
        <Button small label="End" on={() => go(last)} />
      </View>
      {show && s.show && (
        <Overlay>
          <ScrollView contentContainerStyle={{ gap: 10 }}>
            <Faces list={s.show.board} />
            <Winners show={s.show} names={s.players.map((q) => q.name)} />
          </ScrollView>
          <Button label="Done" on={() => open(false)} />
        </Overlay>
      )}
    </Page>
  );
}
