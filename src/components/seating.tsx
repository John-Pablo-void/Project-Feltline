import { useState, type ReactNode } from 'react';
import { View, Image } from 'react-native';
import {
  GestureDetector,
  usePanGesture,
  useTapGesture,
  useExclusiveGestures,
} from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useDesign, center, row } from '@/theme';
import { sideNames, sidesOf, type Member } from '@/engine/model';
import { T, Button } from './ui';
import { geometry, type Size } from './table-layout';

export type DropSeat = (id: number, slot: number, side?: number) => void;
function target(drop: DropSeat, id: number, slot: number, positions: number[], side: number) {
  const occupied = positions.indexOf(side);
  if (occupied === -1) drop(id, slot, side);
  else if (occupied !== slot) drop(id, occupied);
}

export function SideChoices({
  id,
  seats,
  sides,
  drop,
}: {
  id: number;
  seats: number[];
  sides?: number[];
  drop: DropSeat;
}) {
  const positions = sidesOf(seats.length, sides);
  const slot = seats.indexOf(id);
  if (!positions || slot < 0) return null;
  return (
    <View style={{ gap: 6 }}>
      <T size="small">Move to a side or swap with its player</T>
      <View style={[row, { gap: 5, flexWrap: 'wrap' }]}>
        {sideNames.map((name, i) => (
          <Button
            key={name}
            small
            label={name}
            primary={positions[slot] === i}
            style={{ flexGrow: 1 }}
            on={() => target(drop, id, slot, positions, i)}
          />
        ))}
      </View>
    </View>
  );
}
function Token({
  id,
  slot,
  layout,
  drop,
  open,
  label,
  dragging,
  children,
}: {
  id: number;
  slot: number;
  layout: ReturnType<typeof geometry>;
  drop?: (id: number, to: number) => void;
  open: () => void;
  label: string;
  dragging: SharedValue<boolean>;
  children: ReactNode;
}) {
  const { width, height, slots } = layout;
  const { x, y } = slots[slot];
  const dx = useSharedValue(0),
    dy = useSharedValue(0);
  function finish(a: number, b: number) {
    const distances = slots.map((p) => Math.hypot(p.x - x - a, p.y - y - b));
    const to = distances.indexOf(Math.min(...distances));
    if (to !== slot) drop?.(id, to);
  }
  const pan = usePanGesture({
    enabled: !!drop,
    minDistance: 8,
    onActivate: () => {
      dragging.set(true);
    },
    onUpdate: (e) => {
      dx.set(e.translationX);
      dy.set(e.translationY);
    },
    onDeactivate: (e) => {
      dragging.set(false);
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
export type TableSize = Size & { seatHeight: number };
export function Seating({
  seats,
  sides,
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
  sides?: number[];
  players: Member[];
  drop?: DropSeat;
  open: (id: number) => void;
  render?: (id: number, size: TableSize) => ReactNode;
  children?: ReactNode | ((size: TableSize) => ReactNode);
  effect?: (size: Size, slots: ReturnType<typeof geometry>['slots']) => ReactNode;
}) {
  const [size, measure] = useState<Size>({ w: 0, h: 0 });
  const { t, p } = useDesign();
  const positions = sidesOf(seats.length, sides);
  const dragging = useSharedValue(false);
  const targetStyle = useAnimatedStyle(() => ({ opacity: dragging.get() ? 1 : 0 }));
  const layout = geometry(size, positions ? 4 : seats.length, p.facePlayer && !!render);
  const table = { ...size, seatHeight: layout.height };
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
      {typeof children === 'function' ? size.w > 0 && children(table) : children}
      {size.w > 0 &&
        positions &&
        drop &&
        layout.slots.map(({ x, y }, side) =>
          positions.includes(side) ? null : (
            <Animated.View
              key={side}
              pointerEvents="none"
              testID={'empty-' + sideNames[side]}
              aria-hidden={!!effect}
              style={[
                center,
                effect ? targetStyle : undefined,
                {
                  position: 'absolute',
                  left: x - layout.width * 0.42,
                  top: y - 16,
                  width: layout.width * 0.84,
                  height: 32,
                  borderWidth: 1,
                  borderStyle: 'dashed',
                  borderColor: t.gold,
                  borderRadius: t.radius,
                  backgroundColor: t.surface,
                },
              ]}
            >
              <T color={t.gold} bold size="small">
                {sideNames[side]}
              </T>
            </Animated.View>
          ),
        )}
      {size.w > 0 &&
        seats.map((id, i) => (
          <Token
            key={id}
            id={id}
            label={'Seat ' + (i + 1) + ' · ' + players[id].name}
            slot={positions?.[i] ?? i}
            drop={positions && drop ? (id, side) => target(drop, id, i, positions, side) : drop}
            dragging={dragging}
            layout={
              positions && positions[i] % 2 === 0
                ? { ...layout, width: Math.min(210, size.w * 0.4) }
                : layout
            }
            open={() => open(id)}
          >
            {render ? (
              render(id, table)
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
      {size.w > 0 &&
        effect?.(size, positions ? positions.map((pos) => layout.slots[pos]) : layout.slots)}
    </View>
  );
}
