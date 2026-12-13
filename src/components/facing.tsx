import { useEffect, useState, type ReactNode } from 'react';
import { type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { center, useDesign } from '@/theme';

// Transform the contents only. Seat gestures and the pot's hit target stay in table space.
export function Facing({
  angle,
  children,
  style,
  testID,
  fitHeight,
}: {
  angle: number;
  children: ReactNode;
  style?: ViewStyle;
  testID?: string;
  fitHeight?: number;
}) {
  const { move, p } = useDesign();
  const turn = useSharedValue(angle);
  useEffect(() => {
    const target = angle + 360 * Math.round((turn.get() - angle) / 360);
    turn.set(move ? withTiming(target, { duration: 270 * p.intensity }) : target);
  }, [angle, move, p.intensity, turn]);
  const [size, measure] = useState({ width: 0, height: 0 });
  // Fit the projected height during the entire turn, including long call amounts.
  const rotation = useAnimatedStyle(() => {
    const degrees = turn.get();
    const radians = (degrees * Math.PI) / 180;
    const projected =
      size.width * Math.abs(Math.sin(radians)) + size.height * Math.abs(Math.cos(radians));
    const scale = fitHeight && projected > fitHeight ? fitHeight / projected : 1;
    return { transform: [{ rotate: degrees + 'deg' }, { scale }] };
  });
  return (
    <Animated.View
      testID={testID}
      style={[center, style, rotation]}
      onLayout={
        fitHeight
          ? (event) => {
              const { width, height } = event.nativeEvent.layout;
              measure((old) =>
                old.width === width && old.height === height ? old : { width, height },
              );
            }
          : undefined
      }
    >
      {children}
    </Animated.View>
  );
}
