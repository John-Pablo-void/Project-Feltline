import { useMemo, useState } from 'react';
import { View, Share, Platform } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { T, Tag, Page, Panel, Button } from '@/components/ui';
import { row, grow, wrap, useDesign } from '@/theme';
import { honors, scorecard } from '@/storage/profiles';
import { signed, tableReport } from '@/storage/statistics';
import { disk, useSettings } from '@/storage/preferences';
import { Share2, Trophy } from '@/components/icons';
export default function Awards() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    { t } = useDesign(),
    { prefs } = useSettings(),
    [err, fail] = useState('');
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
  const sorted = report.players
    .slice()
    .sort((a, b) =>
      a.place && b.place ? a.place - b.place : a.place ? 1 : b.place ? -1 : b.net - a.net,
    );
  const win = sorted.find((p) => p.place === 1);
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
      tools={<Button icon={Share2} label="Share results" primary on={share} />}
    >
      {!!err && <T color={t.danger}>{err}</T>}
      <Panel style={{ borderColor: t.gold, alignItems: 'center' }}>
        <View style={row}>
          <Trophy color={t.gold} />
          <Tag>
            {report.hands} {report.hands === 1 ? 'hand' : 'hands'} ·{' '}
            {win ? 'Champion' : 'Table leader'}
          </Tag>
        </View>
        <T bold title size="title" color={t.gold}>
          {(win ?? sorted[0]).name}
        </T>
        <T>
          FELTLINE　♠　{report.state.players.filter((p) => p.stack).length} / {sorted.length}{' '}
          players remaining
        </T>
      </Panel>
      {prefs.awards && (
        <View style={wrap}>
          {honors(report).map((q) => (
            <Panel key={q.label} style={{ flexGrow: 1, flexBasis: '32%' }}>
              <Tag>{q.label}</Tag>
              <T bold>{q.names}</T>
              <T size="small">{q.value}</T>
            </Panel>
          ))}
        </View>
      )}
      <Panel>
        <Tag>Player · wins · net chips</Tag>
        {sorted.map((p) => (
          <View key={p.id} style={row}>
            <T bold style={grow}>
              {p.place ? '#' + p.place + '   ' : ''}
              {p.name}
            </T>
            <T>
              {p.wins} / {p.played}
            </T>
            <T
              bold
              color={p.net < 0 ? t.danger : t.gold}
              style={{ minWidth: 80, textAlign: 'right' }}
            >
              {signed(p.net)}
            </T>
          </View>
        ))}
      </Panel>
    </Page>
  );
}
