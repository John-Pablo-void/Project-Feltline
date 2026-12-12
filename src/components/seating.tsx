import { useState, type ReactNode } from 'react';
import { View, Image } from 'react-native';
import {
  GestureDetector,
  usePanGesture,
  useTapGesture,
  useExclusiveGestures,
} from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useDesign, center, row } from '@/theme';
import type { Member } from '@/engine/model';
import { T } from './ui';
export type Size = { w: number; h: number };
export function geometry({ w, h }: Size, n: number) {
  const width = Math.min(172, Math.floor(w / 4) - 6);
  const height = Math.min(84, Math.floor(h * 0.285));
  const top = Math.ceil((n - 2) / 2),
    bottom = n - 2 - top;
  const band = (m: number, high: boolean) =>
    Array.from({ length: m }, (_, i) => ({
      x: (w * (i + 0.5)) / m,
      y: high ? height / 2 : h - height / 2,
    }));
  const slots = [
    ...band(top, true),
    { x: w - width / 2, y: h / 2 },
    ...band(bottom, false).reverse(),
    { x: width / 2, y: h / 2 },
  ];
  return { width, height, slots };
}
function Token({
  id,
  slot,
  layout,
  drop,
  open,
  label,
  children,
}: {
  id: number;
  slot: number;
  layout: ReturnType<typeof geometry>;
  drop: (id: number, to: number) => void;
  open: () => void;
  label: string;
  children: ReactNode;
}) {
  const { width, height, slots } = layout;
  const { x, y } = slots[slot];
  const dx = useSharedValue(0),
    dy = useSharedValue(0);
  function finish(a: number, b: number) {
    const distances = slots.map((p) => Math.hypot(p.x - x - a, p.y - y - b));
    const to = distances.indexOf(Math.min(...distances));
    if (to !== slot) drop(id, to);
  }
  const pan = usePanGesture({
    minDistance: 8,
    onUpdate: (e) => {
      dx.set(e.translationX);
      dy.set(e.translationY);
    },
    onDeactivate: (e) => {
      if (!e.canceled) scheduleOnRN(finish, e.translationX, e.translationY);
      dx.set(0);
      dy.set(0);
    },
  });
  const tap = useTapGesture({
    maxDistance: 8,
    onActivate: () => {
      scheduleOnRN(open);
    },
  });
  const gesture = useExclusiveGestures(pan, tap);
  const shift = useAnimatedStyle(() => ({
    zIndex: dx.get() || dy.get() ? 9 : 1,
    transform: [{ translateX: dx.get() }, { translateY: dy.get() }],
  }));
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: x - width / 2, top: y - height / 2, width, height },
        shift,
      ]}
    >
      <GestureDetector gesture={gesture}>
        <View
          accessible
          accessibilityRole="button"
          accessibilityLabel={label}
          onAccessibilityTap={open}
          onAccessibilityAction={open}
          accessibilityActions={[{ name: 'activate' }]}
          style={{ width, height, ...center }}
        >
          {children}
        </View>
      </GestureDetector>
    </Animated.View>
  );
}
export function Seating({
  seats,
  players,
  drop,
  open,
  render,
  children,
  effect,
  dealer,
}: {
  dealer?: number;
  seats: number[];
  players: Member[];
  drop: (id: number, to: number) => void;
  open: (id: number) => void;
  render?: (id: number, size: Size) => ReactNode;
  children?: ReactNode;
  effect?: (size: Size) => ReactNode;
}) {
  const [size, measure] = useState<Size>({ w: 0, h: 0 });
  const { t, p } = useDesign();
  const layout = geometry(size, seats.length);
  const radius = p.table === 'Studio' ? 22 : Math.round(size.h / 2);
  return (
    <View
      style={{ flex: 1, ...center }}
      onLayout={(e) => measure({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      <View
        style={{
          position: 'absolute',
          left: '6%',
          right: '6%',
          top: '10%',
          bottom: '10%',
          borderWidth: 6,
          borderColor: p.table === 'Minimal' ? t.edge : t.button,
          borderRadius: radius,
          boxShadow: t.shadow,
          backgroundColor: t.felt,
          overflow: 'hidden',
        }}
      >
        {p.theme === 'Casino' && p.table !== 'Minimal' && (
          <Image
            source={require('../../assets/felt.jpg')}
            style={{ width: '100%', height: '100%', position: 'absolute', opacity: 0.67 }}
          />
        )}
        <View
          style={{
            borderRadius: radius,
            flex: 1,
            borderWidth: 2,
            borderColor: t.shade,
            padding: 7,
          }}
        >
          <View
            style={{
              borderRadius: radius,
              flex: 1,
              borderWidth: p.table === 'Minimal' ? 0 : 1,
              borderColor: t.edge,
            }}
          />
        </View>
      </View>
      {children}
      {size.w > 0 &&
        seats.map((id, i) => (
          <Token
            key={id}
            id={id}
            label={'Seat ' + (i + 1) + ' · ' + players[id].name}
            slot={i}
            drop={drop}
            layout={layout}
            open={() => open(id)}
          >
            {render ? (
              render(id, size)
            ) : (
              <View
                style={[
                  row,
                  {
                    maxWidth: '96%',
                    borderWidth: 1,
                    borderColor: i === dealer ? t.gold : t.edge,
                    padding: 6,
                    borderRadius: t.radius,
                    backgroundColor: t.surface,
                  },
                ]}
              >
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 12,
                    backgroundColor: players[id].color,
                    ...center,
                  }}
                >
                  <T size={12} bold color="#111825">
                    {i + 1}
                  </T>
                </View>
                {i === dealer && (
                  <T color={t.gold} size="micro" bold>
                    D
                  </T>
                )}
                <T one bold style={{ flexShrink: 1 }}>
                  {players[id].name}
                </T>
              </View>
            )}
          </Token>
        ))}
      {size.w > 0 && effect?.(size)}
    </View>
  );
}
