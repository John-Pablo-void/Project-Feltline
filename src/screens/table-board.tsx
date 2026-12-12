import { View, Pressable } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Club, Diamond, Spade, Play } from '@/components/icons';
import { geometry, Seating, type Size } from '@/components/seating';
import { T } from '@/components/ui';
import { type State, board } from '@/engine/model';
import { status } from '@/engine/game';
import { handTotal, pots } from '@/engine/pots';
import { center, row, useDesign } from '@/theme';
import { TableMoment, type Moment } from './table-moment';

function Chip({ color, large = false }: { color?: string; large?: boolean }) {
  const { t, p } = useDesign(),
    d = large ? 23 : 16;
  return (
    <View
      style={[
        center,
        {
          width: d,
          height: d * 0.65,
          borderWidth: 2,
          borderRadius: d,
          borderColor: p.chips === 'Striped' ? '#ffebc8' : t.gold,
          borderStyle: p.chips === 'Striped' ? 'dashed' : 'solid',
          backgroundColor: color ?? t.chip,
          boxShadow: '0 2px 0 #120e1d',
        },
      ]}
    >
      <View
        style={{
          width: d * 0.5,
          height: d * 0.27,
          borderRadius: d,
          borderWidth: 1,
          borderColor: '#fff4db',
        }}
      />
    </View>
  );
}
function Card({ small = false, muted = false }: { small?: boolean; muted?: boolean }) {
  const { t, p } = useDesign(),
    Icon = p.cards === 'Diamond' ? Diamond : p.cards === 'Club' ? Club : Spade;
  return (
    <View
      style={[
        center,
        {
          height: small ? 20 : 30,
          width: small ? 14 : 21,
          borderRadius: 3,
          borderWidth: 1,
          borderColor: t.ink,
          backgroundColor: muted ? t.edge : t.card,
        },
      ]}
    >
      <Icon size={small ? 9 : 13} color="#ffecbd" />
    </View>
  );
}
function Badge({ s, id, size }: { s: State; id: number; size: Size }) {
  const { t, p, move, arcade } = useDesign();
  const q = s.players[id],
    won = s.result?.won[id] ?? 0,
    active = id === s.actor,
    highlight = active || !!won,
    fold = q.fold,
    out = status(s, id) === 'Out';
  if (out && !p.out) return null;
  const color = out ? t.edge : q.color,
    compact = size.h < 240;
  const d = compact ? (active ? 21 : 17) : active ? 25 : 20;
  const count = Math.min(6, Math.ceil((q.stack * 4) / s.rules.stack));
  const blind = id === s.bb ? 'BB' : id === s.sb ? 'SB' : '';
  const tag = won
    ? '+' + won + ' WON'
    : out
      ? 'OUT'
      : fold
        ? 'FOLD'
        : !q.stack
          ? 'ALL-IN'
          : active
            ? 'TURN'
            : !s.result && q.street
              ? 'In ' + q.street
              : '';
  return (
    <View
      style={[
        center,
        {
          width: '98%',
          maxHeight: '100%',
          backgroundColor: t.surface,
          borderWidth: highlight ? 2 : 1,
          borderColor: highlight ? t.gold : t.edge,
          borderRadius: t.radius,
          boxShadow: highlight ? '0 0 11px ' + t.shade : t.shadow,
          paddingHorizontal: 3,
          paddingVertical: compact ? 1 : 4,
          opacity: out ? 0.78 : 1,
        },
      ]}
    >
      <View style={[row, { gap: compact ? 2 : 4, maxWidth: '100%' }]}>
        <View
          style={[
            center,
            {
              width: d,
              height: d,
              borderWidth: highlight ? 2 : 1,
              borderRadius: d,
              borderColor: highlight ? t.gold : t.muted,
              backgroundColor: color,
            },
          ]}
        >
          {active ? (
            <Play size={14} color="#10131c" fill="#10131c" />
          ) : (
            <T size={12} bold color={out ? t.ink : '#10131c'}>
              {out ? '×' : fold ? '╱' : p.accessible || !p.names ? id + 1 : ''}
            </T>
          )}
        </View>
        <View style={{ flexShrink: 1 }}>
          {(p.names || highlight || out || (!p.counts && !p.hands && !p.stacks)) && (
            <T
              one
              size={compact ? (active ? 13 : 12) : active ? 15 : 13}
              bold
              color={highlight ? t.gold : t.ink}
            >
              {q.name}
            </T>
          )}
          {p.counts && (
            <T one size="micro">
              {q.stack}
            </T>
          )}
        </View>
        {p.stacks && count > 0 && (
          <View style={{ height: 25, width: 16 }}>
            {Array.from({ length: count }, (_, i) => (
              <View key={i} style={{ position: 'absolute', bottom: i * 3 }}>
                <Chip color={arcade ? color : undefined} />
              </View>
            ))}
          </View>
        )}
        {p.hands && !out && (!fold || p.folded) && (
          <Animated.View
            key={s.hand}
            entering={move ? FadeInDown.delay(id * 32).duration(260) : undefined}
            style={{ flexDirection: 'row', transform: [{ rotate: fold ? '38deg' : '-9deg' }] }}
          >
            <Card small muted={fold} />
            <View style={{ marginLeft: -8, transform: [{ rotate: '15deg' }] }}>
              <Card small muted={fold} />
            </View>
          </Animated.View>
        )}
      </View>
      {(!!tag || !!blind || s.dealer === id) && (
        <View style={[row, { gap: 4 }]}>
          {id === s.dealer && (
            <T bold size={10} color={t.gold}>
              D
            </T>
          )}
          {!!blind && (
            <View
              style={{
                borderRadius: 10,
                paddingHorizontal: 5,
                borderWidth: arcade ? 1 : 0,
                borderColor: t.ink,
                backgroundColor: blind === 'SB' ? t.small : t.big,
              }}
            >
              <T size={10} bold color="#151528">
                {blind}
              </T>
            </View>
          )}
          {!!tag && (
            <T one bold size={10} style={{ flexShrink: 1 }} color={fold ? t.danger : t.gold}>
              {tag}
            </T>
          )}
        </View>
      )}
    </View>
  );
}
export type Flight = { key: number; ids: number[]; out: boolean };
function Transfer({ flight, size, s }: { flight: Flight; size: Size; s: State }) {
  const { p } = useDesign();
  const { slots } = geometry(size, s.seats.length);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', inset: 0, zIndex: 15 }}>
      {flight.ids.map((id, i) => {
        const pt = slots[s.seats.indexOf(id)];
        const at = (k: number, lift = 0) => ({
          transform: [
            { translateX: (pt.x - size.w / 2) * k },
            { translateY: (pt.y - size.h / 2) * k - lift },
          ],
        });
        return (
          <Animated.View
            testID="transfer"
            key={id}
            style={{
              position: 'absolute',
              left: size.w / 2 - 12,
              top: size.h / 2 - 12,
              opacity: 0,
              animationDelay: flight.out ? (90 + 18 * i) * p.intensity : 0,
              animationDuration: (flight.out ? 480 : 380) * p.intensity,
              animationFillMode: 'forwards',
              animationName: {
                from: { ...at(flight.out ? 0 : 1), opacity: 1 },
                '50%': { ...at(0.5, 24), opacity: 1 },
                '85%': { opacity: 1 },
                to: { ...at(flight.out ? 1 : 0), opacity: 0 },
              },
            }}
          >
            <Chip large />
            <Chip large />
          </Animated.View>
        );
      })}
    </View>
  );
}
export function TableBoard({
  s,
  drop,
  open,
  inspect,
  flight,
  moment,
  momentKey,
}: {
  s: State;
  drop: (id: number, to: number) => void;
  open: (id: number) => void;
  inspect: () => void;
  flight?: Flight;
  moment?: Moment;
  momentKey: number;
}) {
  const { t, move } = useDesign();
  const { list, excess } = pots(s);
  return (
    <Seating
      seats={s.seats}
      players={s.players}
      open={open}
      drop={drop}
      render={(id, size) => <Badge s={s} size={size} id={id} />}
      effect={(size) =>
        move && flight ? <Transfer key={flight.key} flight={flight} size={size} s={s} /> : null
      }
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Pot details"
        onPress={inspect}
        style={[center, { width: '48%', maxHeight: '42%', gap: 4, zIndex: moment ? 16 : 0 }]}
      >
        {moment ? (
          <TableMoment s={s} moment={moment} key={momentKey} />
        ) : (
          <>
            <View style={[row, { gap: 6 }]}>
              <Chip large />
              <T one bold color={t.gold} size="lead" style={{ flexShrink: 1 }}>
                {s.result ? 'Won' : 'Pot'} {handTotal(s)}
              </T>
              <T one size="micro" style={{ flexShrink: 1 }}>
                Main {list[0]?.amount ?? 0}
                {list.length > 1 ? ' + ' + (list.length - 1) + ' side' : ''}
                {excess ? ' · ' + excess.amount + ' open' : ''}
              </T>
            </View>
            <View style={[row, { gap: 5 }]}>
              {Array.from({ length: 5 }, (_, i) =>
                i < board[s.stage] ? (
                  <Animated.View
                    key={'revealed' + i}
                    entering={move ? FadeInDown.duration(230).delay(i < 3 ? i * 80 : 0) : undefined}
                  >
                    <Card />
                  </Animated.View>
                ) : (
                  <View
                    key={i}
                    style={{
                      height: 30,
                      width: 21,
                      borderRadius: 4,
                      borderColor: t.muted,
                      opacity: 0.6,
                      borderStyle: 'dashed',
                      borderWidth: 1,
                    }}
                  />
                ),
              )}
              <T one size="small" bold>
                {board[s.stage]} / 5
              </T>
            </View>
          </>
        )}
      </Pressable>
    </Seating>
  );
}
