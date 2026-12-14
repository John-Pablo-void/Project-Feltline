import { useMemo, useState } from 'react';
import { View, Share, Platform, ScrollView, useWindowDimensions } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { T, Tag, Page, Panel, Button } from '@/components/ui';
import { row, grow, useDesign } from '@/theme';
import { honors, scorecard, standings } from '@/storage/profiles';
import { signed, tableReport } from '@/storage/statistics';
import { disk, useSettings } from '@/storage/preferences';
import { Share2, Trophy } from '@/components/icons';
export default function Awards() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    { t } = useDesign(),
    { prefs } = useSettings(),
    [err, fail] = useState('');
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 700;
  const report = useMemo(() => {
    try {
      return tableReport(disk.load(id));
    } catch (e) {
      return String(e);
    }
  }, [id]);
  if (typeof report === 'string')
    return (
      <Page title="Results">
        <T>{report}</T>
      </Page>
    );
  const { order, leaders, heading, title } = standings(report);
  const max = order[0].chips;
  const stacked =
    width < 550 ||
    prefs.large ||
    prefs.font * fontScale > 1.1 ||
    order.some((p) => p.chips >= 100000 || Math.abs(p.net) >= 10000 || p.played >= 1000);
  const numberColumn = { width: compact ? 57 : 74, textAlign: 'right' } as const;
  const message = scorecard(report, prefs.awards);
  async function share() {
    try {
      if (Platform.OS !== 'web' || typeof navigator.share === 'function')
        await Share.share({ message });
      else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([message], { type: 'text/plain' }));
        a.download = 'feltline-results.txt';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }
    } catch (e) {
      fail(String(e));
    }
  }
  return (
    <Page
      title={report.name}
      scroll={false}
      tools={<Button icon={Share2} label="Share results" primary on={share} />}
    >
      {!!err && <T color={t.danger}>{err}</T>}
      <View style={[row, grow, { alignItems: 'stretch' }]}>
        <ScrollView style={{ width: '38%', flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
          <Panel
            style={{ borderColor: t.gold, alignItems: 'center', gap: 6, padding: compact ? 9 : 14 }}
          >
            <Trophy size={compact ? 25 : 32} color={t.gold} />
            <Tag>{heading}</Tag>
            <T bold title size="title" style={{ textAlign: 'center' }} color={t.gold}>
              {title}
            </T>
            <T bold>
              {max} chips{leaders.length > 1 ? ' each' : ''}
            </T>
            <T size="small" color={t.muted}>
              {report.hands} {report.hands === 1 ? 'hand' : 'hands'} ·{' '}
              {order.filter((p) => p.chips).length}/{order.length} left
            </T>
          </Panel>
          {prefs.awards &&
            honors(report).map((q) => (
              <Panel key={q.label} style={{ padding: 10, gap: 5 }}>
                <Tag>{q.label}</Tag>
                <View style={row}>
                  <T bold style={grow}>
                    {q.names}
                  </T>
                  <T color={t.gold} bold>
                    {q.value}
                  </T>
                </View>
              </Panel>
            ))}
        </ScrollView>
        <Panel style={{ ...grow, padding: compact ? 9 : 14 }}>
          <View style={row}>
            <View style={grow}>
              <Tag>Standings</Tag>
            </View>
            {!stacked && (
              <>
                <T bold size="small" style={numberColumn}>
                  Wins
                </T>
                <T bold size="small" style={numberColumn}>
                  Stack
                </T>
                <T bold size="small" style={numberColumn}>
                  Net
                </T>
              </>
            )}
          </View>
          <ScrollView contentContainerStyle={{ gap: 14 }}>
            {order.map((p) => (
              <View key={p.id} style={{ gap: 7 }}>
                <View style={row}>
                  <View
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 6,
                      backgroundColor: p.color,
                      borderColor: t.edge,
                      borderWidth: 1,
                    }}
                  />
                  <T bold style={grow}>
                    {p.place ? '#' + p.place + '   ' : ''}
                    {p.name}
                  </T>
                  {!stacked && (
                    <>
                      <T one size="small" style={numberColumn}>
                        {p.wins}/{p.played}
                      </T>
                      <T one bold style={numberColumn}>
                        {p.chips}
                      </T>
                      <T
                        one
                        bold
                        color={p.net < 0 ? t.danger : p.net > 0 ? t.gold : t.muted}
                        style={numberColumn}
                      >
                        {signed(p.net)}
                      </T>
                    </>
                  )}
                </View>
                {stacked && (
                  <View style={[row, { flexWrap: 'wrap', justifyContent: 'space-between' }]}>
                    <T size="small">
                      {p.wins}/{p.played} wins
                    </T>
                    <T bold size="small">
                      {p.chips} chips
                    </T>
                    <T
                      bold
                      size="small"
                      color={p.net < 0 ? t.danger : p.net > 0 ? t.gold : t.muted}
                    >
                      {signed(p.net)} net
                    </T>
                  </View>
                )}
                <View style={{ backgroundColor: t.bg, borderRadius: 5, height: 5 }}>
                  <View
                    style={{
                      backgroundColor: p.chips === max ? t.gold : p.color,
                      borderRadius: 5,
                      width: `${(100 * p.chips) / max}%`,
                      height: 5,
                    }}
                  />
                </View>
              </View>
            ))}
            <T color={t.muted} size="small">
              Wins / hands played. Net excludes rebuys and add-ons. Stacks include bets from an
              unfinished hand.
            </T>
          </ScrollView>
        </Panel>
      </View>
    </Page>
  );
}
