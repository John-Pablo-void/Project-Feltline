import { Image, View, useWindowDimensions, ScrollView } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { disk } from '@/storage/preferences';
import { replay } from '@/storage/history';
import { engine } from '@/engine/game';
import { stageName } from '@/engine/schedule';
import {
  Play,
  Users,
  Wifi,
  PlusCircle,
  Layers,
  Settings2,
  BookOpen,
  Info,
  Spade,
  Diamond,
  Heart,
  Club,
} from '@/components/icons';
import { Surface, T, Button } from '@/components/ui';
import { row, center, useDesign } from '@/theme';
function lastTable() {
  const item = disk.recent();
  if (!item) return;
  try {
    const r = item.record,
      s = replay(engine, r).state;
    if (s.result && s.players.filter((q) => q.stack).length === 1) return;
    return {
      room: item.room,
      id: r.id,
      name: r.name,
      detail: 'Hand ' + s.hand + ' · ' + (s.result ? 'Hand complete' : stageName(s)),
    };
  } catch {
    return;
  }
}
export default function Home() {
  const [last, update] = useState<ReturnType<typeof lastTable>>();
  useFocusEffect(
    useCallback(() => {
      update(lastTable());
    }, []),
  );
  const { t, p } = useDesign();
  const { width, height, fontScale } = useWindowDimensions();
  const unit = Math.min(width / 850, height / 444, 1.65);
  const compact = width < 745 || p.large || p.font * fontScale > 1.1;
  const menuHeight = Math.max(36, Math.min(47 * unit, (height - 60) / (p.rules ? 7 : 6)));
  const line = { height: 1, flex: 1, backgroundColor: t.shade, opacity: 0.7 };
  return (
    <Surface style={center}>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          inset: 10,
          borderWidth: 1,
          borderColor: t.edge,
          borderRadius: 18,
        }}
      />
      {[0, 1, 2, 3].map((i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            top: i < 2 ? 16 : undefined,
            bottom: i >= 2 ? 16 : undefined,
            left: i % 2 ? undefined : 16,
            right: i % 2 ? 16 : undefined,
            width: 10,
            height: 10,
            backgroundColor: t.shade,
            transform: [{ rotate: '45deg' }],
          }}
        />
      ))}
      <View style={[row, { width: '88%', maxWidth: 1200, height: '88%', gap: '7%' }]}>
        <View style={[center, { flex: 1 }]}>
          <Image
            source={require('../../assets/crest.png')}
            resizeMode="contain"
            style={{ width: '100%', height: (last ? (compact ? 123 : 148) : 180) * unit }}
          />
          <T
            title
            one
            color={t.gold}
            style={{
              // Size the wordmark to the crest. The controls and table details use the text preference.
              fontSize: 64 * unit,
              letterSpacing: 2 * unit,
              marginTop: -9 * unit,
              textShadowColor: t.bg,
              textShadowRadius: 5,
              textShadowOffset: { width: 0, height: 3 },
            }}
          >
            FELTLINE
          </T>
          <T bold one size={13 * unit} style={{ letterSpacing: 2.4 * unit }}>
            POKER TABLE MANAGER
          </T>
          {last ? (
            <View style={{ width: '96%', maxWidth: 360, marginTop: 13 * unit, gap: 5 }}>
              <Button
                icon={last.room ? Wifi : Play}
                small
                label={last.room ? 'Reopen last room' : 'Continue'}
                on={() =>
                  router.push({ pathname: last.room ? '/room' : '/table', params: { id: last.id } })
                }
              />
              <View style={compact ? [center, { gap: 1 }] : [row, { justifyContent: 'center' }]}>
                <T one bold size="small" style={{ flexShrink: 1 }} color={t.gold}>
                  {last.name}
                </T>
                <T one size="small" color={t.muted}>
                  {last.detail}
                </T>
              </View>
            </View>
          ) : (
            <View style={[row, { marginTop: 17 * unit, width: '75%', gap: 12 }]}>
              <View style={line} />
              {[Spade, Heart, Diamond, Club].map((Icon, i) => (
                <Icon key={i} size={15 * unit} fill={t.gold} color={t.gold} />
              ))}
              <View style={line} />
            </View>
          )}
        </View>
        <ScrollView
          style={{ flexGrow: 0, width: '39%', maxHeight: height - 28 }}
          contentContainerStyle={{
            gap: Math.min(7 * unit, Math.max(4, (height - 7 * menuHeight - 48) / 6)),
            padding: 4,
          }}
          showsVerticalScrollIndicator={false}
        >
          <Button
            big
            compact={compact}
            primary
            label="New Game"
            icon={PlusCircle}
            small={height < 390}
            style={{ height: menuHeight + 4 }}
            on={() => router.push('/new')}
          />
          <Button
            big
            compact={compact}
            label="Multi-phone"
            icon={Wifi}
            small={height < 390}
            style={{ height: menuHeight, minHeight: 36 * p.scale }}
            on={() => router.push('/room')}
          />
          <Button
            big
            compact={compact}
            label="Saved Games"
            icon={Layers}
            small={height < 390}
            style={{ height: menuHeight, minHeight: 36 * p.scale }}
            on={() => router.push('/saved')}
          />
          <Button
            big
            compact={compact}
            label="Settings"
            icon={Settings2}
            small={height < 390}
            style={{ height: menuHeight, minHeight: 36 * p.scale }}
            on={() => router.push('/settings')}
          />
          <Button
            big
            compact={compact}
            label="Profiles"
            icon={Users}
            small={height < 390}
            style={{ height: menuHeight, minHeight: 36 * p.scale }}
            on={() => router.push('/profiles')}
          />
          {p.rules && (
            <Button
              big
              compact={compact}
              label="Rulebook"
              icon={BookOpen}
              small={height < 390}
              style={{ height: menuHeight, minHeight: 36 * p.scale }}
              on={() => router.push('/rulebook')}
            />
          )}
          <Button
            big
            compact={compact}
            label="About"
            icon={Info}
            small={height < 390}
            style={{ height: menuHeight, minHeight: 36 * p.scale }}
            on={() => router.push('/about')}
          />
        </ScrollView>
      </View>
    </Surface>
  );
}
