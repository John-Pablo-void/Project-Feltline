import { useEffect, type ReactNode } from 'react';
import { type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { center, useDesign } from '@/theme';

// Transform the contents only. Seat gestures and the pot's hit target stay in table space.
export function Facing({
  angle,
  children,
  style,
  testID,
}: {
  angle: number;
  children: ReactNode;
  style?: ViewStyle;
  testID?: string;
}) {
  const { move, p } = useDesign();
  const turn = useSharedValue(angle);
  useEffect(() => {
    const target = angle + 360 * Math.round((turn.get() - angle) / 360);
    turn.set(move ? withTiming(target, { duration: 270 * p.intensity }) : target);
  }, [angle, move, p.intensity, turn]);
  const rotation = useAnimatedStyle(() => ({ transform: [{ rotate: turn.get() + 'deg' }] }));
  return (
    <Animated.View testID={testID} style={[center, style, rotation]}>
      {children}
    </Animated.View>
  );
}
