import { View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Crown, Spade, Zap } from '@/components/icons';
import { T } from '@/components/ui';
import { center, row, useDesign } from '@/theme';
import { type State } from '@/engine/model';
import { category } from '@/storage/journal';
import { handTotal } from '@/engine/pots';

export type Moment =
  { kind: 'all-in'; name: string; chips: number } | { kind: 'deal' | 'blinds' | 'win' };

function Burst({ color }: { color: string }) {
  const { p, t, arcade } = useDesign();
  const count = arcade ? 18 : 10;
  return (
    <>
      {[0, 1].map((k) => (
        <Animated.View
          key={'halo' + k}
          style={{
            position: 'absolute',
            height: 52,
            width: 52,
            borderWidth: 2,
            borderRadius: 26,
            borderColor: color,
            opacity: 0,
            animationDuration: 680 * p.intensity,
            animationDelay: k * 120,
            animationName: {
              from: { opacity: 0.9, transform: [{ scale: 0.4 }] },
              to: { opacity: 0, transform: [{ scale: 3.3 }] },
            },
          }}
        />
      ))}
      {p.particles &&
        Array.from({ length: count }, (_, i) => {
          const angle = (2 * Math.PI * i) / count;
          return (
            <Animated.View
              key={i}
              style={{
                position: 'absolute',
                width: 5,
                height: 9,
                borderRadius: 2,
                opacity: 0,
                backgroundColor: i % 2 ? color : t.big,
                animationDelay: 45 * (i % 3),
                animationDuration: 720 * p.intensity,
                animationName: {
                  from: {
                    opacity: 1,
                    transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0deg' }],
                  },
                  '65%': { opacity: 1 },
                  to: {
                    opacity: 0,
                    transform: [
                      { translateX: 136 * Math.cos(angle) },
                      { translateY: 82 * Math.sin(angle) },
                      { rotate: '240deg' },
                    ],
                  },
                },
              }}
            />
          );
        })}
    </>
  );
}

export function TableMoment({
  s,
  moment,
  compact = false,
}: {
  s: State;
  moment: Moment;
  compact?: boolean;
}) {
  const { t, move, p, arcade } = useDesign();
  const allIn = moment.kind === 'all-in';
  const win = moment.kind === 'win';
  const ids = s.result?.won.flatMap((v, i) => (v ? [i] : [])) ?? [];
  const title = win
    ? ids.length === 1
      ? s.players[ids[0]].name + ' won!'
      : ids.length + ' winners'
    : allIn
      ? 'ALL IN'
      : moment.kind === 'blinds'
        ? 'New blinds'
        : 'Hand ' + s.hand;
  const detail = win
    ? ids.length === 1
      ? '+' + handTotal(s) + ' chips' + (category(s, ids[0]) ? ' · ' + category(s, ids[0]) : '')
      : handTotal(s) + ' chips awarded'
    : allIn
      ? moment.name + '  ·  ' + moment.chips
      : 'SB ' + s.small + '    BB ' + s.big;
  const Icon = allIn ? Zap : win ? Crown : Spade;
  return (
    <View style={[center, { width: '100%' }]} pointerEvents="none" testID={'moment-' + moment.kind}>
      {move && (win || allIn) && <Burst color={t.gold} />}
      <Animated.View
        entering={
          move
            ? allIn
              ? ZoomIn.duration(240 * p.intensity)
              : FadeInDown.duration(260 * p.intensity)
            : undefined
        }
        style={[
          center,
          {
            backgroundColor: t.surface,
            borderWidth: 1.5,
            borderColor: t.gold,
            borderRadius: t.radius,
            maxWidth: '99%',
            paddingHorizontal: compact ? 4 : 16,
            paddingVertical: compact ? 3 : 5,
            boxShadow: '0 0 16px ' + t.shade + '70',
          },
        ]}
      >
        <View style={[row, center, { maxWidth: '100%', gap: 5 }]}>
          {!compact && <Icon size={20} color={t.gold} fill={allIn ? t.gold : 'transparent'} />}
          <T
            bold
            title
            one
            size={compact ? 13 : allIn ? (arcade ? 26 : 23) : 18}
            color={t.gold}
            style={{ flexShrink: 1 }}
          >
            {title}
          </T>
        </View>
        {compact && allIn ? (
          <>
            <T one bold size={10} style={{ maxWidth: '100%' }}>
              {moment.name}
            </T>
            <T one bold size={10} style={{ maxWidth: '100%' }}>
              {moment.chips}
            </T>
          </>
        ) : (
          <T
            bold
            size={compact ? 10 : 'small'}
            one={!compact}
            style={{ textAlign: 'center', maxWidth: '100%' }}
          >
            {detail}
          </T>
        )}
      </Animated.View>
    </View>
  );
}
