import { View, Pressable } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Club, Diamond, Spade, Play } from '@/components/icons';
import { Seating, type TableSize } from '@/components/seating';
import { type geometry, labelWidth, type Size } from '@/components/table-layout';
import { Facing } from '@/components/facing';
import { PotChips } from './pot-chips';
import { T } from '@/components/ui';
import { holeCount, suits } from '@/engine/cards';
import { isDraw, stageName } from '@/engine/schedule';
import { type State, board } from '@/engine/model';
import { signed } from '@/storage/statistics';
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
function Badge({ s, id, size, angle }: { s: State; id: number; size: TableSize; angle: number }) {
  const { t, p, move, arcade } = useDesign();
  const q = s.players[id],
    won = s.result?.won[id] ?? 0,
    active = id === s.actor,
    highlight = active || !!won,
    fold = q.fold,
    out = status(s, id) === 'Out';
  const settled = !!s.result && !q.out;
  const delta = s.result?.delta[id] ?? 0;
  if (out && !p.out && !settled) return null;
  const color = out && !settled ? t.edge : q.color,
    compact = size.h < 240;
  const d = compact ? (active ? 21 : 17) : active ? 25 : 20;
  const tight = s.players.length < 4 && size.w < 680;
  const count = Math.min(6, Math.ceil((q.stack * 4) / s.rules.stack));
  const blind = s.result ? '' : id === s.bb ? 'BB' : id === s.sb ? 'SB' : '';
  const preflop = !!blind && s.stage === 0;
  const dealer = id === s.dealer && !s.result;
  const tag =
    q.away && q.stack
      ? 'AWAY'
      : q.out && q.stack
        ? 'NEXT'
        : settled && !won
          ? out
            ? 'OUT'
            : ''
          : won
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
  const height = size.seatHeight;
  const tilted = angle % 180 !== 0;
  const label = labelWidth(angle, height - 5, 41 * p.font * (p.large ? 1.18 : 1), 88);
  const condensed = (tilted && label < 70) || (tight && preflop);
  return (
    <View
      style={[
        row,
        center,
        {
          width: '98%',
          height: p.facePlayer ? Math.min(95, height - 3) : undefined,
          maxHeight: '100%',
          backgroundColor: t.surface,
          borderWidth: highlight ? 2 : 1,
          borderColor: highlight ? t.gold : t.edge,
          borderRadius: t.radius,
          boxShadow: highlight ? '0 0 11px ' + t.shade : t.shadow,
          paddingHorizontal: compact ? 3 : 6,
          paddingVertical: compact ? 1 : 4,
          gap: compact ? 3 : 5,
          opacity: out && !settled ? 0.78 : 1,
        },
      ]}
    >
      <Facing
        angle={angle}
        style={{
          width: d,
          height: d,
          borderWidth: highlight ? 2 : 1,
          borderRadius: d,
          borderColor: highlight ? t.gold : t.muted,
          backgroundColor: color,
        }}
      >
        {active ? (
          <Play size={14} color="#10131c" fill="#10131c" />
        ) : (
          <T size={12} bold color={out ? t.ink : '#10131c'}>
            {out ? '×' : fold ? '╱' : p.accessible || !p.names ? id + 1 : ''}
          </T>
        )}
      </Facing>
      <View style={{ flex: 1, ...center }}>
        <Facing
          angle={angle}
          testID={'seat-text-' + id}
          fitHeight={tilted ? height - 6 : undefined}
          style={{ width: tilted ? Math.max(50, label) : '100%' }}
        >
          {(settled || p.names || highlight || out || (!p.counts && !p.hands && !p.stacks)) && (
            <View style={[row, { gap: 4, maxWidth: '100%' }]}>
              <T
                one
                size={
                  condensed || (settled && compact)
                    ? 11
                    : compact
                      ? active
                        ? 13
                        : 12
                      : active
                        ? 15
                        : 13
                }
                bold
                color={highlight ? t.gold : t.ink}
                style={{ flexShrink: 1 }}
              >
                {q.name}
              </T>
              {settled && (
                <View testID={'net-' + id}>
                  <T
                    bold
                    size={compact ? 12 : 14}
                    color={delta < 0 ? t.danger : delta > 0 ? t.gold : t.muted}
                  >
                    {delta ? signed(delta) : '±0'}
                  </T>
                </View>
              )}
            </View>
          )}
          {(settled || p.counts) && (
            <T one size={condensed ? 10 : 'micro'} style={{ maxWidth: '100%' }}>
              {q.stack}
            </T>
          )}
          {(!!tag || !!blind || dealer) && (
            <View style={[row, { gap: condensed ? 2 : 4, maxWidth: '100%' }]}>
              {dealer && (
                <T bold size={condensed ? 9 : 10} color={t.gold}>
                  D
                </T>
              )}
              {!!blind && (
                <View
                  style={{
                    borderRadius: 10,
                    paddingHorizontal: preflop ? (condensed ? 4 : 7) : condensed ? 2 : 4,
                    paddingVertical: preflop && !compact ? 1 : 0,
                    borderWidth: arcade || preflop ? 1 : 0,
                    borderColor: t.ink,
                    backgroundColor: blind === 'SB' ? t.small : t.big,
                  }}
                >
                  <T
                    size={preflop ? (condensed ? 12 : compact ? 13 : 15) : condensed ? 9 : 10}
                    bold
                    color="#151528"
                  >
                    {blind}
                  </T>
                </View>
              )}
              {!!tag && (
                <T
                  one
                  bold
                  size={condensed ? 9 : 10}
                  style={{ flexShrink: 1 }}
                  color={fold ? t.danger : t.gold}
                >
                  {tag}
                </T>
              )}
            </View>
          )}
        </Facing>
      </View>
      {!settled && (
        <View style={[center, { flexDirection: tight ? 'column' : 'row', gap: tight ? 2 : 4 }]}>
          {p.stacks && count > 0 && (
            <View style={{ height: 25, width: 16 }}>
              {Array.from({ length: count }, (_, i) => (
                <View key={i} style={{ position: 'absolute', bottom: i * 3 }}>
                  <Chip color={arcade ? color : undefined} />
                </View>
              ))}
            </View>
          )}
          {p.hands && !out && !q.out && !q.away && (!fold || p.folded) && (
            <Animated.View
              key={s.hand}
              entering={move ? FadeInDown.delay(id * 32).duration(260) : undefined}
              style={{ flexDirection: 'row', transform: [{ rotate: fold ? '38deg' : '-9deg' }] }}
            >
              <Card small muted={fold} />
              <View style={{ marginLeft: -8, transform: [{ rotate: '15deg' }] }}>
                <Card small muted={fold} />
              </View>
              {holeCount(s.rules.variant) > 2 && (
                <T
                  bold
                  size="micro"
                  style={
                    tight
                      ? {
                          position: 'absolute',
                          right: -4,
                          bottom: -3,
                          paddingHorizontal: 1,
                          backgroundColor: t.surface,
                          borderRadius: 4,
                        }
                      : undefined
                  }
                >
                  ×{holeCount(s.rules.variant)}
                </T>
              )}
            </Animated.View>
          )}
        </View>
      )}
    </View>
  );
}
export type Flight = { key: number; ids: number[]; out: boolean };
function Transfer({
  flight,
  size,
  s,
  slots,
}: {
  flight: Flight;
  size: Size;
  s: State;
  slots: ReturnType<typeof geometry>['slots'];
}) {
  const { p } = useDesign();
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
  known,
  angle,
  drop,
  open,
  inspect,
  flight,
  moment,
  momentKey,
}: {
  s: State;
  known?: string[];
  angle: number;
  drop?: (id: number, to: number, side?: number) => void;
  open: (id: number) => void;
  inspect: () => void;
  flight?: Flight;
  moment?: Moment;
  momentKey: number;
}) {
  const { move } = useDesign();
  return (
    <Seating
      seats={s.seats}
      sides={s.sides}
      players={s.players}
      open={open}
      drop={drop}
      render={(id, size) => <Badge s={s} size={size} id={id} angle={angle} />}
      effect={(size, slots) =>
        move && flight ? (
          <Transfer key={flight.key} flight={flight} size={size} s={s} slots={slots} />
        ) : null
      }
    >
      {(size) => (
        <TableCenter
          known={known}
          s={s}
          angle={angle}
          size={size}
          moment={moment}
          momentKey={momentKey}
          inspect={inspect}
        />
      )}
    </Seating>
  );
}

function TableCenter({
  s,
  known,
  angle,
  size,
  moment,
  momentKey,
  inspect,
}: {
  s: State;
  known?: string[];
  angle: number;
  size: TableSize;
  moment?: Moment;
  momentKey: number;
  inspect: () => void;
}) {
  const { t, p, move } = useDesign();
  const { list, excess } = pots(s);
  const total = handTotal(s);
  const compact = size.h < 240 || size.w < 660;
  const room =
    p.facePlayer && s.seats.length === 2 && !s.sides?.some((side) => side % 2 === 0)
      ? size.h * 0.72
      : size.h - 2 * size.seatHeight;
  const turned = angle % 180 !== 0;
  const narrow = p.facePlayer && compact;
  const cardHeight = narrow ? 20 : 30;
  const cardWidth = narrow ? 14 : 21;
  const cards = isDraw(s) ? (
    <T one bold size="small">
      {stageName(s)}
    </T>
  ) : (
    <View style={[row, { gap: p.facePlayer ? 3 : 5 }]}>
      {Array.from({ length: 5 }, (_, i) =>
        i < board[s.stage] ? (
          <Animated.View
            key={'revealed' + i}
            entering={move ? FadeInDown.duration(230).delay(i < 3 ? i * 80 : 0) : undefined}
          >
            {known?.[i] ? (
              <View
                style={{
                  ...center,
                  width: cardWidth,
                  height: cardHeight,
                  borderRadius: 4,
                  backgroundColor: '#fff9e9',
                }}
              >
                <T
                  bold
                  size={narrow ? 9 : 13}
                  color={'hd'.includes(known[i][1]) ? '#b12335' : '#18232b'}
                >
                  {known[i][0] + '♣♦♥♠'[suits.indexOf(known[i][1])]}
                </T>
              </View>
            ) : (
              <Card small={narrow} />
            )}
          </Animated.View>
        ) : (
          <View
            key={i}
            style={{
              height: cardHeight,
              width: cardWidth,
              borderRadius: 4,
              borderColor: t.muted,
              opacity: 0.6,
              borderStyle: 'dashed',
              borderWidth: 1,
            }}
          />
        ),
      )}
      {!p.facePlayer && (
        <T one size="small" bold>
          {board[s.stage]} / 5
        </T>
      )}
    </View>
  );
  const width = Math.max(66, labelWidth(angle, room - 6, 55, 144));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Pot details"
      onPress={inspect}
      style={[center, { width: '48%', height: room, gap: 2, zIndex: moment ? 16 : 0 }]}
    >
      {moment ? (
        <Facing angle={angle} style={{ width: turned ? width : '100%' }} testID="moment-facing">
          <TableMoment
            s={s}
            moment={moment}
            key={momentKey}
            compact={(turned && width < 140) || room < 68}
          />
        </Facing>
      ) : (
        <>
          <View style={[row, center, { gap: compact ? 5 : 10, maxWidth: '100%' }]}>
            <PotChips amount={total} big={s.big} compact={compact} />
            <View style={[center, { flexShrink: 1, minWidth: p.facePlayer ? 96 : undefined }]}>
              <Facing
                angle={angle}
                testID="pot-text"
                style={{ maxWidth: turned ? width : 210, flexShrink: 1 }}
              >
                <T
                  one
                  bold
                  color={t.gold}
                  size={turned && width < 100 ? 14 : 'lead'}
                  style={{ maxWidth: '100%' }}
                >
                  Pot {total}
                </T>
                <T one size="micro" style={{ maxWidth: '100%' }}>
                  Main {list[0]?.amount ?? 0}
                  {list.length > 1 && !turned ? ' + ' + (list.length - 1) + ' side' : ''}
                  {excess && !turned ? ' · ' + excess.amount + ' open' : ''}
                </T>
                {turned && excess && (
                  <T one size={10}>
                    {excess.amount} open
                  </T>
                )}
                {p.facePlayer && !isDraw(s) && (
                  <T one size={turned && list.length > 1 ? 10 : 11} bold>
                    {turned && list.length > 1 ? list.length - 1 + ' side · ' : ''}
                    {board[s.stage]} / 5
                  </T>
                )}
              </Facing>
            </View>
            {p.facePlayer && cards}
          </View>
          {!p.facePlayer && cards}
        </>
      )}
    </Pressable>
  );
}
