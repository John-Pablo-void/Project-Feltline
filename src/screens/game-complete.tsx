import { useMemo, useState } from 'react';
import { View, ScrollView, useWindowDimensions, Platform, Share } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { T, Tag, Page, Panel, Button } from '@/components/ui';
import { Crown, Home, Play, Share2, Trophy, ChartColumn, Redo2 } from '@/components/icons';
import { Token } from '@/components/menu-art';
import { row, grow, useDesign, center } from '@/theme';
import { honors, scorecard, standings } from '@/storage/profiles';
import { signed, tableReport } from '@/storage/statistics';
import { disk, people, useSettings } from '@/storage/preferences';
import type { Board } from '@/storage/play';
import type { Snapshot } from '@/room/host';

export async function shareResults(message: string) {
  if (Platform.OS !== 'web' || typeof navigator.share === 'function')
    await Share.share({ message });
  else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([message], { type: 'text/plain' }));
    a.download = 'feltline-results.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
}

// Guests only have public table state and their own report. Never look up
// a remote table ID in this device's archive.
export function GameComplete({
  board,
  room,
  back,
  home,
}: {
  board: Board;
  room?: Snapshot;
  back: () => void;
  home: () => void;
}) {
  const { t, move } = useDesign(),
    { prefs } = useSettings();
  const { width, height } = useWindowDimensions();
  const compact = width < 720 || height < 365;
  const [awards, view] = useState(false),
    [error, fail] = useState('');
  const guest = !!room && (room.spectator || room.me !== room.host);
  const { id, state: s } = board;
  const report = useMemo(() => {
    if (guest) return;
    try {
      return tableReport(disk.load(id));
    } catch {
      return;
    }
  }, [guest, id]);
  const leader = s.players.find((q) => q.stack)!;
  const order = report && standings(report).order;
  const awardsList = report && prefs.awards ? honors(report) : [];
  const own = room?.personal;
  const winner = order?.[0];
  const profiles = report ? people.all() : [];
  function avatar(id: number, name: string) {
    const link = people.linked(board.lineage ?? board.id, id, name);
    return profiles.find((q) => q.id === link)?.avatar ?? '♠';
  }
  return (
    <Page
      title="Game complete"
      scroll={false}
      back={back}
      tools={
        report ? (
          <Button
            small
            icon={Share2}
            label="Share results"
            on={() => shareResults(scorecard(report, prefs.awards)).catch((e) => fail(String(e)))}
          />
        ) : undefined
      }
    >
      {!!error && <T color={t.danger}>{error}</T>}
      <View style={[row, grow, { alignItems: 'stretch' }]}>
        <LinearGradient
          colors={[t.button, t.surface, t.bg]}
          style={{
            flex: 1,
            borderRadius: t.radius,
            borderWidth: 1,
            borderColor: t.gold,
            overflow: 'hidden',
          }}
        >
          {[0, 1].map((i) => (
            <View
              key={i}
              style={{
                position: 'absolute',
                top: -70,
                left: i === 0 ? -90 : undefined,
                right: i === 1 ? -90 : undefined,
                width: 168,
                height: 168,
                borderRadius: 84,
                borderColor: t.gold,
                opacity: 0.18,
                borderWidth: 2,
              }}
            />
          ))}
          <ScrollView
            contentContainerStyle={[
              center,
              { flexGrow: 1, padding: compact ? 6 : 14, gap: compact ? 3 : 7 },
            ]}
          >
            <Animated.View entering={move ? ZoomIn.duration(370) : undefined} style={row}>
              <View style={{ height: 1, width: 30, backgroundColor: t.edge }} />
              <Crown size={compact ? 29 : 42} color={t.gold} fill={t.shade} />
              <View style={{ height: 1, width: 30, backgroundColor: t.edge }} />
            </Animated.View>
            <Tag>Champion</Tag>
            <T bold title size={compact ? 23 : 30} color={t.gold} style={{ textAlign: 'center' }}>
              {leader.name}
            </T>
            <T bold>{leader.stack} chips</T>
            {winner && (
              <T size="small">
                {winner.wins} {winner.wins === 1 ? 'win' : 'wins'} · {signed(winner.net)} net
              </T>
            )}
            <T size="small" color={t.muted} style={{ textAlign: 'center' }}>
              {board.name} · {s.hand} {s.hand === 1 ? 'hand' : 'hands'}
            </T>
          </ScrollView>
        </LinearGradient>
        <Panel style={{ flex: 1.35, gap: compact ? 6 : 10, padding: compact ? 9 : 14 }}>
          {order ? (
            <>
              {awardsList.length ? (
                <View style={row}>
                  <Button
                    style={grow}
                    small
                    primary={!awards}
                    label="Standings"
                    on={() => view(false)}
                  />
                  <Button
                    style={grow}
                    small
                    primary={awards}
                    label="Awards"
                    on={() => view(true)}
                  />
                </View>
              ) : (
                <Tag>Final standings</Tag>
              )}
              <ScrollView key={String(awards)} contentContainerStyle={{ gap: compact ? 7 : 10 }}>
                {awards
                  ? awardsList.map((item) => (
                      <View key={item.label} style={row}>
                        <Trophy size={22} color={t.gold} />
                        <View style={grow}>
                          <T size="small" color={t.muted}>
                            {item.label}
                          </T>
                          <T bold>{item.names}</T>
                        </View>
                        <T bold color={t.gold}>
                          {item.value}
                        </T>
                      </View>
                    ))
                  : order.map((q, i) => (
                      <Animated.View
                        key={q.id}
                        entering={
                          move ? FadeInDown.delay(Math.min(i, 4) * 65).duration(230) : undefined
                        }
                        style={[
                          row,
                          {
                            backgroundColor: i === 0 ? t.button : t.bg,
                            borderRadius: t.radius,
                            padding: compact ? 7 : 11,
                          },
                        ]}
                      >
                        <T bold color={i === 0 ? t.gold : t.muted}>
                          #{q.place}
                        </T>
                        <Token
                          color={q.color}
                          size={compact ? 29 : 36}
                          avatar={i === 0 ? '♛' : avatar(q.id, q.name)}
                        />
                        <View style={grow}>
                          <T bold>{q.name}</T>
                          <T size="small" color={t.muted}>
                            {q.wins}/{q.played} wins
                          </T>
                        </View>
                        <T
                          size={compact ? 'small' : 'body'}
                          bold
                          color={q.net < 0 ? t.danger : t.gold}
                        >
                          {signed(q.net)} net
                        </T>
                      </Animated.View>
                    ))}
              </ScrollView>
            </>
          ) : (
            <ScrollView contentContainerStyle={{ gap: 10 }}>
              {own && (
                <>
                  <Tag>Your results</Tag>
                  <T bold size="lead">
                    {own.name} · #{own.place}
                  </T>
                  <T>
                    {own.wins}/{own.played} wins · {signed(own.net)} net
                  </T>
                </>
              )}
              <Tag>Final stacks</Tag>
              {[...s.players]
                .sort((a, b) => b.stack - a.stack)
                .map((q) => (
                  <View key={q.name} style={row}>
                    <T style={grow} bold>
                      {q.name}
                    </T>
                    <T>{q.stack}</T>
                  </View>
                ))}
              {!guest && <T color={t.danger}>Detailed results could not be loaded.</T>}
            </ScrollView>
          )}
        </Panel>
      </View>
      <View style={row}>
        {report && (
          <>
            <Button
              small
              style={grow}
              icon={compact ? undefined : Play}
              label="Replay last hand"
              on={() => router.push({ pathname: '/replay', params: { id, hand: String(s.hand) } })}
            />
            <Button
              small
              style={grow}
              icon={compact ? undefined : ChartColumn}
              label="Statistics"
              on={() => router.push({ pathname: '/statistics', params: { id } })}
            />
          </>
        )}
        <Button
          small
          style={grow}
          primary={!!room}
          icon={compact ? undefined : Home}
          label="Main menu"
          on={home}
        />
        {!room && (
          <Button
            small
            primary
            style={grow}
            icon={compact ? undefined : Redo2}
            label="Rematch"
            on={() => router.replace({ pathname: '/new', params: { again: id } })}
          />
        )}
      </View>
    </Page>
  );
}
