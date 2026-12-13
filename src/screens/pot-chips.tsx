import { View } from 'react-native';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useDesign } from '@/theme';

// A compact illustration, scaled in big blinds so both small pots and all-ins
// are legible. The exact chip total always appears alongside it.
export function PotChips({
  amount,
  big,
  compact,
}: {
  amount: number;
  big: number;
  compact: boolean;
}) {
  const { t, p, move } = useDesign();
  if (!amount) return null;
  const count = Math.min(30, Math.ceil(3 * Math.log2(1 + amount / big)));
  const stacks = [0, 0, 0, 0, 0];
  // Build up the back row first, then fill the two shorter stacks in front.
  const order = [
    0, 0, 1, 0, 2, 1, 0, 2, 1, 3, 0, 4, 2, 3, 1, 0, 4, 2, 3, 1, 0, 4, 2, 3, 0, 4, 1, 2, 3, 4,
  ];
  for (let i = 0; i < count; i++) stacks[order[i]]++;
  const colors = [t.chip, '#2055ae', '#c28927', '#166651', '#713c97'];
  const offsets = [0, -21, 21, -11, 11];
  const scale = compact ? 0.83 : 1;
  return (
    <View testID="pot-chips" style={{ width: 74 * scale, height: 48 * scale }}>
      {stacks.map((height, i) => {
        if (!height) return null;
        const color = colors[i];
        return (
          <Animated.View
            key={i}
            entering={move ? FadeInUp.duration(190) : undefined}
            style={{
              position: 'absolute',
              bottom: (i >= 3 ? 0 : i === 0 ? 9 : 6) * scale,
              left: (22 + offsets[i]) * scale,
            }}
          >
            <Svg
              width={30 * scale}
              height={(16 + height * 3) * scale}
              viewBox={'0 0 30 ' + (16 + height * 3)}
            >
              <Ellipse cx="15" cy={height * 3 + 9} rx="15" ry="6" fill="#051014" opacity={0.38} />
              {Array.from({ length: height }, (_, k) => (
                <G key={k} transform={'translate(0 ' + (height - k - 1) * 3 + ')'}>
                  <Path
                    d="M1 7 Q15 18 29 7 V10 C29 18.5 1 18.5 1 10 Z"
                    fill={color}
                    stroke="#21152a"
                    strokeWidth={0.8}
                  />
                  {p.chips === 'Striped' && (
                    <Path d="M3 10v3m6-1v3m12-3v3m6-5v3" stroke="#fff1cd" strokeWidth={2.2} />
                  )}
                </G>
              ))}
              <Ellipse
                cx="15"
                cy="7"
                rx="14"
                ry="6.4"
                fill={color}
                stroke="#3b241d"
                strokeWidth={0.8}
              />
              <Ellipse
                cx="15"
                cy="7"
                rx="12.2"
                ry="5.2"
                fill="none"
                stroke="#fff1cd"
                strokeWidth={p.chips === 'Striped' ? 2.5 : 1}
                strokeDasharray={p.chips === 'Striped' ? '4 3.2' : undefined}
              />
              <Ellipse
                cx="15"
                cy="7"
                rx="8.2"
                ry="3.6"
                fill="none"
                stroke="#fff1cd"
                strokeWidth={0.8}
              />
              <Path d="M15 4.7l4 2.3-4 2.3-4-2.3z" fill="#fff1cd" />
            </Svg>
          </Animated.View>
        );
      })}
    </View>
  );
}
