import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Path, Circle, Ellipse, Text as Letter } from 'react-native-svg';
import { useDesign, center } from '@/theme';
import { T } from './ui';
import { geometry } from './table-layout';

// Decorative previews use the active palette. Only the little paper cards keep
// their own ink colours, just like cards at showdown.
function Art({ box, children }: { box: string; children: ReactNode }) {
  return (
    <View
      style={{ width: '100%', height: '100%' }}
      pointerEvents="none"
      aria-hidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width="100%" height="100%" viewBox={box}>
        {children}
      </Svg>
    </View>
  );
}
const pips = {
  spade:
    'M0 -11 C-3 -7 -10 -3 -10 2 A5.6 5.6 0 0 0 -1 6 L-4 11 H4 L1 6 A5.6 5.6 0 0 0 10 2 C10 -3 3 -7 0 -11Z',
  heart: 'M0 10 C-17 -2 -8 -15 0 -7 C8 -15 17 -2 0 10Z',
  diamond: 'M0 -11 L8 0 0 11 -8 0Z',
  club: 'M-1 6 A5.8 5.8 0 1 1 -4 -3 A5.8 5.8 0 1 1 4 -3 A5.8 5.8 0 1 1 1 6 L4 11 H-4Z',
};
function Paper({
  rank,
  suit = 'spade',
  at,
}: {
  rank: string;
  suit?: keyof typeof pips;
  at: string;
}) {
  const ink = suit === 'heart' || suit === 'diamond' ? '#bc313e' : '#142637';
  return (
    <G transform={at}>
      <Rect x={-23} y={-30} width={48} height={67} rx={5} fill="#090518" opacity={0.28} />
      <Rect x={-24} y={-33} width={48} height={66} rx={5} fill="#fff9e8" stroke="#cfb88e" />
      <Letter x={-14} y={-16} fill={ink} fontFamily="Bold" fontSize={15} textAnchor="middle">
        {rank}
      </Letter>
      <Path d={pips[suit]} fill={ink} transform="translate(-14 -9) scale(.38)" />
      <Path d={pips[suit]} fill={ink} transform="translate(2 5) scale(1.05)" />
    </G>
  );
}
function Stack({ x, y, amount, color }: { x: number; y: number; amount: number; color: string }) {
  const { p } = useDesign();
  return (
    <G x={x} y={y}>
      <Ellipse cx={1} cy={5} rx={20} ry={8} fill="#071125" opacity={0.3} />
      {Array.from({ length: amount }, (_, i) => (
        <G key={i} y={-5 * i}>
          <Ellipse cy={3} rx={18} ry={7.8} fill="#11192c" />
          <Ellipse cy={2} rx={18} ry={7.6} fill={color} />
          <Ellipse
            rx={17.2}
            ry={7.4}
            fill={color}
            stroke="#fff1cd"
            strokeWidth={2}
            strokeDasharray={p.chips === 'Striped' ? '5 5' : undefined}
          />
        </G>
      ))}
      <Ellipse cy={-5 * (amount - 1)} rx={11} ry={4.5} stroke="#fff1cd" fill="none" />
    </G>
  );
}
function Sparkles() {
  const { t } = useDesign();
  return (
    <G fill={t.gold}>
      {[
        [26, 49, 1],
        [176, 19, 0.78],
        [191, 44, 0.39],
        [46, 19, 0.48],
        [180, 102, 0.64],
        [18, 87, 0.43],
      ].map(([x, y, s]) => (
        <Path
          key={x}
          transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}
          d="M0 -9 Q1 -1 7 0 Q1 1 0 9 Q-1 1 -7 0 Q-1 -1 0 -9Z"
        />
      ))}
    </G>
  );
}
export function RoyalFan() {
  return (
    <Art box="0 0 220 124">
      <Sparkles />
      {['10', 'J', 'Q', 'K', 'A'].map((rank, i) => (
        <Paper
          key={rank}
          rank={rank}
          at={'rotate(' + ((i - 2) * 19 + ' 110 155) translate(110 49)')}
        />
      ))}
    </Art>
  );
}

export function SampleTable() {
  const { t, p } = useDesign();
  const corners = p.table === 'Studio' ? 24 : 82;
  const symbol = p.cards === 'Diamond' ? 'diamond' : p.cards === 'Club' ? 'club' : 'spade';
  return (
    <Art box="0 0 380 210">
      <Rect x={12} y={25} width={356} height={164} rx={corners} fill="#0b0816" opacity={0.3} />
      <Rect
        x={12}
        y={18}
        width={356}
        height={164}
        rx={corners}
        fill={t.button}
        stroke={t.edge}
        strokeWidth={2}
      />
      <Rect
        x={20}
        y={26}
        width={340}
        height={148}
        rx={corners - 8}
        fill={t.felt}
        stroke={t.gold}
        strokeWidth={p.table === 'Minimal' ? 0 : 2}
      />
      <Rect
        x={34}
        y={40}
        width={312}
        height={120}
        rx={Math.max(14, corners - 22)}
        fill="none"
        stroke={t.gold}
        strokeOpacity={0.38}
      />
      <Paper rank="A" at="translate(145 96) scale(.83)" />
      <Paper rank="K" suit="heart" at="translate(190 96) scale(.83)" />
      <Paper rank="Q" suit="club" at="translate(235 96) scale(.83)" />
      <Stack x={80} y={105} amount={5} color={t.chip} />
      <Stack x={97} y={117} amount={3} color="#1769b1" />
      <Stack x={297} y={112} amount={4} color={t.chip} />
      {[-1, 1].map((n) => (
        <G key={n} transform={'translate(' + (190 + n * 17) + ' 171) rotate(' + n * 11 + ')'}>
          <Rect
            x={-20}
            y={-28}
            width={40}
            height={56}
            rx={4}
            stroke="#fffae8"
            strokeWidth={3}
            fill={t.card}
          />
          <Rect x={-15} y={-23} width={30} height={46} rx={2} stroke="#fffae8" fill="none" />
          <Path d={pips[symbol]} fill="#fff8d9" />
        </G>
      ))}
    </Art>
  );
}

export type Role = 'host' | 'join' | 'watch';
export function RoomArt({ role }: { role: Role }) {
  const { t } = useDesign();
  return (
    <Art box="0 0 210 132">
      <Ellipse cx={105} cy={115} rx={72} ry={8} fill="#090714" opacity={0.23} />
      <Circle cx={105} cy={65} r={58} fill={t.gold} opacity={0.08} />
      <Sparkles />
      {role === 'host' ? (
        <>
          <Paper rank="A" suit="heart" at="translate(83 69) rotate(-17) scale(1.15)" />
          <Paper rank="A" at="translate(121 66) rotate(12) scale(1.2)" />
          <Path
            d="M74 20 L69 5 80 11 87 1 94 11 105 5 100 20Z M75 23 H99 V26 H75Z"
            fill={t.gold}
            transform="rotate(-13 87 17)"
          />
          <Stack x={144} y={108} amount={7} color={t.chip} />
          <Stack x={120} y={115} amount={3} color="#276a9e" />
        </>
      ) : role === 'join' ? (
        <>
          <G transform="translate(114 63) rotate(10)">
            <Rect
              x={-34}
              y={-54}
              width={68}
              height={108}
              rx={10}
              stroke={t.gold}
              strokeWidth={3}
              fill={t.bg}
            />
            <Rect x={-28} y={-44} width={56} height={87} rx={6} fill="#fffae8" />
            <Rect x={-9} y={-50} width={18} height={3} rx={1.5} fill={t.gold} />
            <Path d={pips.heart} transform="translate(0 -14) scale(1.45)" fill="#b33345" />
            {[-15, 0, 15].map((x) => (
              <Rect key={x} x={x - 5} y={11} rx={2} width={10} height={13} fill="#182737" />
            ))}
            <Path d="M-8 48H8" stroke={t.gold} strokeWidth={2} />
          </G>
          <Stack x={70} y={108} amount={5} color={t.chip} />
          <Path
            d="M40 43 Q56 26 72 43 M46 50 Q56 40 66 50 M55 57 H57"
            fill="none"
            stroke={t.gold}
            strokeWidth={5}
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <Path d="M94 90L90 110H120L116 90ZM76 110H134V115H76Z" fill={t.gold} />
          <Rect
            x={36}
            y={22}
            width={138}
            height={77}
            rx={7}
            fill={t.bg}
            stroke={t.gold}
            strokeWidth={3}
          />
          <Rect x={42} y={28} width={126} height={62} rx={3} fill={t.felt} />
          <Paper rank="A" at="translate(78 59) scale(.51)" />
          <Paper rank="K" suit="heart" at="translate(105 59) scale(.51)" />
          <Paper rank="Q" at="translate(132 59) scale(.51)" />
        </>
      )}
    </Art>
  );
}

export function SeatMap({ colors, sides }: { colors: string[]; sides?: number[] }) {
  const { t } = useDesign();
  const { slots } = geometry({ w: 138, h: 88 }, sides ? 4 : colors.length);
  return (
    <Art box="0 0 138 88">
      <Rect
        x={10}
        y={10}
        width={118}
        height={68}
        rx={34}
        stroke={t.edge}
        strokeWidth={3}
        fill={t.felt}
      />
      <Rect
        x={17}
        y={17}
        width={104}
        height={54}
        rx={27}
        stroke={t.gold}
        strokeOpacity={0.65}
        fill="none"
      />
      <Path d={pips.spade} transform="translate(69 44) scale(1.2)" fill={t.gold} />
      {colors.map((c, i) => {
        const { x, y } = slots[sides?.[i] ?? i];
        return <Circle key={i} cx={x} cy={y} r={7.5} fill={c} stroke={t.bg} strokeWidth={2} />;
      })}
    </Art>
  );
}

export function Token({ size, color, avatar }: { size: number; color: string; avatar: string }) {
  const { t } = useDesign();
  return (
    <View style={[center, { width: size, height: size }]}>
      <Art box="0 0 100 100">
        <Circle cx={50} cy={50} r={48} fill={color} stroke={t.edge} />
        <Circle
          cx={50}
          cy={50}
          r={42}
          fill="none"
          stroke="#fff6dc"
          strokeWidth={8}
          strokeDasharray="9 13"
        />
        <Circle cx={50} cy={50} r={33} fill={t.bg} stroke="#fff6dc" strokeWidth={1.4} />
      </Art>
      <T color={t.ink} style={{ position: 'absolute', fontSize: size * 0.39 }}>
        {avatar}
      </T>
    </View>
  );
}
