import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Path, Circle } from 'react-native-svg';
import { useLocalSearchParams } from 'expo-router';
import { T, Page, Panel, Tag } from '@/components/ui';
import { disk } from '@/storage/preferences';
import { tableReport, percent, signed, type PlayerStats } from '@/storage/statistics';
import { useDesign, row, grow } from '@/theme';

export function Stacks({
  values,
  compact,
  title = 'Stack',
}: {
  values: number[];
  compact: boolean;
  title?: string;
}) {
  const { t } = useDesign();
  const [width, resize] = useState(0);
  const last = values.length - 1;
  if (!last && title !== 'Stack') return null;
  if (!last)
    return (
      <T size="small" color={t.muted}>
        Finish a hand to see the stack history.
      </T>
    );
  const min = Math.min(...values);
  const span = Math.max(...values) - min;
  const height = compact ? 35 : 50;
  const x = (i: number) => 5 + (i * (width - 10)) / last;
  const y = (v: number) => (span ? height - 6 - ((v - min) * (height - 12)) / span : height / 2);
  const path = 'M' + values.map((value, i) => x(i) + ' ' + y(value)).join(' L');
  return (
    <View style={{ gap: 3 }}>
      <View style={row}>
        <T bold size="small" style={grow}>
          {title} · last {last}{' '}
          {title === 'Games' ? (last === 1 ? 'game' : 'games') : last === 1 ? 'hand' : 'hands'}
        </T>
        <T bold size="small" color={t.gold}>
          {values[0]} → {values[last]}
        </T>
      </View>
      <View
        onLayout={(e) => resize(e.nativeEvent.layout.width)}
        style={{ height }}
        accessible
        accessibilityLabel={'Stack history, ' + values.join(', ')}
      >
        {width > 10 && (
          <Svg width={width} height={height}>
            <Path d={path + ' V' + height + ' H5 Z'} fill={t.gold} fillOpacity={0.12} />
            <Path d={path} fill="none" stroke={t.gold} strokeWidth={2.5} strokeLinejoin="round" />
            {values.map((v, i) => (
              <Circle key={i} cx={x(i)} cy={y(v)} r={i === last ? 4 : 2.75} fill={t.gold} />
            ))}
          </Svg>
        )}
      </View>
    </View>
  );
}

function Detail({ player }: { player: PlayerStats }) {
  const { t, move, p } = useDesign();
  const { height, width } = useWindowDimensions();
  const compact = height < 375;
  const larger = width < (p.large ? 1.18 : 1) * p.font * 540;
  const metrics = [
    ['Hands won', player.wins],
    ['Played', player.played],
    ['Win rate', player.rate],
    ['Shared wins', player.shared],
    ['Total bet', player.bet],
    ['Received', player.received],
    ['Best gain', signed(player.best)],
    ['Folds', player.folds],
    ['VPIP', percent(player.vpip, player.played)],
    ['PFR', percent(player.pfr, player.played)],
    ['Aggression', player.aggression],
    ['Showdown', percent(player.showWins, player.showdowns)],
    ['Worst hand', signed(player.worst)],
    ['Best streak', player.streak],
    ['All-ins won', player.allWon + ' / ' + player.all],
    ['BB / 100', player.played ? ((player.bb * 100) / player.played).toFixed(1) : '—'],
  ] as const;
  return (
    <ScrollView contentContainerStyle={{ gap: 10 }}>
      <Animated.View
        entering={move ? FadeIn.duration(170) : undefined}
        style={{ gap: compact ? 5 : 10 }}
      >
        <View style={row}>
          <T bold one size={compact ? 'lead' : 'title'} style={grow}>
            {player.name}
          </T>
          <Tag>Net</Tag>
          <T bold one size={compact ? 'lead' : 'title'} color={player.net < 0 ? t.danger : t.gold}>
            {signed(player.net)}
          </T>
        </View>
        <View style={{ ...row, alignItems: 'stretch', flexWrap: 'wrap', gap: 6 }}>
          {metrics.map(([key, value]) => (
            <View
              key={key}
              testID={'stat-' + key}
              style={{
                flexGrow: 1,
                flexBasis: larger ? '30%' : '22%',
                backgroundColor: t.bg,
                borderRadius: Math.min(t.radius, 10),
                padding: compact ? 5 : 7,
                gap: 2,
              }}
            >
              <T size="micro" color={t.muted}>
                {key}
              </T>
              <T bold one size={compact ? 16 : 'lead'}>
                {value}
              </T>
            </View>
          ))}
        </View>
        <Stacks values={player.stacks} compact={compact} />
        <Stacks values={player.trend.slice(-101)} compact={compact} title="Net BB" />
        <Tag>Position · played · won · net</Tag>
        {Object.entries(player.positions).map(([name, p]) => (
          <T key={name}>
            {name}　{p.hands}　{p.wins}　{signed(p.net)}
          </T>
        ))}
        <T color={t.muted} size="micro">
          VPIP counts voluntary pre-flop investments. PFR counts pre-flop raises. Aggression divides
          bets and raises by calls. Showdown counts hands won when cards were shown. BB / 100 uses
          each hand’s big blind.
        </T>
        <T color={t.muted} size="micro">
          Bets include blinds and exclude returned chips. Winning any share counts once per hand.
        </T>
      </Animated.View>
    </ScrollView>
  );
}

export default function Statistics() {
  const { id, player } = useLocalSearchParams<{ id: string; player?: string }>();
  const { t } = useDesign();
  const { width } = useWindowDimensions();
  const [selected, select] = useState(player === undefined ? -1 : Number(player));
  const report = useMemo(() => {
    try {
      return tableReport(disk.load(id));
    } catch (e) {
      return String(e);
    }
  }, [id]);
  if (typeof report === 'string')
    return (
      <Page title="Player statistics">
        <T>{report}</T>
      </Page>
    );
  const ranked = [...report.players].sort((a, b) => b.net - a.net);
  const current = report.players[selected] ?? ranked[0];
  const compact = width < 720;
  return (
    <Page
      title="Player statistics"
      scroll={false}
      tools={
        <T one size="small" color={t.muted} style={{ maxWidth: '44%' }}>
          {report.name} · {report.hands} completed {report.hands === 1 ? 'hand' : 'hands'}
        </T>
      }
    >
      <View style={{ ...row, ...grow, alignItems: 'stretch' }}>
        <Panel style={{ width: '30%', padding: compact ? 7 : 10 }}>
          <View style={{ ...row, justifyContent: 'space-between', paddingHorizontal: 6 }}>
            <Tag>Players</Tag>
            <Tag>Net</Tag>
          </View>
          <ScrollView accessibilityRole="tablist" contentContainerStyle={{ gap: 5 }}>
            {ranked.map((q) => {
              const active = q.id === current.id;
              return (
                <Pressable
                  key={q.id}
                  accessibilityRole="tab"
                  accessibilityLabel={'Stats for ' + q.name}
                  aria-selected={active}
                  onPress={() => select(q.id)}
                  style={{
                    ...row,
                    gap: compact ? 5 : 8,
                    paddingHorizontal: compact ? 6 : 10,
                    minHeight: 44,
                    backgroundColor: active ? t.gold : t.button,
                    borderRadius: t.radius,
                  }}
                >
                  <View
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: 6,
                      backgroundColor: q.color,
                      borderColor: t.dark,
                      borderWidth: 1,
                    }}
                  />
                  <T
                    one
                    size={compact ? 'small' : 'body'}
                    bold
                    style={grow}
                    color={active ? t.dark : t.ink}
                  >
                    {q.name}
                  </T>
                  <T one bold size="small" color={active ? t.dark : q.net < 0 ? t.danger : t.gold}>
                    {signed(q.net)}
                  </T>
                </Pressable>
              );
            })}
          </ScrollView>
        </Panel>
        <Panel style={{ ...grow, padding: compact ? 9 : 14 }}>
          <Detail key={current.id} player={current} />
        </Panel>
      </View>
    </Page>
  );
}
