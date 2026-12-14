import { Backup } from '@/screens/backup';
import { useMemo, useState } from 'react';
import {
  Share,
  FlatList,
  Platform,
  View,
  ScrollView,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Share2, ChartColumn, Play, Trophy } from '@/components/icons';
import { Page, T, Panel, Button, Tag } from '@/components/ui';
import { disk } from '@/storage/preferences';
import { SearchBox } from '@/components/search';
import { Faces, Winners } from '@/screens/cards';
import { journal, findHands, type HandFilter, type HandLog } from '@/storage/journal';
import { useDesign, row, grow } from '@/theme';
export default function History() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useDesign();
  const [query, search] = useState(''),
    [selection, select] = useState<number>(),
    [filter, show] = useState<HandFilter>('All');
  const compact = useWindowDimensions().width < 700;
  const [error, fail] = useState('');
  const log = useMemo(() => {
    try {
      return journal(disk.load(id));
    } catch (e) {
      return String(e);
    }
  }, [id]);
  const filtered = useMemo(
    () => (typeof log === 'string' ? [] : findHands(log.hands, filter, query)),
    [log, filter, query],
  );
  const current = filtered.find((h) => h.hand === selection) ?? filtered[0];
  async function send() {
    if (typeof log === 'string') return;
    try {
      if (Platform.OS === 'web') {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([log.text], { type: 'text/plain' }));
        a.download = 'feltline-' + id + '.txt';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      } else await Share.share({ message: log.text });
    } catch (e) {
      fail(String(e));
    }
  }
  if (typeof log === 'string')
    return (
      <Page title="History">
        <T>{log}</T>
      </Page>
    );
  return (
    <Page
      title={compact ? 'History' : 'Game history'}
      scroll={false}
      tools={
        <>
          <Backup id={id} />
          <Button
            small
            label="Awards"
            on={() => router.push({ pathname: '/awards', params: { id } })}
          />
          <Button
            small
            icon={compact ? undefined : ChartColumn}
            label="Statistics"
            on={() => router.push({ pathname: '/statistics', params: { id } })}
          />
          <Button small icon={compact ? undefined : Share2} label="Export" on={send} />
        </>
      }
    >
      {!!error && <T>{error}</T>}
      <View style={[row, grow, { alignItems: 'stretch' }]}>
        <View style={{ width: compact ? '39%' : '34%', gap: 6 }}>
          <SearchBox label="Hand # or winner" value={query} set={search} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0, flexShrink: 0 }}
            contentContainerStyle={[row, { gap: 4, paddingVertical: 2 }]}
          >
            {(['All', 'Showdowns', 'Splits'] as const).map((f) => (
              <Button small compact label={f} key={f} primary={filter === f} on={() => show(f)} />
            ))}
          </ScrollView>
          <FlatList
            style={grow}
            data={filtered}
            keyExtractor={(h) => String(h.hand)}
            keyboardShouldPersistTaps="handled"
            extraData={current?.hand}
            renderItem={({ item: h }) => {
              const active = h === current;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={'Hand ' + h.hand}
                  accessibilityState={{ selected: active }}
                  onPress={() => select(h.hand)}
                  style={{ marginBottom: 6 }}
                >
                  <Panel
                    style={{
                      padding: 9,
                      gap: 3,
                      backgroundColor: active ? t.button : t.surface,
                      borderColor: active ? t.gold : t.edge,
                    }}
                  >
                    <View style={row}>
                      <T bold color={t.gold} size="small">
                        #{h.hand}
                      </T>
                      <T bold size="small" one style={{ ...grow, textAlign: 'right' }}>
                        Pot {h.amount}
                      </T>
                    </View>
                    <T bold one>
                      {h.result ? h.result.payouts.map((p) => p.name).join(' · ') : 'In progress'}
                    </T>
                    <T one color={t.muted} size="small">
                      {h.result
                        ? h.result.split
                          ? 'Split pot'
                          : h.result.showdown
                            ? 'Showdown'
                            : 'Won by fold'
                        : h.stage}
                    </T>
                  </Panel>
                </Pressable>
              );
            }}
          />
        </View>
        {current ? (
          <HandDetails key={current.hand} h={current} id={id} />
        ) : (
          <Panel style={{ ...grow, alignItems: 'center', justifyContent: 'center' }}>
            <T bold>No matching hands</T>
            <Button
              label="Show all hands"
              small
              on={() => {
                search('');
                show('All');
              }}
            />
          </Panel>
        )}
      </View>
    </Page>
  );
}

function HandDetails({ h, id }: { h: HandLog; id: string }) {
  const { t } = useDesign(),
    [detail, expand] = useState(false);
  const result = h.result;
  const compact = useWindowDimensions().width < 700;
  return (
    <Panel style={{ ...grow, padding: compact ? 9 : 13, gap: 8 }}>
      <View style={row}>
        <View style={grow}>
          <Tag>Hand {h.hand}</Tag>
          <T size="small" color={t.muted}>
            Blinds {h.small} / {h.big}
            {h.ante ? ' · Ante ' + h.ante : ''}
          </T>
        </View>
        {result && (
          <Button
            small
            primary
            icon={Play}
            label={'Replay hand ' + h.hand}
            on={() => router.push({ pathname: '/replay', params: { id, hand: String(h.hand) } })}
          />
        )}
      </View>
      <ScrollView contentContainerStyle={{ gap: 6, paddingBottom: 15 }}>
        {result && (
          <>
            {result.payouts.map((p) => (
              <View key={p.name} style={row}>
                <Trophy size={18} color={t.gold} />
                <View style={grow}>
                  <T bold>{p.name}</T>
                  {p.rank && (
                    <T size="small" color={t.muted}>
                      {p.rank}
                    </T>
                  )}
                </View>
                <T bold size="lead" color={t.gold}>
                  +{p.amount}
                </T>
              </View>
            ))}
            {!!result.show?.board.length && <Faces list={result.show.board} />}
            <Button
              small
              label={detail ? 'Hide breakdown' : 'Pot & stack breakdown'}
              on={() => expand(!detail)}
            />
            {detail && (
              <>
                {result.show && <Winners show={result.show} names={result.names} />}
                <T size="small">{result.summary}</T>
              </>
            )}
          </>
        )}
        {!h.actions.length && <T color={t.muted}>Blinds posted. Waiting for the first action.</T>}
        {h.actions.map((a, i) => (
          <View key={i} style={{ gap: 4 }}>
            {a.stage !== h.actions[i - 1]?.stage && (
              <View style={[row, { marginTop: 6 }]}>
                <Tag>{a.stage}</Tag>
                <View style={{ ...grow, height: 1, backgroundColor: t.edge }} />
              </View>
            )}
            <T size="small">{a.text}</T>
          </View>
        ))}
      </ScrollView>
    </Panel>
  );
}
